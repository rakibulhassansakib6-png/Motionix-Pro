const { spawn } = require('child_process')
const { EventEmitter } = require('events')
const fs = require('fs')
const path = require('path')
const os = require('os')

const GEMINI_BINARY = 'gemini'

class GeminiCliBridge extends EventEmitter {
  constructor() {
    super()
    this._detected = false
    this._binaryPath = null
    this._state = {
      connected: false,
      authenticated: false,
      runtime: 'gemini-cli',
      inferenceReady: false,
      lastChecked: null,
      error: null
    }
  }

  async initialize() {
    this._binaryPath = this._findBinary()
    this._detected = !!this._binaryPath
    if (!this._detected) {
      this._state.error = 'Gemini CLI not found in PATH'
      return false
    }
    this._state.authenticated = true
    this._state.connected = true
    this._state.inferenceReady = true
    return true
  }

  isInferenceReady() {
    return this._state.inferenceReady
  }

  getRuntimeState() {
    return { ...this._state }
  }

  getBinaryPath() {
    return this._binaryPath
  }

  async generate(model, prompt, options = {}) {
    const startTime = Date.now()
    const iterable = this._createAsyncIterable(prompt, { ...options, model: model })
    const tokens = []
    for await (const chunk of iterable) {
      tokens.push(chunk.text || chunk)
    }
    return {
      provider: 'google',
      content: tokens.join(''),
      isStream: false,
      model: model || 'gemini-2.0-flash',
      latency: Date.now() - startTime
    }
  }

  async streamGenerate(model, prompt, options = {}) {
    const startTime = Date.now()
    const stream = this._createAsyncIterable(prompt, { ...options, model: model })
    return {
      provider: 'google',
      content: stream,
      isStream: true,
      model: model || 'gemini-2.0-flash',
      latency: Date.now() - startTime
    }
  }

  _createAsyncIterable(prompt, options = {}) {
    if (!this._detected) {
      throw new Error('Gemini CLI not detected. Run: npm install -g @google/gemini')
    }

    const binPath = this._binaryPath
    const quote = (s) => `"${s.replace(/"/g, '\\"')}"`
    // cmd.exe strips newlines in shell:true mode; flatten to avoid truncation
    const flatPrompt = prompt.replace(/\r?\n/g, ' ').replace(/\s+/g, ' ')
    const parts = [
      binPath.includes(' ') ? quote(binPath) : binPath,
      '--skip-trust',
      '-p', quote(flatPrompt),
      '-o', 'stream-json'
    ]
    if (options.model) {
      parts.push('-m', quote(options.model))
    }
    const cmdLine = parts.join(' ')

    const spawnOptions = {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        GEMINI_CLI_DISABLE_ANIMATION: '1',
        GEMINI_CLI_TRUST_ALL: 'true',
        TERM: 'dumb',
        NO_COLOR: '1'
      },
      shell: true
    }

    // ── Multi-stage timeout configuration ──
    const FIRST_ACTIVITY_TIMEOUT = options.firstActivityTimeout || 90000   // Stage 1: 90s for first output
    const ACTIVE_STALL_TIMEOUT = options.activeStallTimeout || 25000       // Stage 2: 25s stall mid-stream
    const HARD_MAX_RUNTIME = options.hardMaxRuntime || 300000              // Stage 3: 5min absolute ceiling
    const MAX_PENDING = 10

    let pendingChunks = []
    let done = false
    let error = null
    let resolveNext = null
    let nextPromise = null
    let cleanedUp = false

    // Timeout stage tracking
    let stage = 'awaiting-first-activity'   // 'awaiting-first-activity' | 'active-stream' | 'completed' | 'failed'
    let firstActivityDetected = false
    let lastActivityTime = Date.now()
    let timeoutStage = null                  // which stage triggered: 1, 2, or 3

    let firstActivityTimer = null
    let stallTimer = null
    let maxRuntimeTimer = null

    const clearAllTimers = () => {
      if (firstActivityTimer) { clearTimeout(firstActivityTimer); firstActivityTimer = null }
      if (stallTimer) { clearTimeout(stallTimer); stallTimer = null }
      if (maxRuntimeTimer) { clearTimeout(maxRuntimeTimer); maxRuntimeTimer = null }
    }

    // Record any activity from the runtime — resets stall timer, transitions stage
    const recordActivity = () => {
      lastActivityTime = Date.now()
      if (!firstActivityDetected) {
        firstActivityDetected = true
        stage = 'active-stream'
        // First activity seen — clear the first-activity timer, start stall monitoring
        if (firstActivityTimer) { clearTimeout(firstActivityTimer); firstActivityTimer = null }
      }
      // Reset stall timer on every activity
      if (stallTimer) { clearTimeout(stallTimer); stallTimer = null }
      stallTimer = setTimeout(() => {
        if (cleanedUp || done) return
        timeoutStage = 2
        const msg = `Gemini CLI stream stalled — no activity for ${ACTIVE_STALL_TIMEOUT / 1000}s`
        error = new Error(msg)
        stage = 'failed'
        if (resolveNext) {
          const r = resolveNext
          resolveNext = null
          nextPromise = null
          r(Promise.reject(error))
        }
        cleanup()
      }, ACTIVE_STALL_TIMEOUT)
      if (stallTimer.unref) stallTimer.unref()
    }

    const proc = spawn(cmdLine, [], spawnOptions)

    // Centralized cleanup — kills the process tree, closes readline, frees all references
    const cleanup = () => {
      if (cleanedUp) return
      cleanedUp = true
      done = true
      clearAllTimers()
      try {
        rlInterface.removeAllListeners()
        proc.stdout.removeAllListeners()
        proc.stderr.removeAllListeners()
        proc.removeAllListeners()
        rlInterface.close()
      } catch {}
      if (!proc.killed) {
        try { proc.kill('SIGTERM') } catch {}
        // Force kill after 2s if SIGTERM didn't work
        setTimeout(() => {
          if (!proc.killed) { try { proc.kill('SIGKILL') } catch {} }
        }, 2000).unref()
      }
      pendingChunks = []
      if (resolveNext) {
        const r = resolveNext
        resolveNext = null
        nextPromise = null
        r({ value: undefined, done: true })
      }
    }

    // Consume stderr to prevent OS pipe buffer from blocking the process
    const stderrHandler = () => {}
    proc.stderr.on('data', stderrHandler)

    const rl = require('readline')
    const rlInterface = rl.createInterface({ input: proc.stdout, crlfDelay: Infinity })

    // ── Stage 1: First Activity Timeout ──
    // If the runtime produces no output at all within the window, it's likely dead on arrival
    firstActivityTimer = setTimeout(() => {
      if (cleanedUp || done || firstActivityDetected) return
      timeoutStage = 1
      const msg = `Gemini CLI did not produce any output within ${FIRST_ACTIVITY_TIMEOUT / 1000}s`
      error = new Error(msg)
      stage = 'failed'
      if (resolveNext) {
        const r = resolveNext
        resolveNext = null
        nextPromise = null
        r(Promise.reject(error))
      }
      cleanup()
    }, FIRST_ACTIVITY_TIMEOUT)
    if (firstActivityTimer.unref) firstActivityTimer.unref()

    // ── Stage 3: Hard Max Runtime ──
    // Absolute ceiling — kills even active streams that run too long
    maxRuntimeTimer = setTimeout(() => {
      if (cleanedUp || done) return
      timeoutStage = 3
      const msg = `Gemini CLI exceeded maximum runtime of ${HARD_MAX_RUNTIME / 60000}m`
      error = new Error(msg)
      stage = 'failed'
      if (resolveNext) {
        const r = resolveNext
        resolveNext = null
        nextPromise = null
        r(Promise.reject(error))
      }
      cleanup()
    }, HARD_MAX_RUNTIME)
    if (maxRuntimeTimer.unref) maxRuntimeTimer.unref()

    // ── Activity detection on every line event ──
    // Any parsed line from the runtime counts as activity:
    // init, message, tool_use, tool_result, result
    rlInterface.on('line', (line) => {
      if (cleanedUp) return
      if (!line.trim()) return

      // Every parseable line is activity — reset stall timer
      let parsed = null
      try {
        parsed = JSON.parse(line)
      } catch {
        // Non-JSON line (e.g. warnings from gemini.cmd)
        recordActivity()
        return
      }

      // Record activity for ANY valid event type
      recordActivity()

      try {
        let yieldedChunk = false

        if (parsed.type === 'message' && parsed.role === 'assistant' && parsed.content) {
          const chunk = { text: parsed.content }
          yieldedChunk = true
          if (resolveNext) {
            const r = resolveNext
            resolveNext = null
            nextPromise = null
            r({ value: chunk, done: false })
          } else if (pendingChunks.length < MAX_PENDING) {
            pendingChunks.push(chunk)
          } else {
            pendingChunks.shift()
            pendingChunks.push(chunk)
          }
        }

        if (parsed.type === 'result' && parsed.status === 'success') {
          yieldedChunk = true
          done = true
          stage = 'completed'
          if (resolveNext) {
            const r = resolveNext
            resolveNext = null
            nextPromise = null
            r({ value: undefined, done: true })
          }
          cleanup()
        }

        if (parsed.type === 'result' && parsed.status !== 'success') {
          yieldedChunk = true
          const errorMsg = parsed.error?.message || parsed.error?.error || `Gemini CLI returned: ${parsed.status}`
          error = new Error(errorMsg)
          stage = 'failed'
          if (resolveNext) {
            const r = resolveNext
            resolveNext = null
            nextPromise = null
            r(Promise.reject(error))
          }
          cleanup()
        }

        if (!yieldedChunk && parsed.type) {
          const chunk = { _activity: true, _activityType: parsed.type }
          if (resolveNext) {
            const r = resolveNext
            resolveNext = null
            nextPromise = null
            r({ value: chunk, done: false })
          } else if (pendingChunks.length < MAX_PENDING) {
            pendingChunks.push(chunk)
          } else {
            pendingChunks.shift()
            pendingChunks.push(chunk)
          }
        }
      } catch {
        // skip
      }
    })

    rlInterface.on('close', () => {
      if (cleanedUp) return
      if (!done && !error) {
        if (!firstActivityDetected) {
          error = new Error('Gemini CLI closed stream without producing a response')
        }
        if (!done) done = true
        stage = 'failed'
        if (resolveNext) {
          const r = resolveNext
          resolveNext = null
          nextPromise = null
          r(error ? Promise.reject(error) : { value: undefined, done: true })
        }
      }
      cleanup()
    })

    proc.on('exit', (code) => {
      if (cleanedUp) return
      if (code !== 0 && !firstActivityDetected && !error) {
        error = new Error(`Gemini CLI exited with code ${code}`)
      }
      rlInterface.close()
    })

    proc.on('error', (err) => {
      if (cleanedUp) return
      if (!error) error = new Error(`Gemini CLI process error: ${err.message}`)
      rlInterface.close()
    })

    return {
      [Symbol.asyncIterator]() {
        return {
          async next() {
            if (pendingChunks.length > 0) {
              return { value: pendingChunks.shift(), done: false }
            }
            if (done) return { value: undefined, done: true }
            if (error) throw error
            if (!nextPromise) {
              nextPromise = new Promise((resolve) => {
                resolveNext = resolve
              })
            }
            return nextPromise
          },
          async return() {
            cleanup()
            return { value: undefined, done: true }
          }
        }
      }
    }
  }

  async connectRuntime() {
    return this.isInferenceReady()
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
    this._state.connected = false
    this._state.inferenceReady = false
  }
}

module.exports = { GeminiCliBridge }
