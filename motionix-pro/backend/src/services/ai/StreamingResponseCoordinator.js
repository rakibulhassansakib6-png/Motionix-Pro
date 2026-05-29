const EventEmitter = require('events')
const { StreamValidator } = require('./StreamValidator')

class StreamingResponseCoordinator extends EventEmitter {
  constructor(providerManager) {
    super()
    this.providerManager = providerManager
    this.activeStreams = new Map()
    this.streamConfig = {
      maxConcurrentStreams: 10,
      timeoutMs: 120000,
      cleanupIntervalMs: 60000,
      completedStreamTTL: 300000
    }
    this._cleanupInterval = null
    this.streamValidator = new StreamValidator()
    this._startAutoCleanup()
  }

  _startAutoCleanup() {
    if (this._cleanupInterval) clearInterval(this._cleanupInterval)
    this._cleanupInterval = setInterval(() => {
      this.cleanupCompletedStreams()
    }, this.streamConfig.cleanupIntervalMs)
  }

  async startStream(request) {
    if (this.activeStreams.size >= this.streamConfig.maxConcurrentStreams) {
      this.cleanupCompletedStreams()
      if (this.activeStreams.size >= this.streamConfig.maxConcurrentStreams) {
        throw new Error(`Max concurrent streams reached (${this.streamConfig.maxConcurrentStreams})`)
      }
    }

    const streamId = 'stream_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8)
    const controller = new AbortController()
    const streamState = {
      id: streamId,
      provider: request.provider,
      model: request.model,
      prompt: request.prompt,
      controller,
      startTime: Date.now(),
      chunks: [],
      totalTokens: 0,
      status: 'streaming',
      isDegraded: false,
      isFallback: false,
      fallbackFrom: null,
      fallbackTo: null,
      degradedReason: null,
      interruptionReason: null,
      onComplete: null,
      onError: null,
      onToken: null
    }
    this.activeStreams.set(streamId, streamState)
    this.emit('stream:start', { streamId, provider: request.provider, model: request.model })
    this._processStream(streamId, request).catch(err => {
      this._handleStreamError(streamId, err)
    })
    return {
      streamId,
      startTime: streamState.startTime,
      abort: () => this.abortStream(streamId)
    }
  }

  async _processStream(streamId, request) {
    const state = this.activeStreams.get(streamId)
    if (!state) return

    let streamTimedOut = false
    const timeout = setTimeout(() => {
      streamTimedOut = true
      state.interruptionReason = 'Stream timeout exceeded'
      this.abortStream(streamId)
      this._handleStreamError(streamId, new Error('Stream timeout exceeded'))
    }, this.streamConfig.timeoutMs)

    try {
      const streamResult = await this.providerManager.generate(
        request.provider, request.model, request.prompt, {
          stream: true,
          maxTokens: request.maxTokens || 4096,
          temperature: request.temperature,
          signal: state.controller.signal
        }
      )

      if (streamTimedOut) return

      const classification = this.streamValidator.classifyStreamResult(streamResult, request.provider, { model: request.model })
      state.isFallback = classification.isFallback
      state.isDegraded = classification.isDegraded
      state.fallbackFrom = classification.originalProvider
      state.fallbackTo = classification.servedBy
      state.degradedReason = classification.reason

      if (classification.isFallback) {
        this.emit('stream:fallback', { streamId, from: classification.originalProvider, to: classification.servedBy, reason: classification.reason })
      }
      if (classification.isDegraded) {
        this.emit('stream:degraded', { streamId, reason: classification.reason })
      }

      if (!streamResult || !streamResult.isStream) {
        if (streamResult && streamResult.content) {
          state.chunks.push({ type: 'token', content: streamResult.content, index: 0 })
          state.totalTokens += Math.ceil(streamResult.content.length / 4)
          this.emit('stream:token', { streamId, token: streamResult.content, index: 0, _streamType: classification.streamType })
          if (state.onToken) state.onToken(streamResult.content)
        }
        clearTimeout(timeout)
        state.status = 'completed'
        state.endTime = Date.now()
        this.emit('stream:complete', {
          streamId, totalTokens: state.totalTokens,
          duration: state.endTime - state.startTime, chunkCount: state.chunks.length,
          isDegraded: state.isDegraded, isFallback: state.isFallback,
          degradedReason: state.degradedReason
        })
        if (state.onComplete) state.onComplete(state)
        return
      }

      const stream = streamResult.content
      if (stream && typeof stream[Symbol.asyncIterator] === 'function') {
        let index = 0
        for await (const chunk of stream) {
          if (state.status === 'aborted' || streamTimedOut) break
          const token = this._extractToken(chunk, request.provider)
          if (token) {
            state.chunks.push({ type: 'token', content: token, index })
            state.totalTokens += Math.ceil(token.length / 4)
            this.emit('stream:token', { streamId, token, index, _streamType: classification.streamType })
            if (state.onToken) state.onToken(token)
            index++
          }
        }
      } else if (stream && typeof stream.pipe === 'function') {
        const decoder = new TextDecoder()
        let buffer = ''
        let index = 0

        for await (const raw of stream) {
          if (state.status === 'aborted' || streamTimedOut) break
          buffer += typeof raw === 'string' ? raw : decoder.decode(raw, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''

          for (const line of lines) {
            if (state.status === 'aborted') break
            if (line.startsWith('data: ')) {
              const jsonStr = line.slice(6).trim()
              if (jsonStr === '[DONE]') continue
              try {
                const parsed = JSON.parse(jsonStr)
                const token = parsed.candidates?.[0]?.content?.parts?.[0]?.text || parsed.text || ''
                if (token) {
                  state.chunks.push({ type: 'token', content: token, index })
                  state.totalTokens += Math.ceil(token.length / 4)
                  this.emit('stream:token', { streamId, token, index, _streamType: classification.streamType })
                  if (state.onToken) state.onToken(token)
                  index++
                }
              } catch {}
            } else if (line.trim()) {
              try {
                const parsed = JSON.parse(line)
                const token = parsed.response || parsed.text || ''
                if (token) {
                  state.chunks.push({ type: 'token', content: token, index })
                  state.totalTokens += Math.ceil(token.length / 4)
                  this.emit('stream:token', { streamId, token, index, _streamType: classification.streamType })
                  if (state.onToken) state.onToken(token)
                  index++
                }
              } catch {}
            }
          }
        }
      }

      clearTimeout(timeout)
      state.status = 'completed'
      state.endTime = Date.now()
      this.emit('stream:complete', {
        streamId, totalTokens: state.totalTokens,
        duration: state.endTime - state.startTime, chunkCount: state.chunks.length,
        isDegraded: state.isDegraded, isFallback: state.isFallback,
        degradedReason: state.degradedReason
      })
      if (state.onComplete) state.onComplete(state)
    } catch (error) {
      clearTimeout(timeout)
      state.interruptionReason = error.message
      throw error
    }
  }

  _extractToken(chunk, provider) {
    if (!chunk) return null
    if (chunk.choices && chunk.choices[0]) {
      const delta = chunk.choices[0].delta
      if (delta && delta.content) return delta.content
      if (chunk.choices[0].text) return chunk.choices[0].text
    }
    if (chunk.delta && chunk.delta.text) return chunk.delta.text
    if (chunk.type === 'content_block_delta' && chunk.delta && chunk.delta.text) return chunk.delta.text
    if (chunk.text) return chunk.text
    if (chunk.response) return chunk.response
    if (chunk.candidates && chunk.candidates[0]) {
      const parts = chunk.candidates[0].content?.parts
      if (parts && parts[0] && parts[0].text) return parts[0].text
    }
    if (typeof chunk === 'string') return chunk
    return null
  }

  async streamWithCallbacks(request, callbacks) {
    const { onToken, onComplete, onError } = callbacks
    const result = await this.startStream(request)
    const state = this.activeStreams.get(result.streamId)
    if (state) {
      state.onToken = onToken
      state.onComplete = onComplete
      state.onError = onError
    }
    return result
  }

  async streamIncremental(request, options = {}) {
    const streamResult = await this.startStream(request)
    const streamId = streamResult.streamId
    const tokenQueue = []
    let queueResolve = null

    const onToken = (token) => {
      tokenQueue.push(token)
      if (queueResolve) {
        queueResolve()
        queueResolve = null
      }
    }

    const state = this.activeStreams.get(streamId)
    if (state) {
      state.onToken = onToken
    }

    this.on('stream:token', (event) => {
      if (event.streamId === streamId) {
        onToken(event.token)
      }
    })

    return {
      streamId,
      async *[Symbol.asyncIterator]() {
        const currentState = this.activeStreams?.get(streamId)
        while (currentState && (currentState.status === 'streaming' || tokenQueue.length > 0)) {
          if (tokenQueue.length > 0) {
            yield tokenQueue.shift()
          } else {
            await new Promise(resolve => { queueResolve = resolve })
          }
        }
      }
    }
  }

  abortStream(streamId) {
    const state = this.activeStreams.get(streamId)
    if (!state) return false
    state.controller.abort()
    state.status = 'aborted'
    state.endTime = Date.now()
    this.emit('stream:aborted', { streamId, duration: state.endTime - state.startTime, reason: state.interruptionReason })
    this.activeStreams.delete(streamId)
    return true
  }

  getStreamStatus(streamId) {
    const state = this.activeStreams.get(streamId)
    if (!state) return null
    return {
      id: state.id,
      provider: state.provider,
      model: state.model,
      status: state.status,
      chunksReceived: state.chunks.length,
      totalTokens: state.totalTokens,
      duration: state.status === 'streaming' ? Date.now() - state.startTime : state.endTime - state.startTime,
      startTime: state.startTime,
      isDegraded: state.isDegraded,
      isFallback: state.isFallback,
      degradedReason: state.degradedReason,
      interruptionReason: state.interruptionReason
    }
  }

  getActiveStreams() {
    const result = []
    for (const [id, state] of this.activeStreams) {
      if (state.status === 'streaming') {
        result.push(this.getStreamStatus(id))
      }
    }
    return result
  }

  getStreamResult(streamId) {
    const state = this.activeStreams.get(streamId)
    if (!state) return null
    return {
      streamId: state.id,
      content: state.chunks.map(c => c.content).join(''),
      chunks: state.chunks,
      totalTokens: state.totalTokens,
      status: state.status,
      duration: (state.endTime || Date.now()) - state.startTime,
      isDegraded: state.isDegraded,
      isFallback: state.isFallback,
      degradedReason: state.degradedReason,
      interruptionReason: state.interruptionReason
    }
  }

  cleanupStream(streamId) {
    const state = this.activeStreams.get(streamId)
    if (state && state.status !== 'streaming') {
      this.activeStreams.delete(streamId)
      this.emit('stream:cleaned', { streamId })
      return true
    }
    return false
  }

  cleanupCompletedStreams() {
    let cleaned = 0
    const now = Date.now()
    for (const [id, state] of this.activeStreams) {
      if (state.status !== 'streaming') {
        const age = now - (state.endTime || state.startTime)
        if (age > this.streamConfig.completedStreamTTL) {
          this.activeStreams.delete(id)
          cleaned++
        } else {
          this.activeStreams.delete(id)
          cleaned++
        }
      }
    }
    if (cleaned > 0) {
      this.emit('stream:cleanup', { cleaned, remaining: this.activeStreams.size })
    }
    return cleaned
  }

  getStreamMetrics() {
    let totalChunks = 0
    let totalTokens = 0
    let completedCount = 0
    let abortedCount = 0
    let degradedCount = 0
    let fallbackCount = 0
    let erroredCount = 0

    for (const [, state] of this.activeStreams) {
      totalChunks += state.chunks.length
      totalTokens += state.totalTokens
      if (state.status === 'completed') completedCount++
      if (state.status === 'aborted') abortedCount++
      if (state.status === 'error') erroredCount++
      if (state.isDegraded) degradedCount++
      if (state.isFallback) fallbackCount++
    }

    return {
      activeStreams: this.activeStreams.size,
      currentlyStreaming: this.getActiveStreams().length,
      totalChunks,
      totalTokens,
      completedCount,
      abortedCount,
      erroredCount,
      degradedCount,
      fallbackCount,
      maxConcurrent: this.streamConfig.maxConcurrentStreams
    }
  }

  _handleStreamError(streamId, error) {
    const state = this.activeStreams.get(streamId)
    if (state) {
      state.status = 'error'
      state.error = error.message
      state.interruptionReason = error.message
      state.endTime = Date.now()
      this.emit('stream:error', { streamId, error: error.message, isDegraded: state.isDegraded, isFallback: state.isFallback })
      if (state.onError) state.onError(error)
    }
  }

  destroy() {
    if (this._cleanupInterval) {
      clearInterval(this._cleanupInterval)
      this._cleanupInterval = null
    }
    for (const [id] of this.activeStreams) {
      this.abortStream(id)
    }
    this.activeStreams.clear()
    this.removeAllListeners()
  }
}

module.exports = { StreamingResponseCoordinator }
