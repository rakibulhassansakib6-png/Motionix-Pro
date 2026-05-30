const { spawn } = require('child_process')
const { EventEmitter } = require('events')
const fs = require('fs')
const path = require('path')
const os = require('os')

const GEMINI_BINARY = 'gemini'

class GeminiAcpBridge extends EventEmitter {
  constructor() {
    super()
    this._detected = false
    this._binaryPath = null
    this._state = {
      connected: false,
      authenticated: false,
      runtime: 'gemini-acp',
      inferenceReady: false,
      lastChecked: null,
      error: null
    }

    this._proc = null
    this._stdin = null
    this._rl = null
    this._procExited = false
    this._cleanedUp = false

    this._sessionId = null
    this._initialized = false

    this._pendingRequests = new Map()
    this._nextId = 1

    this._activeStream = null

    this._lastActivity = Date.now()
    this._idleTimer = null
    this._keepaliveTimer = null
    this.IDLE_TIMEOUT = 15 * 60 * 1000

    this._restartCount = 0
    this._maxRestarts = 3
    this._stderrLog = []
    this._model = null
    this._modelChanging = false
    this._modelChangePromise = null
  }

  async initialize() {
    this._binaryPath = this._findBinary()
    this._detected = !!this._binaryPath
    if (!this._detected) {
      this._state.error = 'Gemini CLI not found in PATH'
      return false
    }
    return this._spawnAndInitialize()
  }

  async _spawnAndInitialize(model) {
    this._cleanedUp = false
    this._procExited = false
    this._initialized = false
    this._sessionId = null

    this._model = model || 'gemini-2.0-flash'
    const binPath = this._binaryPath
    const modelArg = this._model !== 'gemini-2.0-flash' ? ` -m ${this._model}` : ''
    const cmdLine = `${binPath.includes(' ') ? `"${binPath}"` : binPath} --acp --skip-trust -o json${modelArg}`

    this._proc = spawn(cmdLine, [], {
      shell: true,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        ...process.env,
        GEMINI_CLI_DISABLE_ANIMATION: '1',
        GEMINI_CLI_TRUST_ALL: 'true',
        TERM: 'dumb',
        NO_COLOR: '1'
      }
    })

    this._stdin = this._proc.stdin

    this._stderrLog = []
    this._proc.stderr.on('data', (d) => {
      const text = d.toString()
      this._stderrLog.push(text)
      if (this._stderrLog.length > 100) this._stderrLog.shift()
      process.stderr.write(`[ACP_STDERR] ${text}`)
    })

    const rl = require('readline')
    this._rl = rl.createInterface({ input: this._proc.stdout, crlfDelay: Infinity })
    this._rl.on('line', (line) => this._onLine(line))
    this._rl.on('close', () => {
      this._procExited = true
      process.stderr.write(`[ACP_PROC] stdin closed\n`)
      if (!this._cleanedUp) {
        this._rejectAllPending(new Error('ACP process stdin closed unexpectedly'))
        this._cleanup()
      }
    })

    this._proc.on('exit', (code, signal) => {
      this._procExited = true
      const codeStr = code !== null ? `code=${code}` : 'code=null'
      const sigStr = signal ? ` signal=${signal}` : ''
      process.stderr.write(`[ACP_PROC] Process exited: ${codeStr}${sigStr}\n`)
      if (!this._cleanedUp) {
        this._rejectAllPending(new Error(`ACP process exited with ${codeStr}${sigStr}`))
        this._cleanup()
      }
    })

    this._proc.on('error', (err) => {
      this._procExited = true
      if (!this._cleanedUp) {
        this._rejectAllPending(new Error(`ACP process error: ${err.message}`))
        this._cleanup()
      }
    })

    try {
      const result = await this._sendRequest('initialize', {
        protocolVersion: 1,
        clientCapabilities: {
          auth: { terminal: false },
          fs: { readTextFile: false, writeTextFile: false },
          terminal: false
        },
        clientInfo: { name: 'motionix-pro', version: '1.0.0' }
      }, 30000)

      this._initialized = true
      this._recordActivity()

      const sessionResult = await this._sendRequest('session/new', {
        cwd: process.cwd(),
        mcpServers: []
      }, 30000)

      this._sessionId = sessionResult.sessionId

      this._state.connected = true
      this._state.authenticated = true
      this._state.inferenceReady = true

      this._startIdleMonitor()

      return true
    } catch (err) {
      this._state.error = `ACP initialization failed: ${err.message}`
      this._cleanup(true)
      return false
    }
  }

  _onLine(line) {
    if (!line.trim()) return
    this._recordActivity()

    let msg
    try {
      msg = JSON.parse(line)
    } catch {
      return
    }

    if (msg.id != null && this._pendingRequests.has(msg.id)) {
      const pending = this._pendingRequests.get(msg.id)
      this._pendingRequests.delete(msg.id)
      if (pending.timer) clearTimeout(pending.timer)
      if (msg.error) {
        pending.reject(new Error(msg.error.message || 'ACP request failed'))
      } else {
        pending.resolve(msg.result || {})
      }
      return
    }

    if (msg.method) {
      this._handleAgentMessage(msg)
    }
  }

  _handleAgentMessage(msg) {
    const method = msg.method
    const params = msg.params || {}

    switch (method) {
      case 'session/update':
        this._handleSessionUpdate(params)
        break
      case 'session/request_permission':
        this._respondToRequest(msg.id, { outcome: { outcome: 'selected', optionId: 'allow_once' } })
        break
      case 'fs/read_text_file':
        this._respondToRequest(msg.id, { content: '' })
        break
      case 'fs/write_text_file':
        this._respondToRequest(msg.id, {})
        break
      case 'terminal/create':
        this._respondToRequest(msg.id, { terminalId: 'dummy' })
        break
      case 'terminal/output':
        this._respondToRequest(msg.id, { output: '', exitStatus: null })
        break
      case 'terminal/wait_for_exit':
        this._respondToRequest(msg.id, { exitCode: 0 })
        break
      case 'terminal/kill':
      case 'terminal/release':
        this._respondToRequest(msg.id, {})
        break
      default:
        if (msg.id != null) {
          this._respondError(msg.id, -32601, `Method not supported: ${method}`)
        }
    }
  }

  _handleSessionUpdate(params) {
    const update = params.update || {}
    const updateType = update.sessionUpdate

    if (this._activeStream) {
      let chunk = null

      if (updateType === 'agent_message_chunk') {
        const content = update.content
        if (content && content.type === 'text' && content.text) {
          chunk = { text: content.text }
        }
      }

      if (chunk) {
        if (this._activeStream.resolveNext) {
          const r = this._activeStream.resolveNext
          this._activeStream.resolveNext = null
          this._activeStream.nextPromise = null
          r({ value: chunk, done: false })
        } else if (this._activeStream.pendingChunks.length < 10) {
          this._activeStream.pendingChunks.push(chunk)
        }
      }

      if (this._activeStream.onActivity) {
        this._activeStream.onActivity()
      }
    }
  }

  _respondToRequest(id, result) {
    if (id == null || !this._stdin || this._stdin.destroyed) return
    this._stdin.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\n')
  }

  _respondError(id, code, message) {
    if (id == null || !this._stdin || this._stdin.destroyed) return
    this._stdin.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } }) + '\n')
  }

  _sendRequest(method, params, timeout = 60000) {
    return new Promise((resolve, reject) => {
      const id = this._nextId++
      const timer = setTimeout(() => {
        this._pendingRequests.delete(id)
        reject(new Error(`ACP request "${method}" timed out after ${timeout}ms`))
      }, timeout)
      if (timer.unref) timer.unref()

      this._pendingRequests.set(id, { resolve, reject, method, timer })

      const request = { jsonrpc: '2.0', id, method, params }

      if (this._stdin && !this._stdin.destroyed) {
        const json = JSON.stringify(request) + '\n'
        const canContinue = this._stdin.write(json)
        if (!canContinue) {
          process.stderr.write(`[ACP] Backpressure: stdin buffer full for "${method}"\n`)
        }
      } else {
        this._pendingRequests.delete(id)
        clearTimeout(timer)
        reject(new Error('ACP stdin not available'))
      }
    })
  }

  _rejectAllPending(error) {
    for (const [, pending] of this._pendingRequests) {
      if (pending.timer) clearTimeout(pending.timer)
      pending.reject(error)
    }
    this._pendingRequests.clear()
  }

  _recordActivity() {
    this._lastActivity = Date.now()
    if (this._proc && !this._proc.killed && !this._cleanedUp) {
      this._resetIdleTimer()
    }
  }

  _startIdleMonitor() {
    this._resetIdleTimer()
    this._keepaliveTimer = setInterval(() => {
      if (this._cleanedUp || this._procExited) {
        clearInterval(this._keepaliveTimer)
        this._keepaliveTimer = null
        return
      }
      if (this._stdin && !this._stdin.destroyed) {
        this._stdin.write('\n')
      }
    }, 60000)
    if (this._keepaliveTimer.unref) this._keepaliveTimer.unref()
  }

  _resetIdleTimer() {
    if (this._idleTimer) clearTimeout(this._idleTimer)
    this._idleTimer = setTimeout(() => {
      if (this._cleanedUp || this._procExited) return
      this._cleanup()
    }, this.IDLE_TIMEOUT)
    if (this._idleTimer.unref) this._idleTimer.unref()
  }

  _cleanup(fromTransition = false) {
    if (this._cleanedUp) return
    if (this._modelChanging && !fromTransition) return
    this._cleanedUp = true

    this._state.connected = false
    this._state.inferenceReady = false

    if (this._idleTimer) { clearTimeout(this._idleTimer); this._idleTimer = null }
    if (this._keepaliveTimer) { clearInterval(this._keepaliveTimer); this._keepaliveTimer = null }

    if (this._rl) {
      try {
        this._rl.removeAllListeners()
        this._rl.close()
      } catch {}
      this._rl = null
    }

    if (this._proc) {
      try { this._proc.stdout.removeAllListeners() } catch {}
      try { this._proc.stderr.removeAllListeners() } catch {}
      try { this._proc.removeAllListeners() } catch {}

      if (!this._proc.killed) {
        try {
          if (this._stdin && !this._stdin.destroyed) this._stdin.end()
          const proc = this._proc
          setTimeout(() => {
            if (!proc.killed) { try { proc.kill('SIGTERM') } catch {} }
            setTimeout(() => {
              if (!proc.killed) { try { proc.kill('SIGKILL') } catch {} }
            }, 2000).unref()
          }, 1000).unref()
        } catch {}
      }
      this._proc = null
      this._stdin = null
    }

    if (this._activeStream) {
      if (this._activeStream.resolveNext) {
        const r = this._activeStream.resolveNext
        this._activeStream.resolveNext = null
        this._activeStream.nextPromise = null
        r({ value: undefined, done: true })
      }
      if (this._activeStream.cleanupStream) this._activeStream.cleanupStream()
      this._activeStream = null
    }

    this._rejectAllPending(new Error('ACP bridge cleaned up'))
    this._initialized = false
    this._sessionId = null
  }

  async _ensureModel(model) {
    model = model || 'gemini-2.0-flash'
    if (model === this._model && this.isInferenceReady()) return

    while (this._modelChanging) {
      try {
        await this._modelChangePromise
      } catch {
        // previous transition failed — continue to check or start own
      }
      if (model === this._model && this.isInferenceReady()) return
    }

    this._modelChanging = true
    this._modelChangePromise = this._executeModelTransition(model)

    try {
      return await this._modelChangePromise
    } finally {
      this._modelChanging = false
      this._modelChangePromise = null
    }
  }

  async _executeModelTransition(model) {
    this._cleanup(true)
    await new Promise(r => setTimeout(r, 100))
    const ok = await this._spawnAndInitialize(model)
    if (!ok) throw new Error(`Failed to spawn ACP process with model: ${model}`)
  }

  // ─── Public Interface ───

  isInferenceReady() {
    return this._state.inferenceReady && this._initialized && !!this._sessionId
      && this._proc && !this._proc.killed && !this._procExited && !this._cleanedUp
  }

  getTimeSinceLastActivity() {
    return Date.now() - this._lastActivity
  }

  getRuntimeState() {
    return { ...this._state, inferenceReady: this.isInferenceReady() }
  }

  getBinaryPath() {
    return this._binaryPath
  }

  async generate(model, prompt, options = {}) {
    const startTime = Date.now()
    const resolvedModel = model || 'gemini-2.0-flash'
    if (resolvedModel !== 'gemini-2.0-flash') await this._ensureModel(resolvedModel)
    const iterable = this._createAsyncIterable(prompt, { ...options, model: resolvedModel })
    const tokens = []
    for await (const chunk of iterable) {
      tokens.push(chunk.text || chunk)
    }
    return {
      provider: 'google',
      content: tokens.join(''),
      isStream: false,
      model: resolvedModel,
      latency: Date.now() - startTime
    }
  }

  async streamGenerate(model, prompt, options = {}) {
    const startTime = Date.now()
    const resolvedModel = model || 'gemini-2.0-flash'
    if (resolvedModel !== 'gemini-2.0-flash') await this._ensureModel(resolvedModel)
    const iterable = this._createAsyncIterable(prompt, { ...options, model: resolvedModel })
    return {
      provider: 'google',
      content: iterable,
      isStream: true,
      model: resolvedModel,
      latency: Date.now() - startTime
    }
  }

  _createAsyncIterable(prompt, options = {}) {
    if (!this.isInferenceReady()) {
      throw new Error('ACP bridge not initialized. Call initialize() first.')
    }

    const HARD_MAX_RUNTIME = options.hardMaxRuntime || 300000

    const streamState = {
      pendingChunks: [],
      resolveNext: null,
      nextPromise: null,
      done: false,
      error: null,
      cleanedUp: false,
      onActivity: null,
      cleanupStream: null,
      stallTimer: null,
      maxRuntimeTimer: null
    }

    const ACTIVE_STALL_TIMEOUT = options.activeStallTimeout || 25000

    const recordActivity = () => {
      if (streamState.cleanedUp || streamState.done) return
      if (streamState.stallTimer) { clearTimeout(streamState.stallTimer); streamState.stallTimer = null }
      streamState.stallTimer = setTimeout(() => {
        if (streamState.cleanedUp || streamState.done) return
        streamState.error = new Error(`ACP stream stalled — no activity for ${ACTIVE_STALL_TIMEOUT / 1000}s`)
        streamState.done = true
        if (streamState.resolveNext) {
          const r = streamState.resolveNext
          streamState.resolveNext = null
          streamState.nextPromise = null
          r(Promise.reject(streamState.error))
        }
      }, ACTIVE_STALL_TIMEOUT)
      if (streamState.stallTimer.unref) streamState.stallTimer.unref()
    }

    streamState.onActivity = recordActivity

    streamState.maxRuntimeTimer = setTimeout(() => {
      if (streamState.cleanedUp || streamState.done) return
      streamState.error = new Error(`ACP prompt exceeded maximum runtime of ${HARD_MAX_RUNTIME / 60000}m`)
      streamState.done = true
      if (streamState.resolveNext) {
        const r = streamState.resolveNext
        streamState.resolveNext = null
        streamState.nextPromise = null
        r(Promise.reject(streamState.error))
      }
    }, HARD_MAX_RUNTIME)
    if (streamState.maxRuntimeTimer.unref) streamState.maxRuntimeTimer.unref()

    const cleanupStream = () => {
      if (streamState.cleanedUp) return
      streamState.cleanedUp = true
      streamState.done = true
      if (streamState.stallTimer) { clearTimeout(streamState.stallTimer); streamState.stallTimer = null }
      if (streamState.maxRuntimeTimer) { clearTimeout(streamState.maxRuntimeTimer); streamState.maxRuntimeTimer = null }
      if (streamState.resolveNext) {
        const r = streamState.resolveNext
        streamState.resolveNext = null
        streamState.nextPromise = null
        r({ value: undefined, done: true })
      }
    }

    streamState.cleanupStream = cleanupStream
    this._activeStream = streamState

    if (this._idleTimer) {
      clearTimeout(this._idleTimer)
      this._idleTimer = null
    }

    this._sendRequest('session/prompt', {
      sessionId: this._sessionId,
      prompt: [{ type: 'text', text: prompt }]
    }, HARD_MAX_RUNTIME)
    .then(() => {
      streamState.done = true
      cleanupStream()
      this._activeStream = null
      this._recordActivity()
      this._resetIdleTimer()
    }).catch((err) => {
      if (!streamState.error) {
        streamState.error = err
        streamState.done = true
        if (streamState.resolveNext) {
          const r = streamState.resolveNext
          streamState.resolveNext = null
          streamState.nextPromise = null
          r(Promise.reject(err))
        }
      }
      cleanupStream()
      this._activeStream = null
      this._recordActivity()
      this._resetIdleTimer()
    })

    recordActivity()

    const bridge = this

    return {
      [Symbol.asyncIterator]() {
        return {
          async next() {
            if (streamState.pendingChunks.length > 0) {
              return { value: streamState.pendingChunks.shift(), done: false }
            }
            if (streamState.done) return { value: undefined, done: true }
            if (streamState.error) throw streamState.error
            if (!streamState.nextPromise) {
              streamState.nextPromise = new Promise((resolve) => {
                streamState.resolveNext = resolve
              })
            }
            return streamState.nextPromise
          },
          async return() {
            cleanupStream()
            bridge._activeStream = null
            if (bridge._sessionId && bridge._stdin && !bridge._stdin.destroyed) {
              try {
                bridge._stdin.write(JSON.stringify({
                  jsonrpc: '2.0',
                  method: 'session/cancel',
                  params: { requestId: null }
                }) + '\n')
              } catch {}
            }
            bridge._recordActivity()
            bridge._resetIdleTimer()
            return { value: undefined, done: true }
          }
        }
      }
    }
  }

  async connectRuntime() {
    if (this._modelChanging) {
      try {
        await this._modelChangePromise
      } catch {
        // model transition failed — continue to start fresh
      }
      if (this.isInferenceReady()) return true
    }
    if (this.isInferenceReady()) return true
    if (!this._detected) return false
    if (this._proc && !this._proc.killed) {
      this._cleanup()
    }
    try {
      return await this._spawnAndInitialize()
    } catch {
      return false
    }
  }

  _findBinary() {
    const name = GEMINI_BINARY
    const exts = process.platform === 'win32' ? ['.cmd', '.bat', '.exe', '.ps1', ''] : ['']
    const pathDirs = (process.env.PATH || '').split(path.delimiter)
    for (const dir of pathDirs) {
      for (const ext of exts) {
        const fullPath = path.join(dir, name + ext)
        try {
          if (fs.existsSync(fullPath)) return fullPath
        } catch {}
      }
    }
    return null
  }

  async _detectSession() {
    const geminiConfig = path.join(os.homedir(), '.gemini')
    try {
      if (fs.existsSync(geminiConfig)) {
        const entries = fs.readdirSync(geminiConfig)
        return entries.some(e => e === 'credentials.json' || e === 'settings.json')
      }
    } catch {}
    return false
  }

  async destroy() {
    this._restartCount = 0
    this._state.connected = false
    this._state.inferenceReady = false
    this._cleanup()
  }
}

module.exports = { GeminiAcpBridge }
