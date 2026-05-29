const fs = require('fs')
const path = require('path')
const os = require('os')
const { GeminiCliBridge } = require('./GeminiCliBridge')

class GeminiSessionManager {
  constructor() {
    this.bridge = new GeminiCliBridge()
    this._state = {
      connected: false,
      authenticated: false,
      runtime: 'gemini-cli',
      inferenceReady: false,
      cliDetected: false,
      sessionDetected: false,
      lastChecked: null,
      error: null
    }
    this._checkInterval = null
    this._listeners = new Map()
  }

  async initialize() {
    await this.bridge.initialize()
    await this._detectSession()
    this._state.cliDetected = this.bridge.getBinaryPath() !== null
    this._updateState()
    return this._state
  }

  async detect() {
    const cliDetected = this.bridge.getBinaryPath() !== null
    const sessionDetected = await this._detectSession()
    const connected = cliDetected && sessionDetected
    return {
      cliDetected,
      sessionDetected,
      connected,
      binaryPath: this.bridge.getBinaryPath(),
      inferenceReady: this.bridge.isInferenceReady()
    }
  }

  async connectRuntime() {
    if (this._state.inferenceReady) return { success: true, state: this._state }
    try {
      const ok = await this.bridge.connectRuntime()
      if (ok) {
        this._state.connected = true
        this._state.inferenceReady = true
        this._state.error = null
      }
      return { success: ok, state: this._state }
    } catch (err) {
      this._state.error = err.message
      return { success: false, error: err.message, state: this._state }
    }
  }

  getState() {
    return { ...this._state }
  }

  getBridge() {
    return this.bridge
  }

  isAvailable() {
    return this._state.cliDetected && this._state.sessionDetected
  }

  isReady() {
    return this._state.inferenceReady
  }

  on(event, callback) {
    if (!this._listeners.has(event)) {
      this._listeners.set(event, [])
    }
    this._listeners.get(event).push(callback)
    this.bridge.on(event, callback)
  }

  off(event, callback) {
    const cbs = this._listeners.get(event)
    if (cbs) {
      const idx = cbs.indexOf(callback)
      if (idx !== -1) cbs.splice(idx, 1)
    }
  }

  startMonitoring(intervalMs = 30000) {
    if (this._checkInterval) return
    this._checkInterval = setInterval(() => this._check(), intervalMs)
  }

  stopMonitoring() {
    if (this._checkInterval) {
      clearInterval(this._checkInterval)
      this._checkInterval = null
    }
  }

  async _check() {
    const prevReady = this._state.inferenceReady
    await this._detectSession()
    this._updateState()
    if (prevReady && !this._state.inferenceReady) {
      this._emitListeners('runtime:disconnected', { state: this._state })
    } else if (!prevReady && this._state.inferenceReady) {
      this._emitListeners('runtime:connected', { state: this._state })
    }
  }

  async _detectSession() {
    const geminiConfig = path.join(os.homedir(), '.gemini')
    try {
      if (fs.existsSync(geminiConfig)) {
        const entries = fs.readdirSync(geminiConfig)
        this._state.sessionDetected = entries.some(e =>
          e === 'credentials.json' || e === 'settings.json'
        )
      } else {
        this._state.sessionDetected = false
      }
    } catch {
      this._state.sessionDetected = false
    }
  }

  _updateState() {
    this._state.lastChecked = Date.now()
    this._state.connected = this.bridge.isInferenceReady()
    this._state.inferenceReady = this.bridge.isInferenceReady()
    this._state.authenticated = this._state.cliDetected && this._state.sessionDetected
  }

  _emitListeners(event, data) {
    const cbs = this._listeners.get(event)
    if (cbs) {
      for (const cb of cbs) cb(data)
    }
  }

  getDiagnostics() {
    return {
      state: this._state,
      binaryPath: this.bridge.getBinaryPath(),
      hasProcess: false
    }
  }

  async destroy() {
    this.stopMonitoring()
    await this.bridge.destroy()
    this._listeners.clear()
    this._state = {
      connected: false, authenticated: false,
      runtime: 'gemini-cli', inferenceReady: false,
      cliDetected: false, sessionDetected: false,
      lastChecked: null, error: null
    }
  }
}

module.exports = { GeminiSessionManager }
