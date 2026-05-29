const MAX_TRACES = 500
const MAX_TRACES_PER_TYPE = 100
const TRACE_EVENT_TTL_MS = 3600000

const TRACE_TYPES = {
  PROVIDER_TRANSITION: 'provider-transition',
  AUTH_TRANSITION: 'auth-transition',
  RECONNECT_FLOW: 'reconnect-flow',
  ENTITLEMENT_REFRESH: 'entitlement-refresh',
  WS_RECONNECT: 'ws-reconnect',
  DIAGNOSTICS_SNAPSHOT: 'diagnostics-snapshot',
  TELEMETRY_SNAPSHOT: 'telemetry-snapshot',
  DEGRADED_HEARTBEAT: 'degraded-heartbeat',
  STATE_ANOMALY: 'state-anomaly'
}

class EventTraceManager {
  constructor(eventBus, options = {}) {
    this.eventBus = eventBus
    this._maxTraces = options.maxTraces || MAX_TRACES
    this._maxPerType = options.maxPerType || MAX_TRACES_PER_TYPE
    this._traces = []
    this._typeIndex = new Map()
    this._traceCounts = new Map()
    this._wired = false
    this._running = false
    this._destroyed = false
    this._diagnostics = {
      totalRecorded: 0,
      totalDeduplicated: 0,
      traceCount: 0,
      startedAt: null
    }
  }

  start() {
    if (this._running || this._destroyed) return
    this._running = true
    this._diagnostics.startedAt = Date.now()
    this._wireSubscriptions()
    this._diagnostics.totalRecorded = this._traces.length
  }

  _wireSubscriptions() {
    if (this._wired || !this.eventBus) return
    this._wired = true

    const bus = this.eventBus
    const self = this

    const typePatterns = [
      { channel: 'provider.connected', traceType: TRACE_TYPES.PROVIDER_TRANSITION },
      { channel: 'provider.disconnected', traceType: TRACE_TYPES.PROVIDER_TRANSITION },
      { channel: 'provider.degraded', traceType: TRACE_TYPES.PROVIDER_TRANSITION },
      { channel: 'provider.recovered', traceType: TRACE_TYPES.PROVIDER_TRANSITION },
      { channel: 'provider.reconnect-required', traceType: TRACE_TYPES.PROVIDER_TRANSITION },
      { channel: 'auth.expired', traceType: TRACE_TYPES.AUTH_TRANSITION },
      { channel: 'auth.restored', traceType: TRACE_TYPES.AUTH_TRANSITION },
      { channel: 'auth.degraded', traceType: TRACE_TYPES.AUTH_TRANSITION },
      { channel: 'auth.reconnect-required', traceType: TRACE_TYPES.AUTH_TRANSITION },
      { channel: 'reconnect.started', traceType: TRACE_TYPES.RECONNECT_FLOW },
      { channel: 'reconnect.recovered', traceType: TRACE_TYPES.RECONNECT_FLOW },
      { channel: 'reconnect.failed', traceType: TRACE_TYPES.RECONNECT_FLOW },
      { channel: 'reconnect.requires-user-action', traceType: TRACE_TYPES.RECONNECT_FLOW },
      { channel: 'entitlement.updated', traceType: TRACE_TYPES.ENTITLEMENT_REFRESH },
      { channel: 'entitlement.invalidated', traceType: TRACE_TYPES.ENTITLEMENT_REFRESH }
    ]

    for (const { channel, traceType } of typePatterns) {
      const handler = (event) => {
        self._recordTrace(traceType, {
          channel,
          provider: event.provider,
          event
        })
      }
      bus.on(channel, handler)
      if (!self._handlerRefs) self._handlerRefs = new Map()
      if (!self._handlerRefs.has(channel)) self._handlerRefs.set(channel, [])
      self._handlerRefs.get(channel).push(handler)
    }

    const runtimeConnHandler = (event) => {
      self._recordTrace(TRACE_TYPES.WS_RECONNECT, {
        channel: 'runtime.connection',
        eventType: event.type,
        event
      })
    }
    bus.on('runtime.connection', runtimeConnHandler)
    if (!self._handlerRefs.has('runtime.connection')) self._handlerRefs.set('runtime.connection', [])
    self._handlerRefs.get('runtime.connection').push(runtimeConnHandler)

    const runtimeDiagHandler = (event) => {
      self._recordTrace(TRACE_TYPES.DIAGNOSTICS_SNAPSHOT, {
        channel: 'runtime.diagnostics',
        type: event.type,
        diagnostics: event.diagnostics,
        timestamp: event.timestamp
      })
    }
    bus.on('runtime.diagnostics', runtimeDiagHandler)
    if (!self._handlerRefs.has('runtime.diagnostics')) self._handlerRefs.set('runtime.diagnostics', [])
    self._handlerRefs.get('runtime.diagnostics').push(runtimeDiagHandler)

    const runtimeTelemetryHandler = (event) => {
      if (event.type === 'telemetry-snapshot') {
        self._recordTrace(TRACE_TYPES.TELEMETRY_SNAPSHOT, {
          channel: 'runtime.telemetry',
          telemetry: event.snapshot,
          timestamp: event.snapshot.timestamp
        })
      }
    }
    bus.on('runtime.telemetry', runtimeTelemetryHandler)
    if (!self._handlerRefs.has('runtime.telemetry')) self._handlerRefs.set('runtime.telemetry', [])
    self._handlerRefs.get('runtime.telemetry').push(runtimeTelemetryHandler)
  }

  _recordTrace(traceType, traceData) {
    if (this._destroyed) return

    const trace = {
      id: `${traceType}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      type: traceType,
      timestamp: Date.now(),
      data: traceData
    }

    this._traces.push(trace)
    this._diagnostics.totalRecorded++

    const typeKey = traceType
    if (!this._typeIndex.has(typeKey)) {
      this._typeIndex.set(typeKey, [])
    }
    const typeTraces = this._typeIndex.get(typeKey)
    typeTraces.push(trace)
    if (typeTraces.length > this._maxPerType) {
      const removed = typeTraces.shift()
      this._traces = this._traces.filter(t => t.id !== removed.id)
    }

    if (this._traces.length > this._maxTraces) {
      const removed = this._traces.shift()
      const removedType = removed.type
      const typeList = this._typeIndex.get(removedType)
      if (typeList) {
        const idx = typeList.findIndex(t => t.id === removed.id)
        if (idx !== -1) typeList.splice(idx, 1)
      }
    }

    this._diagnostics.traceCount = this._traces.length
  }

  getTraces(traceType, limit = 20) {
    if (traceType) {
      const traces = this._typeIndex.get(traceType) || []
      return traces.slice(-limit)
    }
    return this._traces.slice(-limit)
  }

  getTracesByType() {
    const result = {}
    for (const [type, traces] of this._typeIndex) {
      result[type] = traces.length
    }
    return result
  }

  getProviderTransitionHistory(limit = 20) {
    return this.getTraces(TRACE_TYPES.PROVIDER_TRANSITION, limit)
  }

  getAuthTransitionHistory(limit = 20) {
    return this.getTraces(TRACE_TYPES.AUTH_TRANSITION, limit)
  }

  getReconnectHistory(limit = 20) {
    return this.getTraces(TRACE_TYPES.RECONNECT_FLOW, limit)
  }

  getEntitlementRefreshHistory(limit = 20) {
    return this.getTraces(TRACE_TYPES.ENTITLEMENT_REFRESH, limit)
  }

  getWsReconnectHistory(limit = 20) {
    return this.getTraces(TRACE_TYPES.WS_RECONNECT, limit)
  }

  clearTraces() {
    this._traces = []
    this._typeIndex.clear()
    this._diagnostics.traceCount = 0
  }

  getDiagnostics() {
    return {
      ...this._diagnostics,
      traceCount: this._traces.length,
      typeCounts: this.getTracesByType(),
      running: this._running,
      destroyed: this._destroyed,
      uptime: this._diagnostics.startedAt ? Date.now() - this._diagnostics.startedAt : 0
    }
  }

  stop() {
    if (!this._running) return
    this._running = false
    if (this._handlerRefs && this.eventBus) {
      for (const [channel, handlers] of this._handlerRefs) {
        for (const handler of handlers) {
          this.eventBus.removeListener(channel, handler)
        }
      }
    }
  }

  destroy() {
    this._destroyed = true
    this.stop()
    this._traces = []
    this._typeIndex.clear()
    this._traceCounts.clear()
    this._handlerRefs = null
  }
}

module.exports = { EventTraceManager, TRACE_TYPES }
