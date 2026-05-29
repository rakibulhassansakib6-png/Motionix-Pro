export class CreativeDecisionTracker {
  constructor(plugin) {
    this.plugin = plugin
    this._sessions = new Map()
    this._maxSessions = 20
  }

  async initialize() { return this }

  startSession(sessionId, params) {
    if (this._sessions.size >= this._maxSessions) {
      const oldest = this._sessions.keys().next().value
      this._sessions.delete(oldest)
    }
    this._sessions.set(sessionId, {
      id: sessionId,
      startTime: Date.now(),
      params: { prompt: params.prompt || '', constraintCount: params.constraints ? Object.keys(params.constraints).length : 0 },
      decisions: [],
      outcome: null
    })
  }

  logDecision(sessionId, type, details) {
    const session = this._sessions.get(sessionId)
    if (!session) return
    session.decisions.push({
      type,
      details,
      timestamp: Date.now(),
      elapsed: Date.now() - session.startTime
    })
  }

  endSession(sessionId, outcome) {
    const session = this._sessions.get(sessionId)
    if (!session) return
    session.outcome = outcome
    session.endTime = Date.now()
    session.totalDuration = session.endTime - session.startTime
  }

  getSession(sessionId) {
    return this._sessions.get(sessionId) || null
  }

  getDecisionPath(sessionId) {
    const session = this._sessions.get(sessionId)
    if (!session) return []
    return session.decisions.map(d => ({ type: d.type, reason: d.details ? Object.keys(d.details).slice(0, 3).map(k => `${k}:${d.details[k]}`).join(', ') : '', at: d.elapsed }))
  }

  getRecentSessions(count = 5) {
    return [...this._sessions.values()].sort((a, b) => (b.startTime || 0) - (a.startTime || 0)).slice(0, count)
  }

  getStats() {
    const sessions = [...this._sessions.values()]
    const completed = sessions.filter(s => s.outcome)
    return {
      totalSessions: sessions.length,
      completedSessions: completed.length,
      outcomes: completed.reduce((acc, s) => { acc[s.outcome] = (acc[s.outcome] || 0) + 1; return acc }, {}),
      avgDecisionsPerSession: sessions.length > 0 ? Math.round(sessions.reduce((s, sess) => s + sess.decisions.length, 0) / sessions.length) : 0
    }
  }

  clear() { this._sessions.clear() }

  destroy() { this._sessions.clear() }
}