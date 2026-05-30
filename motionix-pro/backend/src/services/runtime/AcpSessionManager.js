const { EventEmitter } = require('events')
const { GeminiAcpBridge } = require('./GeminiAcpBridge')
const { GeminiCliBridge } = require('./GeminiCliBridge')

class AcpSessionManager extends EventEmitter {
  constructor() {
    super()
    this._acpBridge = new GeminiAcpBridge()
    this._cliBridge = new GeminiCliBridge()

    this._activeBridge = null
    this._primaryMode = false
    this._fallbackMode = false
    this._healthState = 'initializing'
    this._restartCount = 0
    this._lastHealthCheck = null
    this._healthCheckInterval = null
    this._recoveryTimer = null
    this._cleanedUp = false
  }

  _computeStatusKey() {
    if (this._healthState === 'failed') return 'offline'
    if (this._fallbackMode || this._healthState === 'fallback_active') return 'fallback'
    const ready = this.isInferenceReady()
    if (this._healthState === 'degraded' && !ready && this._restartCount > 0) return 'recovering'
    if (this._healthState === 'healthy' && ready) return 'ready'
    if (this._healthState === 'healthy') return 'starting'
    if (this._healthState === 'degraded' && ready) return 'ready'
    return 'offline'
  }

  _emitStatus() {
    const statusKey = this._computeStatusKey()
    const diagnostics = this.getDiagnostics()
    this.emit('runtime:status-change', { statusKey, diagnostics })
  }

  async initialize() {
    if (this._cleanedUp) return false

    const acpOk = await this._acpBridge.initialize()
    if (acpOk) {
      this._activeBridge = this._acpBridge
      this._primaryMode = true
      this._fallbackMode = false
      this._healthState = 'healthy'
      this._startHealthChecks()
      this._emitStatus()
      return true
    }

    const cliOk = await this._cliBridge.initialize()
    if (cliOk) {
      this._activeBridge = this._cliBridge
      this._primaryMode = false
      this._fallbackMode = true
      this._healthState = 'fallback_active'
      this._emitStatus()
      return true
    }

    this._healthState = 'failed'
    this._emitStatus()
    return false
  }

  _startHealthChecks() {
    if (this._healthCheckInterval) return
    this._healthCheckInterval = setInterval(() => this._healthCheck(), 30000)
    if (this._healthCheckInterval.unref) this._healthCheckInterval.unref()
  }

  _stopHealthChecks() {
    if (this._healthCheckInterval) {
      clearInterval(this._healthCheckInterval)
      this._healthCheckInterval = null
    }
  }

  async _healthCheck() {
    this._lastHealthCheck = Date.now()

    if (this._primaryMode && this._acpBridge) {
      if (this._acpBridge._modelChanging) return
      const procAlive = !this._acpBridge._cleanedUp && this._acpBridge._proc && !this._acpBridge._proc.killed && !this._acpBridge._procExited
      const timeSinceActivity = this._acpBridge.getTimeSinceLastActivity()
      const hung = procAlive && timeSinceActivity > 60000
      const dead = !procAlive

      if (dead || hung) {
        this._restartCount++
        if (hung) {
          this._acpBridge._cleanup()
        }
        const restarted = await this._acpBridge.connectRuntime()
        if (restarted) {
          this._healthState = 'degraded'
          this._emitStatus()
        } else {
          this._fallbackToCli(hung ? 'acp_hung' : 'acp_unavailable')
        }
      } else if (this._healthState === 'degraded') {
        this._healthState = 'healthy'
        this._emitStatus()
      }
    }

    if (this._fallbackMode) {
      const cliReady = this._cliBridge && this._cliBridge.isInferenceReady()
      if (!cliReady) {
        await this._cliBridge.initialize()
      }
    }
  }

  async _fallbackToCli(reason) {
    if (this._fallbackMode) return

    this._primaryMode = false
    this._fallbackMode = true
    this._healthState = 'fallback_active'

    if (!this._cliBridge.isInferenceReady()) {
      await this._cliBridge.initialize()
    }

    this._activeBridge = this._cliBridge

    this._emitStatus()

    this._startAcpRecovery()
  }

  _startAcpRecovery() {
    if (this._recoveryTimer) return
    this._recoveryTimer = setInterval(async () => {
      if (this._primaryMode) {
        this._stopAcpRecovery()
        return
      }
      const restored = await this._acpBridge.connectRuntime()
      if (restored) {
        this._activeBridge = this._acpBridge
        this._primaryMode = true
        this._fallbackMode = false
        this._healthState = 'degraded'
        this._emitStatus()
        this._stopAcpRecovery()
      }
    }, 60000)
    if (this._recoveryTimer.unref) this._recoveryTimer.unref()
  }

  _stopAcpRecovery() {
    if (this._recoveryTimer) {
      clearInterval(this._recoveryTimer)
      this._recoveryTimer = null
    }
  }

  async _tryRestoreAcp() {
    if (this._primaryMode) return true
    if (this._cleanedUp) return false

    const acpOk = await this._acpBridge.connectRuntime()
    if (acpOk) {
      this._activeBridge = this._acpBridge
      this._primaryMode = true
      this._fallbackMode = false
      this._healthState = 'degraded'
      this._emitStatus()
      return true
    }
    return false
  }

  async _tryFallback() {
    if (this._fallbackMode) return true
    if (this._cleanedUp) return false

    this._fallbackToCli('generate_error')
    return this._fallbackMode
  }

  // ─── Bridge Interface ───

  async generate(model, prompt, options = {}) {
    if (!this._activeBridge) throw new Error('ACP runtime not initialized')

    try {
      return await this._activeBridge.generate(model, prompt, options)
    } catch (err) {
      if (this._primaryMode) {
        this._restartCount++
        await this._tryFallback()
        try {
          return await this._activeBridge.generate(model, prompt, options)
        } catch (fallbackErr) {
          throw fallbackErr
        }
      }
      throw err
    }
  }

  async streamGenerate(model, prompt, options = {}) {
    if (!this._activeBridge) throw new Error('ACP runtime not initialized')

    try {
      return await this._activeBridge.streamGenerate(model, prompt, options)
    } catch (err) {
      if (this._primaryMode) {
        this._restartCount++
        await this._tryFallback()
        try {
          return await this._activeBridge.streamGenerate(model, prompt, options)
        } catch (fallbackErr) {
          throw fallbackErr
        }
      }
      throw err
    }
  }

  isInferenceReady() {
    return this._activeBridge ? this._activeBridge.isInferenceReady() : false
  }

  getRuntimeState() {
    const bridgeState = this._activeBridge ? this._activeBridge.getRuntimeState() : {}
    return {
      ...bridgeState,
      primaryMode: this._primaryMode,
      fallbackMode: this._fallbackMode,
      healthState: this._healthState,
      restartCount: this._restartCount,
      lastHealthCheck: this._lastHealthCheck,
      acpReady: this._acpBridge ? this._acpBridge.isInferenceReady() : false,
      cliReady: this._cliBridge ? this._cliBridge.isInferenceReady() : false,
      runtime: this._primaryMode ? 'gemini-acp' : (this._fallbackMode ? 'gemini-cli' : 'none')
    }
  }

  getBinaryPath() {
    return this._activeBridge ? this._activeBridge.getBinaryPath() : null
  }

  getBridge() {
    return this
  }

  getAcpBridge() {
    return this._acpBridge
  }

  getCliBridge() {
    return this._cliBridge
  }

  async connectRuntime() {
    if (this._activeBridge && this._activeBridge.isInferenceReady()) return true

    if (this._primaryMode || (!this._fallbackMode && this._acpBridge)) {
      const ok = await this._tryRestoreAcp()
      if (ok) return true

      await this._tryFallback()
      return this._fallbackMode && this._activeBridge && this._activeBridge.isInferenceReady()
    }

    if (this._fallbackMode) {
      const ok = await this._cliBridge.connectRuntime()
      return ok
    }

    return false
  }

  getDiagnostics() {
    return {
      healthState: this._healthState,
      primaryMode: this._primaryMode,
      fallbackMode: this._fallbackMode,
      restartCount: this._restartCount,
      lastHealthCheck: this._lastHealthCheck,
      acpReady: this._acpBridge ? this._acpBridge.isInferenceReady() : false,
      cliReady: this._cliBridge ? this._cliBridge.isInferenceReady() : false,
      binaryPath: this.getBinaryPath(),
      runtime: this._primaryMode ? 'gemini-acp' : (this._fallbackMode ? 'gemini-cli' : 'none'),
      connected: this.isInferenceReady(),
      inferenceReady: this.isInferenceReady()
    }
  }

  getState() {
    return {
      connected: this.isInferenceReady(),
      inferenceReady: this.isInferenceReady(),
      cliDetected: !!this.getBinaryPath(),
      runtime: this._primaryMode ? 'gemini-acp' : (this._fallbackMode ? 'gemini-cli' : 'none'),
      healthState: this._healthState,
      restartCount: this._restartCount,
      primaryMode: this._primaryMode,
      fallbackMode: this._fallbackMode,
      lastChecked: Date.now(),
      error: this._healthState === 'failed' ? 'Both ACP and fallback runtimes unavailable' : null
    }
  }

  async detect() {
    return {
      acpDetected: !!this._acpBridge.getBinaryPath(),
      cliDetected: !!this._cliBridge.getBinaryPath(),
      connected: this.isInferenceReady(),
      binaryPath: this.getBinaryPath(),
      inferenceReady: this.isInferenceReady(),
      activeRuntime: this._primaryMode ? 'acp' : (this._fallbackMode ? 'cli' : 'none')
    }
  }

  async switchToFallback() {
    await this._fallbackToCli('manual_switch')
  }

  async tryRestoreAcp() {
    return this._tryRestoreAcp()
  }

  async destroy() {
    this._cleanedUp = true
    this._stopHealthChecks()
    this._stopAcpRecovery()
    await this._acpBridge.destroy()
    await this._cliBridge.destroy()
    this._activeBridge = null
    this._primaryMode = false
    this._fallbackMode = false
    this._healthState = 'failed'
    this._emitStatus()
  }
}

module.exports = { AcpSessionManager }
