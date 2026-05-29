const DIAGNOSTICS_INTERVAL_MS = 15000
const MEMORY_INTERVAL_MS = 30000

class LiveDiagnosticsChannel {
  constructor(runtimeEventBus, options = {}) {
    this.eventBus = runtimeEventBus
    this.webSocketBridge = options.webSocketBridge || null
    this.heartbeatManager = options.heartbeatManager || null
    this.subscriptionManager = options.subscriptionManager || null
    this.telemetryEmitter = options.telemetryEmitter || null
    this.eventTraceManager = options.eventTraceManager || null
    this._diagnosticsInterval = options.diagnosticsInterval || DIAGNOSTICS_INTERVAL_MS
    this._memoryInterval = options.memoryInterval || MEMORY_INTERVAL_MS
    this._timer = null
    this._memoryTimer = null
    this._running = false
    this._lastMemoryUsage = null
    this._diagnostics = {
      totalPublishes: 0,
      startedAt: null,
      running: false
    }
  }

  start() {
    if (this._running) return
    this._running = true
    this._diagnostics.startedAt = Date.now()
    this._diagnostics.running = true

    this._timer = setInterval(() => {
      this._publishBridgeDiagnostics()
    }, this._diagnosticsInterval)

    this._memoryTimer = setInterval(() => {
      this._publishMemoryDiagnostics()
    }, this._memoryInterval)

    this._publishBridgeDiagnostics()
  }

  _publishBridgeDiagnostics() {
    const diagnostics = {}

    if (this.webSocketBridge) {
      diagnostics.webSocket = this.webSocketBridge.getDiagnostics()
    }

    if (this.heartbeatManager) {
      diagnostics.heartbeat = this.heartbeatManager.getStats()
    }

    if (this.subscriptionManager) {
      diagnostics.subscriptions = this.subscriptionManager.getDiagnostics()
    }

    if (this.eventBus) {
      diagnostics.eventBus = this.eventBus.getDiagnostics()
    }

    if (this.telemetryEmitter) {
      const lastSnapshot = this.telemetryEmitter.getLastSnapshot()
      if (lastSnapshot) {
        diagnostics.telemetry = {
          providers: lastSnapshot.providers,
          auth: lastSnapshot.auth,
          health: lastSnapshot.health
        }
      }
      diagnostics.telemetryEmitter = this.telemetryEmitter.getDiagnostics()
    }

    if (this.eventTraceManager) {
      diagnostics.eventTrace = this.eventTraceManager.getDiagnostics()
      diagnostics.reconnectHistory = this.eventTraceManager.getReconnectHistory(5)
      diagnostics.providerTransitions = this.eventTraceManager.getProviderTransitionHistory(5)
      diagnostics.authTransitions = this.eventTraceManager.getAuthTransitionHistory(5)
      diagnostics.entitlementRefreshes = this.eventTraceManager.getEntitlementRefreshHistory(5)
    }

    diagnostics.uptime = process.uptime()
    diagnostics.timestamp = Date.now()

    const published = this.eventBus.publish('runtime.diagnostics', {
      type: 'connection',
      diagnostics
    })

    if (published) {
      this._diagnostics.totalPublishes++
    }
  }

  _publishMemoryDiagnostics() {
    try {
      const mem = process.memoryUsage()
      const usage = {
        rss: Math.round(mem.rss / 1024 / 1024 * 100) / 100,
        heapTotal: Math.round(mem.heapTotal / 1024 / 1024 * 100) / 100,
        heapUsed: Math.round(mem.heapUsed / 1024 / 1024 * 100) / 100,
        external: Math.round(mem.external / 1024 / 1024 * 100) / 100
      }

      const published = this.eventBus.publish('runtime.diagnostics', {
        type: 'memory',
        usage,
        delta: this._lastMemoryUsage ? {
          rss: Math.round((usage.rss - this._lastMemoryUsage.rss) * 100) / 100,
          heapUsed: Math.round((usage.heapUsed - this._lastMemoryUsage.heapUsed) * 100) / 100
        } : null,
        timestamp: Date.now()
      })

      this._lastMemoryUsage = usage
      if (published) {
        this._diagnostics.totalPublishes++
      }
    } catch {}
  }

  stop() {
    this._running = false
    this._diagnostics.running = false
    if (this._timer) {
      clearInterval(this._timer)
      this._timer = null
    }
    if (this._memoryTimer) {
      clearInterval(this._memoryTimer)
      this._memoryTimer = null
    }
  }

  getDiagnostics() {
    return {
      ...this._diagnostics,
      uptime: this._diagnostics.startedAt ? Date.now() - this._diagnostics.startedAt : 0
    }
  }

  setTelemetrySources(options = {}) {
    if (options.telemetryEmitter) this.telemetryEmitter = options.telemetryEmitter
    if (options.eventTraceManager) this.eventTraceManager = options.eventTraceManager
  }

  destroy() {
    this.stop()
    this.webSocketBridge = null
    this.heartbeatManager = null
    this.subscriptionManager = null
    this.telemetryEmitter = null
    this.eventTraceManager = null
    this._lastMemoryUsage = null
  }
}

module.exports = { LiveDiagnosticsChannel }
