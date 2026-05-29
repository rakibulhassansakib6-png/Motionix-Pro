const MAX_EVENTS = 500

const EVENT_TYPES = [
  'OAuth_Start', 'Callback_Server_Start', 'Redirect', 'Callback_Received',
  'Token_Exchange', 'Token_Exchanged', 'Provider_Linked', 'Frontend_Sync',
  'Stream_Start', 'Stream_Token', 'Stream_Complete', 'Stream_Error',
  'WebSocket_Connect', 'WebSocket_Disconnect', 'WebSocket_Message',
  'AI_Request', 'AI_Response', 'AI_Fallback', 'AI_Degraded',
  'Auth_Login', 'Auth_Logout', 'Auth_Refresh',
  'Pipeline_Start', 'Pipeline_Stage', 'Pipeline_Complete', 'Pipeline_Error',
  'System_Startup', 'System_Shutdown', 'System_Error',
  'Provider_Connect', 'Provider_Disconnect', 'Provider_Error',
  'Diagnostic_Snapshot'
]

const events = []

class ExecutionTimeline {
  record(type, data = {}) {
    if (!EVENT_TYPES.includes(type)) {
      process.nextTick(() => console.warn(`[ExecutionTimeline] Unknown event type "${type}"`))
    }
    const entry = {
      id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      type,
      timestamp: Date.now(),
      traceId: data.traceId || null,
      flowId: data.flowId || null,
      sessionId: data.sessionId || null,
      provider: data.provider || null,
      category: data.category || null,
      message: data.message || null,
      metadata: data.metadata || null,
      duration: data.duration || null
    }
    events.push(entry)
    if (events.length > MAX_EVENTS) events.shift()
    return entry
  }

  findByTraceId(traceId) {
    return events.filter(e => e.traceId === traceId)
  }

  findByFlowId(flowId) {
    return events.filter(e => e.flowId === flowId)
  }

  findBySessionId(sessionId) {
    return events.filter(e => e.sessionId === sessionId)
  }

  findByType(type) {
    return events.filter(e => e.type === type)
  }

  getRecent(count = 100) {
    return events.slice(-count)
  }

  getChain(traceId) {
    return this.findByTraceId(traceId).sort((a, b) => a.timestamp - b.timestamp)
  }

  getFlowChain(flowId) {
    return this.findByFlowId(flowId).sort((a, b) => a.timestamp - b.timestamp)
  }

  getAll() { return events }

  clear() { events.length = 0 }

  getSummary() {
    const byType = {}
    events.forEach(e => {
      byType[e.type] = (byType[e.type] || 0) + 1
    })
    return {
      total: events.length,
      byType,
      recentTypes: Object.entries(byType).sort((a, b) => b[1] - a[1]).slice(0, 10)
    }
  }

  static EVENT_TYPES = EVENT_TYPES
}

module.exports = { ExecutionTimeline }
