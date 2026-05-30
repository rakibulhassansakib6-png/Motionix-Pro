const express = require('express')
const crypto = require('crypto')
const { StreamValidator } = require('../services/ai/StreamValidator')
const { StreamMetricsTracker } = require('../services/ai/StreamMetricsTracker')
const { SYSTEM_TAXONOMY } = require('../config/taxonomy')

const streamValidator = new StreamValidator()
const streamMetrics = new StreamMetricsTracker()

const SSE_CONFIG = {
  HEARTBEAT_INTERVAL: 10000,
  STREAM_TIMEOUT: 120000,
  MAX_TOKENS_BEFORE_HEARTBEAT: 100,
  MAX_ACCUMULATED_BUFFER: 1048576,
  STALL_TIMEOUT: 60000
}

module.exports = (aiCreativeOrchestrator) => {
  const router = express.Router()

  router.post('/process', async (req, res) => {
    try {
      const result = await aiCreativeOrchestrator.processCreativeRequest(req.body)
      res.json({ success: true, ...result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/components', (req, res) => {
    const components = aiCreativeOrchestrator.getComponents()
    res.json({ success: true, components })
  })

  router.get('/classification', (req, res) => {
    const classification = aiCreativeOrchestrator.getSystemClassification()
    const deadSystems = aiCreativeOrchestrator.getDeadSystems()
    res.json({ success: true, classification, deadSystems, totalComponents: Object.keys(classification).length })
  })

  router.get('/taxonomy', (req, res) => {
    const initMeta = aiCreativeOrchestrator.getInitMetadata ? aiCreativeOrchestrator.getInitMetadata() : {}
    res.json({ success: true, taxonomy: SYSTEM_TAXONOMY, initMetadata: initMeta })
  })

  router.get('/health', async (req, res) => {
    const health = await aiCreativeOrchestrator.healthCheck()
    res.json({ success: true, ...health })
  })

  router.post('/reason', async (req, res) => {
    try {
      const { prompt, constraints } = req.body
      const sessionId = aiCreativeOrchestrator.getComponent('creativeReasoningEngine').createSession('reason_' + Date.now(), { prompt })
      const result = await aiCreativeOrchestrator.getComponent('creativeReasoningEngine').reason(sessionId, prompt, constraints)
      res.json({ success: true, ...result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/style/analyze', async (req, res) => {
    try {
      const result = await aiCreativeOrchestrator.getComponent('styleAnalysisEngine').analyze(req.body)
      res.json({ success: true, result: {
        ...result,
        _sourceType: 'heuristic',
        _nonAIBased: true,
        _templateBased: false,
        _degraded: false,
        _reason: 'Style analysis uses regex-based keyword matching on static style taxonomies — NOT AI generated',
        _heuristicMethod: 'regex-keyword-matching',
        _heuristicNote: 'This analysis uses hardcoded style categories and keyword patterns. No AI/LLM was involved.'
      } })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/style/map-motion', async (req, res) => {
    try {
      const result = await aiCreativeOrchestrator.getComponent('styleToMotionMapper').map(req.body)
      res.json({ success: true, result: {
        ...result,
        _sourceType: 'heuristic',
        _nonAIBased: true,
        _templateBased: false,
        _degraded: false,
        _reason: 'Style-to-motion mapping uses static data maps — NOT AI generated',
        _heuristicMethod: 'static-map',
        _heuristicNote: 'This mapping uses hardcoded style-to-motion templates. No AI/LLM was involved.'
      } })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/mood/translate', async (req, res) => {
    try {
      const result = await aiCreativeOrchestrator.getComponent('moodToStyleTranslator').translate(req.body.mood, req.body.context)
      res.json({ success: true, result: {
        ...result,
        _sourceType: 'heuristic',
        _nonAIBased: true,
        _templateBased: false,
        _degraded: false,
        _reason: 'Mood-to-style translation uses keyword-based static map — NOT AI generated',
        _heuristicMethod: 'keyword-matching',
        _heuristicNote: 'This translation uses a hardcoded mood keyword map. No AI/LLM was involved.'
      } })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/brief/generate', async (req, res) => {
    try {
      const result = await aiCreativeOrchestrator.getComponent('creativeBriefGenerator').generate(req.body)
      res.json({ success: true, result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  /**
   * @deprecated This endpoint is being consolidated into `POST /api/reference/analyze` with task=`explain`.
   * It will be removed in a future version.
   */
  router.post('/references/explain', async (req, res) => {
    try {
      const result = await aiCreativeOrchestrator.getComponent('referenceExplanationEngine').explain(req.body.references, req.body.context)
      res.json({ success: true, result: {
        ...result,
        _sourceType: 'heuristic',
        _nonAIBased: true,
        _templateBased: false,
        _degraded: false,
        _reason: 'Reference explanation uses keyword/term overlap counting against static data — NOT AI generated',
        _heuristicMethod: 'keyword-overlap',
        _heuristicNote: 'This explanation uses term frequency matching between prompt and reference titles. No AI/LLM was involved.'
      } })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  /**
   * @deprecated This endpoint is being consolidated into `POST /api/reference/analyze` with task=`fuse`.
   * It will be removed in a future version.
   */
  router.post('/references/fuse', async (req, res) => {
    try {
      const result = await aiCreativeOrchestrator.getComponent('multiReferenceFusionEngine').fuse(req.body.references, req.body.context)
      res.json({ success: true, result: {
        ...result,
        _sourceType: 'heuristic',
        _nonAIBased: true,
        _templateBased: false,
        _degraded: false,
        _reason: 'Reference fusion uses term-frequency counting and style aggregation — NOT AI generated',
        _heuristicMethod: 'term-frequency-aggregation',
        _heuristicNote: 'This fusion uses statistical term counting across references. No AI/LLM was involved.'
      } })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/model/select', async (req, res) => {
    try {
      const result = await aiCreativeOrchestrator.getComponent('dynamicModelSelector').select(req.body)
      res.json({ success: true, result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/prompt/generate', async (req, res) => {
    try {
      const result = await aiCreativeOrchestrator.getComponent('promptGenerationEngine').generate(req.body.taskType, req.body.params, req.body.config)
      res.json({ success: true, result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/concept/expand', async (req, res) => {
    try {
      const result = await aiCreativeOrchestrator.getComponent('visualConceptExpansion').expand(req.body.concept, req.body.config)
      res.json({ success: true, result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  /**
   * @deprecated This endpoint is being consolidated into `POST /api/reference/analyze` with task=`analyze-batch`.
   * It will be removed in a future version.
   */
  router.post('/references/cinematic-analyze', async (req, res) => {
    try {
      const { references } = req.body
      if (!references || references.length === 0) return res.status(400).json({ success: false, error: 'References required' })
      const analyzer = aiCreativeOrchestrator.getComponent('cinematicReferenceAnalyzer')
      if (!analyzer) return res.status(500).json({ success: false, error: 'Analyzer not initialized' })
      const result = await analyzer.analyzeBatch(references)
      res.json({ success: true, ...result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/preview/analyze', async (req, res) => {
    try {
      const { previewData, context } = req.body
      if (!previewData) return res.status(400).json({ success: false, error: 'Preview data required' })
      const engine = aiCreativeOrchestrator.getComponent('previewAnalysisEngine')
      if (!engine) return res.status(500).json({ success: false, error: 'Preview analyzer not initialized' })
      const result = await engine.analyze(previewData, context || {})
      const isAi = result._source === 'ai'
      res.json({
        success: true,
        ...result,
        _sourceType: isAi ? 'ai' : 'hybrid',
        _nonAIBased: !isAi,
        _templateBased: false,
        _degraded: !isAi,
        _reason: isAi ? 'AI-generated preview analysis' : 'Hybrid: AI preview analysis attempted, fell back to heuristic analysis — NOT fully AI generated',
        _hybridInfo: {
          attemptedAI: true,
          aiSucceeded: isAi,
          fallbackUsed: !isAi,
          fallbackType: isAi ? null : 'heuristic',
          composition: isAi ? 'AI' : 'AI+heuristic'
        }
      })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/cinematic/understand', async (req, res) => {
    try {
      const { scenes, context } = req.body
      if (!scenes) return res.status(400).json({ success: false, error: 'Scenes required' })
      const engine = aiCreativeOrchestrator.getComponent('cinematicUnderstandingEngine')
      if (!engine) return res.status(500).json({ success: false, error: 'Cinematic engine not initialized' })
      const result = await engine.analyze(scenes, context || {})
      res.json({ success: true, _sourceType: 'heuristic', _nonAIBased: true, _templateBased: false, _degraded: false, _reason: 'Cinematic understanding uses rule-based duration math and scene counting — NOT AI generated', _heuristicMethod: 'rule-based-analysis', _heuristicNote: 'This analysis uses deterministic pacing/scoring logic. No AI/LLM was involved.', ...result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/routing/task', async (req, res) => {
    try {
      const { taskType, options } = req.body
      if (!taskType) return res.status(400).json({ success: false, error: 'Task type required' })
      const taskRouter = aiCreativeOrchestrator.getComponent('taskAwareRouter')
      if (!taskRouter) return res.status(500).json({ success: false, error: 'Task router not initialized' })
      const result = await taskRouter.route(taskType, options || {})
      res.json({ success: true, ...result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/chat', async (req, res) => {
    try {
      const { prompt, references, styleProfile, mood, conversationHistory, provider, model } = req.body
      if (!prompt) return res.status(400).json({ success: false, error: 'Prompt is required' })

      const chatService = aiCreativeOrchestrator.getComponent('realCinematicChat')
      if (!chatService) {
        return res.status(500).json({ success: false, error: 'Chat service not initialized' })
      }

      const result = await chatService.processChat({
        prompt,
        references: references || [],
        styleProfile,
        mood,
        conversationHistory: conversationHistory || [],
        provider: provider || 'google',
        model: model || 'gemini-2.5-flash'
      })

      res.json({ success: true, ...result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  function _buildSSEHeaders(res) {
    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Connection', 'keep-alive')
    res.setHeader('X-Accel-Buffering', 'no')
    res.setHeader('X-Stream-Protocol', 'sse-v1')
    res.flushHeaders()
  }

  function _writeSSE(res, data) {
    if (res.destroyed || res.writableEnded) return false
    try {
      res.write(`data: ${JSON.stringify(data)}\n\n`)
      return true
    } catch { return false }
  }

  function _generateStreamId() {
    return 'stream_' + Date.now() + '_' + crypto.randomBytes(4).toString('hex')
  }

  function _extractStreamToken(chunk, provider) {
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

  function _parseStreamLine(line) {
    if (!line || line.startsWith(':')) return null
    const trimmed = line.trim()
    if (trimmed === '[DONE]') return null
    if (trimmed.startsWith('data: ')) {
      const jsonStr = trimmed.slice(6).trim()
      if (jsonStr === '[DONE]') return null
      try { return JSON.parse(jsonStr) } catch { return null }
    }
    try { return JSON.parse(trimmed) } catch { return null }
  }

  async function _processRealStream(res, stream, provider, model, streamId) {
    let fullContent = ''
    let tokenCount = 0
    let lastHeartbeat = Date.now()
    let interrupted = false
    let interruptionReason = null
    let lastActivityTime = Date.now()

    let watchdogTimer = null
    const startWatchdog = () => {
      if (watchdogTimer) clearInterval(watchdogTimer)
      watchdogTimer = setInterval(() => {
        const stallDuration = Date.now() - lastActivityTime
        if (stallDuration > SSE_CONFIG.STALL_TIMEOUT && !interrupted) {
          interrupted = true
          interruptionReason = `Stream stalled - no tokens received for ${Math.round(stallDuration / 1000)}s`
          streamMetrics.recordStreamInterrupted(streamId, interruptionReason)
          if (!res.writableEnded) {
            const content = fullContent || ''
            _writeSSE(res, { type: 'error', streamId, _streamType: 'timeout', _reason: interruptionReason, _recoverable: false, message: content })
            completeStream(res, streamId, fullContent, { interrupted, interruptionReason, provider, model, tokenCount })
          }
          if (watchdogTimer) clearInterval(watchdogTimer)
          watchdogTimer = null
        }
      }, 5000)
    }
    const stopWatchdog = () => {
      if (watchdogTimer) {
        clearInterval(watchdogTimer)
        watchdogTimer = null
      }
    }

    streamMetrics.recordStreamStart(streamId, provider, model)
    startWatchdog()

    streamCompleted: try {
      if (stream && typeof stream[Symbol.asyncIterator] === 'function') {
        for await (const chunk of stream) {
          if (interrupted) break
          lastActivityTime = Date.now()
          if (res.destroyed || res.writableEnded) {
            interrupted = true
            interruptionReason = 'SSE connection closed by client'
            break
          }

          const token = _extractStreamToken(chunk, provider)
          if (token) {
            fullContent += token
            tokenCount++
            streamMetrics.recordToken(streamId, token)

            if (!_writeSSE(res, {
              type: 'token', streamId, content: token, index: tokenCount - 1,
              _streamType: 'real', _provider: provider, _model: model
            })) {
              interrupted = true
              interruptionReason = 'Failed to write SSE data - connection lost'
              break
            }

            if (Date.now() - lastHeartbeat > SSE_CONFIG.HEARTBEAT_INTERVAL || tokenCount % SSE_CONFIG.MAX_TOKENS_BEFORE_HEARTBEAT === 0) {
              _writeSSE(res, { type: 'heartbeat', streamId, tokensSoFar: tokenCount, duration: Date.now() - (streamMetrics._findStreamEntry(streamId)?.timestamp || Date.now()), _provider: provider })
              lastHeartbeat = Date.now()
            }

            if (fullContent.length > SSE_CONFIG.MAX_ACCUMULATED_BUFFER) break
          }
        }
      } else if (stream && typeof stream.pipe === 'function') {
        const decoder = new TextDecoder()
        let buffer = ''

        for await (const raw of stream) {
          if (interrupted) break
          lastActivityTime = Date.now()
          if (res.destroyed || res.writableEnded) {
            interrupted = true
            interruptionReason = 'SSE connection closed by client'
            break
          }

          buffer += typeof raw === 'string' ? raw : decoder.decode(raw, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''

          for (const line of lines) {
            const parsed = _parseStreamLine(line)
            if (!parsed) continue

            const token = _extractStreamToken(parsed, provider)
            if (token) {
              fullContent += token
              tokenCount++
              streamMetrics.recordToken(streamId, token)

              if (!_writeSSE(res, {
                type: 'token', streamId, content: token, index: tokenCount - 1,
                _streamType: 'real', _provider: provider, _model: model
              })) {
                interrupted = true
                interruptionReason = 'Failed to write SSE data - connection lost'
                break
              }

              if (Date.now() - lastHeartbeat > SSE_CONFIG.HEARTBEAT_INTERVAL || tokenCount % SSE_CONFIG.MAX_TOKENS_BEFORE_HEARTBEAT === 0) {
                _writeSSE(res, { type: 'heartbeat', streamId, tokensSoFar: tokenCount, duration: Date.now() - (streamMetrics._findStreamEntry(streamId)?.timestamp || Date.now()), _provider: provider })
                lastHeartbeat = Date.now()
              }
            }
          }
          if (interrupted) break
        }
      } else {
        const text = String(stream || '')
        if (text) {
          fullContent = text
          tokenCount = Math.ceil(text.length / 4)
          _writeSSE(res, { type: 'token', streamId, content: text, index: 0, _streamType: 'degraded', _provider: provider, _model: model, _reason: 'Stream in unrecognized format, delivered as single chunk' })
          streamMetrics.recordDegraded(streamId, 'Stream in unrecognized format, delivered as single chunk')
        }
      }
    } catch (streamError) {
      interrupted = true
      interruptionReason = streamError.message
      streamMetrics.recordStreamInterrupted(streamId, interruptionReason)
    }

    stopWatchdog()
    completeStream(res, streamId, fullContent, { interrupted, interruptionReason, provider, model, tokenCount })
  }

  function completeStream(res, streamId, fullContent, { interrupted, interruptionReason, provider, model, tokenCount }) {
    if (res.writableEnded) return

    streamMetrics.recordStreamComplete(streamId, { tokenCount, interrupted })

    let parsed
    let message = fullContent || (interruptionReason ? interruptionReason : '')
    try {
      const cleaned = fullContent.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim()
      parsed = JSON.parse(cleaned)
      if (parsed && parsed.message) {
        message = parsed.message
      } else if (parsed && typeof parsed === 'object') {
        message = parsed.message || fullContent
      }
    } catch {
      parsed = { message: fullContent }
    }

    const duration = Date.now() - (streamMetrics._findStreamEntry(streamId)?.timestamp || Date.now())
    const completeEvent = streamValidator.buildStreamCompleteEvent(streamId, {
      streamType: interrupted ? 'interrupted' : 'real',
      provider, model, tokenCount,
      duration,
      interrupted, interruptionReason
    })

    _writeSSE(res, {
      ...completeEvent,
      ...parsed,
      message,
      _reason: interruptionReason || undefined
    })
    try { res.end() } catch {}
  }

  router.post('/chat/stream', async (req, res) => {
    try {
      const { prompt, references, styleProfile, mood, conversationHistory, provider, model } = req.body
      console.log(`[CHAT_DEBUG] /chat/stream received: provider=${provider}, model=${model}, prompt="${(prompt||'').slice(0,50)}"`)
      if (!prompt) {
        _writeSSE(res, { type: 'error', _streamType: 'error', _reason: 'Prompt is required', _recoverable: false })
        res.end()
        return
      }

      const chatService = aiCreativeOrchestrator.getComponent('realCinematicChat')
      if (!chatService) {
        _writeSSE(res, { type: 'error', _streamType: 'error', _reason: 'Chat service not initialized', _recoverable: false })
        res.end()
        return
      }

      const providerManager = chatService.providerManager
      if (!providerManager) {
        res.setHeader('Content-Type', 'text/event-stream')
        _writeSSE(res, { type: 'error', _streamType: 'error', _reason: 'ProviderManager unavailable - cannot establish real streaming connection', _recoverable: false })
        res.end()
        return
      }

      _buildSSEHeaders(res)

      const streamId = _generateStreamId()
      const useProvider = provider || 'google'
      const useModel = model || 'gemini-2.5-flash'
      const messages = chatService._buildMessages(prompt, references || [], styleProfile, mood, conversationHistory || [], useProvider, useModel)
      const assembledPrompt = chatService._assemblePrompt(messages)

      let streamTimedOut = false
      const streamTimeout = setTimeout(() => {
        streamTimedOut = true
        if (!res.writableEnded) {
          _writeSSE(res, { type: 'timeout', streamId, _streamType: 'timeout', _reason: `Stream timed out after ${SSE_CONFIG.STREAM_TIMEOUT / 1000}s`, _provider: useProvider, _model: useModel, _recoverable: false })
          res.end()
          streamMetrics.recordStreamInterrupted(streamId, `Stream timed out after ${SSE_CONFIG.STREAM_TIMEOUT / 1000}s`)
        }
      }, SSE_CONFIG.STREAM_TIMEOUT)

      let reqClosed = false
      const cleanup = () => {
        reqClosed = true
        clearTimeout(streamTimeout)
      }

      req.on('close', cleanup)
      req.on('error', cleanup)

      _writeSSE(res, { type: 'stream-start', streamId, _streamType: 'real', _provider: useProvider, _model: useModel, _timestamp: Date.now() })

      const providerList = providerManager.getAvailableProviders()
      const providerInfo = providerList.find(p => p.name === useProvider)
      const hasRuntimeAdapter = providerManager.runtimeAdapters && providerManager.runtimeAdapters.has(useProvider)
      const canRouteToProvider = (providerInfo && providerInfo.connected) || hasRuntimeAdapter
      if (!canRouteToProvider) {
        clearTimeout(streamTimeout)
        const type = chatService._classifyPrompt(prompt)
        const diagnostics = chatService._getChatDiagnostics(useProvider)
        const fallbackResponse = chatService._generateLocalResponse(prompt, type, `Requested provider '${useProvider}' is not connected`)
        const fallbackMessage = fallbackResponse.message || ''
        _writeSSE(res, { type: 'provider-unavailable', streamId, provider: useProvider, _streamType: 'fallback', availableProviders: providerList.map(p => ({ name: p.name, connected: p.connected, degraded: p.degraded })), _reason: `Provider '${useProvider}' not connected, using local fallback`, _diagnostics: diagnostics })
        _writeSSE(res, { type: 'token', streamId, content: fallbackMessage, index: 0, _streamType: 'fallback', _provider: null, _model: null, _reason: `Provider '${useProvider}' not connected` })
        const completeEvent = streamValidator.buildStreamCompleteEvent(streamId, {
          streamType: 'fallback',
          provider: null, model: null,
          tokenCount: fallbackMessage.split(/\s+/).length,
          duration: 0,
          interrupted: false,
          interruptionReason: null
        })
        _writeSSE(res, { ...completeEvent, message: fallbackMessage, _reason: `Provider '${useProvider}' not connected`, _diagnostics: diagnostics })
        cleanup()
        try { res.end() } catch {}
        return
      }

      let streamResult
      try {
        console.log(`[CHAT_DEBUG] Calling providerManager.generate(${useProvider}, ${useModel}, stream=true)`)
        streamResult = await providerManager.generate(useProvider, useModel, assembledPrompt, { stream: true, maxTokens: 4096, temperature: 0.7 })
        console.log(`[CHAT_DEBUG] providerManager.generate returned, isStream=${streamResult?.isStream}, hasContent=${!!streamResult?.content}`)
      } catch (providerError) {
        clearTimeout(streamTimeout)
        const diag = chatService._getChatDiagnostics(useProvider)
        _writeSSE(res, { type: 'provider-error', streamId, provider: useProvider, _streamType: 'error', _reason: `Provider '${useProvider}' failed: ${providerError.message}`, error: providerError.message, _recoverable: providerManager.fallbackChain.length > 0, _diagnostics: diag })
        _writeSSE(res, { type: 'complete', streamId, _streamType: 'error', _provider: useProvider, _model: useModel, _tokenCount: 0, _isDegraded: true, _reason: providerError.message, message: `Provider error: ${providerError.message}`, _diagnostics: diag })
        streamMetrics.recordStreamInterrupted(streamId, `Provider ${useProvider} failed: ${providerError.message}`)
        cleanup()
        try { res.end() } catch {}
        return
      }

      clearTimeout(streamTimeout)
      if (streamTimedOut) return

      const classification = streamValidator.classifyStreamResult(streamResult, useProvider, { model: useModel })

      if (classification.isFallback) {
        _writeSSE(res, { type: 'fallback-activated', streamId, _streamType: 'fallback', _reason: classification.reason, _servedBy: classification.servedBy, _originalProvider: classification.originalProvider })
        streamMetrics.recordFallback(streamId, classification.originalProvider, classification.servedBy)
      }

      if (classification.isDegraded && !classification.isStream) {
        _writeSSE(res, { type: 'degraded-warning', streamId, _streamType: 'degraded', _reason: classification.reason, _provider: classification.provider })
        streamMetrics.recordDegraded(streamId, classification.reason)
      }

      if (!streamResult.isStream || !streamResult.content) {
        _writeSSE(res, { type: 'stream-warning', streamId, _streamType: 'degraded', _reason: classification.reason })
        const text = String(streamResult?.content || '')
        _writeSSE(res, { type: 'token', streamId, content: text, index: 0, _streamType: 'degraded', _provider: classification.provider, _model: useModel, _reason: classification.reason })
        _writeSSE(res, { type: 'complete', streamId, _streamType: 'degraded', _provider: classification.provider, _model: useModel, _tokenCount: 1, _isDegraded: true, _reason: classification.reason, message: text })
        res.end()
        return
      }

      await _processRealStream(res, streamResult.content, classification.provider, useModel, streamId)
    } catch (error) {
      if (!res.headersSent) {
        return res.status(500).json({ success: false, error: error.message })
      }
      try {
        _writeSSE(res, { type: 'error', _streamType: 'error', error: error.message, _reason: `Unexpected streaming error: ${error.message}`, _recoverable: false })
        res.end()
      } catch {}
    }
  })

  router.get('/stream/metrics', (req, res) => {
    res.json({ success: true, metrics: streamMetrics.getStreamMetrics() })
  })

  return router
}
