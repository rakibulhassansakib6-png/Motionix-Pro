const TELEMETRY_INTERVAL_MS = 15000
const MAX_TELEMETRY_HISTORY = 50
const MAX_HEALTH_SNAPSHOTS = 100
const HEALTH_EVENT_TTL_MS = 3600000

class RuntimeTelemetryEmitter {
  constructor(providerManager, authOrchestrator, runtimeEventBus, options = {}) {
    this.providerManager = providerManager
    this.authOrchestrator = authOrchestrator
    this.eventBus = runtimeEventBus
    this._telemetryInterval = options.telemetryInterval || TELEMETRY_INTERVAL_MS
    this._intervalId = null
    this._destroyed = false
    this._lastSnapshot = null
    this._telemetryHistory = []
    this._healthSnapshots = []
    this._degradedDurations = new Map()
    this._providerUptimes = new Map()
    this._reconnectFrequency = { totalReconnects: 0, lastWindowReset: Date.now(), windowCounts: [] }
    this._staleConnections = 0
    this._degradedStateDuration = 0
  }

  start() {
    if (this._intervalId) return
    this._intervalId = setInterval(() => this._emitTelemetry(), this._telemetryInterval)
    this._intervalId.unref()
    this._emitTelemetry()
  }

  _emitTelemetry() {
    if (this._destroyed) return

    const snapshot = {
      timestamp: Date.now(),
      uptime: process.uptime(),
      ws: this._collectWsHealth(),
      providers: this._collectProviderHealth(),
      auth: this._collectAuthSummary(),
      reconnect: this._collectReconnectStats(),
      entitlement: this._collectEntitlementActivity(),
      throughput: this._collectThroughput(),
      health: this._collectRuntimeHealth()
    }

    const published = this.eventBus.publish('runtime.telemetry', {
      type: 'telemetry-snapshot',
      snapshot
    })

    if (published) {
      this._telemetryHistory.push({ ...snapshot, publishedAt: Date.now() })
      if (this._telemetryHistory.length > MAX_TELEMETRY_HISTORY) {
        this._telemetryHistory.shift()
      }
      this._lastSnapshot = snapshot
    }
  }

  _collectWsHealth() {
    return {
      timestamp: Date.now()
    }
  }

  _collectProviderHealth() {
    const summary = { total: 0, connected: 0, degraded: 0, disconnected: 0, error: 0, providers: [] }
    if (!this.providerManager || !this.providerManager.providers) return summary

    for (const [name, provider] of this.providerManager.providers) {
      summary.total++
      const state = provider.state || 'unknown'
      if (state === 'connected') summary.connected++
      else if (state === 'degraded') summary.degraded++
      else if (state === 'disconnected' || state === 'unreachable' || state === 'unauthorized') summary.disconnected++
      else summary.error++

      summary.providers.push({
        name,
        state,
        connected: !!provider.connected,
        degraded: !!provider.degraded,
        reconnectRequired: !!provider.reconnectRequired,
        errorRate: provider.errorRate || 0,
        consecutiveErrors: provider.consecutiveErrors || 0,
        totalDegradations: provider.totalDegradations || 0,
        lastDegradedTransition: provider.lastDegradedTransition || null,
        latency: provider.latency || null
      })
    }
    return summary
  }

  _collectAuthSummary() {
    const summary = { total: 0, authenticated: 0, disconnected: 0, states: [] }
    if (!this.authOrchestrator || !this.authOrchestrator.providerStates) return summary

    for (const [providerId, state] of this.authOrchestrator.providerStates) {
      summary.total++
      if (state.status === 'connected' || state.status === 'authenticated') summary.authenticated++
      else summary.disconnected++

      summary.states.push({
        provider: providerId,
        status: state.status
      })
    }
    return summary
  }

  _collectReconnectStats() {
    return {}
  }

  _collectEntitlementActivity() {
    return {}
  }

  _collectThroughput() {
    if (!this.eventBus) return {}
    const diag = this.eventBus.getDiagnostics()
    return {
      totalPublished: diag.totalPublished || 0,
      totalDeduplicated: diag.totalDeduplicated || 0,
      totalThrottled: diag.totalThrottled || 0,
      channelsActive: diag.channelsActive || 0,
      activeClients: diag.activeClients || 0
    }
  }

  _collectRuntimeHealth() {
    const providerUptimeInfo = {}
    if (this.providerManager && this.providerManager.providers) {
      for (const [name, provider] of this.providerManager.providers) {
        if (!this._providerUptimes.has(name)) {
          this._providerUptimes.set(name, { connectedAt: null, lastStateChange: Date.now() })
        }
        const uptime = this._providerUptimes.get(name)
        if (provider.state === 'connected' && !uptime.connectedAt) {
          uptime.connectedAt = Date.now()
        } else if (provider.state !== 'connected') {
          uptime.connectedAt = null
        }
        uptime.lastStateChange = Date.now()

        providerUptimeInfo[name] = {
          connectedMs: uptime.connectedAt ? Date.now() - uptime.connectedAt : null,
          isHealthy: provider.state === 'connected',
          degradedSince: provider.lastDegradedTransition || provider.degraded ? (uptime.degradedStartedAt || Date.now()) : null
        }
        if (!provider.degraded) {
          uptime.degradedStartedAt = null
        } else if (!uptime.degradedStartedAt) {
          uptime.degradedStartedAt = Date.now()
        }
      }
    }

    return {
      providerUptime: providerUptimeInfo,
      degradedStateDuration: this._degradedStateDuration,
      staleConnections: this._staleConnections
    }
  }

  getLastSnapshot() {
    return this._lastSnapshot
  }

  getTelemetryHistory(limit = 10) {
    return this._telemetryHistory.slice(-limit)
  }

  getDiagnostics() {
    return {
      running: !!this._intervalId,
      snapshotsCollected: this._telemetryHistory.length,
      lastSnapshotTime: this._lastSnapshot ? this._lastSnapshot.timestamp : null,
      uptime: this._lastSnapshot ? this._lastSnapshot.uptime : 0,
      destroyed: this._destroyed
    }
  }

  stop() {
    if (this._intervalId) {
      clearInterval(this._intervalId)
      this._intervalId = null
    }
  }

  destroy() {
    this._destroyed = true
    this.stop()
    this._telemetryHistory = []
    this._healthSnapshots = []
    this._degradedDurations.clear()
    this._providerUptimes.clear()
    this._lastSnapshot = null
  }
}

module.exports = { RuntimeTelemetryEmitter }
