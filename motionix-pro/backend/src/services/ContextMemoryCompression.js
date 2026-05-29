class ContextMemoryCompression {
  constructor() {
    this.sessions = new Map()
    this.defaultConfig = {
      maxTokens: 8192,
      compressionThreshold: 0.7,
      windowSize: 20,
      summaryTokens: 512,
      model: 'gpt-4o'
    }
    this.modelTokenLimits = {
      'gpt-4o': 128000,
      'gpt-4': 8192,
      'gpt-3.5-turbo': 16384,
      'claude-3-opus': 200000,
      'claude-3-sonnet': 180000,
      'gemini-pro': 30720,
      'deepseek-coder': 32768
    }
  }

  async initialize() {}

  createSession(sessionId, config = {}) {
    this.sessions.set(sessionId, {
      id: sessionId,
      config: { ...this.defaultConfig, ...config },
      entries: [],
      summary: '',
      totalTokens: 0,
      compressedCount: 0,
      createdAt: Date.now(),
      updatedAt: Date.now()
    })
    return sessionId
  }

  async addEntry(sessionId, role, content, metadata = {}) {
    const session = this._getSession(sessionId)
    const tokens = this._estimateTokens(content)
    const entry = { role, content, tokens, metadata, timestamp: Date.now() }

    session.entries.push(entry)
    session.totalTokens += tokens
    session.updatedAt = Date.now()

    if (this._needsCompression(session)) {
      await this._compressSession(session)
    }

    return { entryId: session.entries.length - 1, tokens, totalTokens: session.totalTokens }
  }

  getContext(sessionId, maxTokens) {
    const session = this._getSession(sessionId)
    const limit = maxTokens || session.config.maxTokens
    const context = this._buildWindowedContext(session, limit)
    return context
  }

  async summarizeSession(sessionId) {
    const session = this._getSession(sessionId)
    return this._generateSummary(session)
  }

  getSessionInfo(sessionId) {
    const session = this.sessions.get(sessionId)
    if (!session) return null
    return {
      id: session.id,
      entries: session.entries.length,
      totalTokens: session.totalTokens,
      compressedCount: session.compressedCount,
      summary: session.summary ? session.summary.slice(0, 100) : '',
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
      needsCompression: this._needsCompression(session)
    }
  }

  clearSession(sessionId) {
    this.sessions.delete(sessionId)
  }

  _getSession(sessionId) {
    const session = this.sessions.get(sessionId)
    if (!session) throw new Error(`Session not found: ${sessionId}`)
    return session
  }

  _estimateTokens(text) {
    if (!text) return 0
    return Math.ceil(text.length / 4)
  }

  _needsCompression(session) {
    return session.totalTokens > session.config.maxTokens * session.config.compressionThreshold
  }

  async _compressSession(session) {
    const oldEntries = session.entries.slice(0, -session.config.windowSize)
    if (oldEntries.length === 0) return

    const summary = await this._generateSummary(session)
    session.summary = summary

    for (const entry of oldEntries) {
      session.totalTokens -= entry.tokens
    }

    const summaryTokens = this._estimateTokens(summary)
    session.totalTokens += summaryTokens
    session.entries = session.entries.slice(-session.config.windowSize)
    session.compressedCount += oldEntries.length
  }

  async _generateSummary(session) {
    const lines = session.entries.slice(-session.config.windowSize).map(e =>
      `[${e.role}]: ${e.content.slice(0, 200)}`
    )
    return lines.join('\n').slice(0, session.config.summaryTokens * 4)
  }

  _buildWindowedContext(session, maxTokens) {
    const context = []
    let tokenCount = 0

    if (session.summary) {
      const summaryTokens = this._estimateTokens(session.summary)
      context.push({ role: 'system', content: `[Previous context summary]: ${session.summary}`, tokens: summaryTokens })
      tokenCount += summaryTokens
    }

    const recentEntries = [...session.entries].reverse()
    for (const entry of recentEntries) {
      if (tokenCount + entry.tokens > maxTokens) break
      context.unshift(entry)
      tokenCount += entry.tokens
    }

    return { messages: context.map(e => ({ role: e.role, content: e.content })), totalTokens: tokenCount }
  }

  destroy() {
    this.sessions.clear()
  }
}

module.exports = { ContextMemoryCompression }