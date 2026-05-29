class ContextCompressionEngine {
  constructor() {
    this.compressionSessions = new Map()
    this.defaultConfig = {
      maxTokens: 8192,
      compressionThreshold: 0.75,
      summaryRatio: 0.15,
      preserveRecentCount: 15,
      priorityTags: ['creative-direction', 'style-profile', 'motion-plan', 'user-constraint']
    }
    this.compressionStats = { totalCompressions: 0, totalTokensSaved: 0, avgRatio: 0 }
  }

  createSession(sessionId, config = {}) {
    const cfg = { ...this.defaultConfig, ...config }
    this.compressionSessions.set(sessionId, {
      id: sessionId,
      config: cfg,
      entries: [],
      compressedNotes: [],
      totalTokens: 0,
      compressedCount: 0,
      priorityCache: new Map(),
      createdAt: Date.now()
    })
    return sessionId
  }

  addEntry(sessionId, entry) {
    const session = this._getSession(sessionId)
    const tokens = this._estimateTokens(entry.content)
    const enriched = {
      ...entry,
      tokens,
      priority: entry.priority || this._inferPriority(entry),
      timestamp: Date.now(),
      compressed: false
    }
    session.entries.push(enriched)
    session.totalTokens += tokens
    this._checkAndCompress(session)
    return { index: session.entries.length - 1, tokens }
  }

  getCompressedContext(sessionId, maxTokens) {
    const session = this._getSession(sessionId)
    const limit = maxTokens || session.config.maxTokens
    const budget = limit - this._estimateTokens(this._buildCompressionNotes(session))
    const context = this._selectEntries(session, budget)
    const notes = this._buildCompressionNotes(session)
    return {
      compressedNotes: notes,
      entries: context,
      totalTokens: notes.tokens + context.reduce((s, e) => s + e.tokens, 0),
      compressionRatio: session.totalTokens > 0 ? (1 - context.reduce((s, e) => s + e.tokens, 0) / session.totalTokens) : 0,
      hasCompression: session.compressedCount > 0
    }
  }

  async smartCompress(sessionId, preserveTags) {
    const session = this._getSession(sessionId)
    const tags = preserveTags || session.config.priorityTags
    const highPriority = []
    const compressible = []
    for (const entry of session.entries) {
      if (entry.compressed) continue
      const tagMatch = entry.tags && entry.tags.some(t => tags.includes(t))
      const priorityMatch = entry.priority >= 0.7
      if (tagMatch || priorityMatch) {
        highPriority.push(entry)
      } else {
        compressible.push(entry)
      }
    }
    const before = session.totalTokens
    for (const entry of compressible) {
      const note = this._summarizeEntry(entry)
      session.compressedNotes.push(note)
      session.totalTokens -= entry.tokens
      entry.compressed = true
      session.compressedCount++
    }
    const saved = before - session.totalTokens
    this._updateStats(1, saved, saved / Math.max(before, 1))
    return { compressedCount: compressible.length, tokensSaved: saved, remainingTokens: session.totalTokens }
  }

  getSessionStats(sessionId) {
    const session = this.compressionSessions.get(sessionId)
    if (!session) return null
    const activeEntries = session.entries.filter(e => !e.compressed)
    return {
      totalEntries: session.entries.length,
      compressedEntries: session.compressedCount,
      activeEntries: activeEntries.length,
      totalTokens: session.totalTokens,
      compressedNotes: session.compressedNotes.length,
      compressionRatio: session.totalTokens > 0 && session.entries.length > 0
        ? session.compressedCount / session.entries.length : 0,
      createdAt: session.createdAt
    }
  }

  getGlobalStats() {
    return { ...this.compressionStats }
  }

  clearSession(sessionId) {
    this.compressionSessions.delete(sessionId)
  }

  _getSession(sessionId) {
    const session = this.compressionSessions.get(sessionId)
    if (!session) throw new Error(`Compression session not found: ${sessionId}`)
    return session
  }

  _checkAndCompress(session) {
    const threshold = session.config.compressionThreshold * session.config.maxTokens
    if (session.totalTokens > threshold) {
      const compressible = session.entries.filter(e => !e.compressed && e.priority < 0.7)
      if (compressible.length > 0) {
        const toCompress = compressible.slice(0, Math.ceil(compressible.length * 0.3))
        for (const entry of toCompress) {
          session.compressedNotes.push(this._summarizeEntry(entry))
          session.totalTokens -= entry.tokens
          entry.compressed = true
          session.compressedCount++
        }
      }
    }
  }

  _selectEntries(session, budget) {
    const prioritized = [...session.entries]
      .filter(e => !e.compressed)
      .sort((a, b) => b.priority - a.priority)
    const selected = []
    let used = 0
    for (const entry of prioritized) {
      if (used + entry.tokens > budget) break
      selected.push(entry)
      used += entry.tokens
    }
    selected.sort((a, b) => a.timestamp - b.timestamp)
    return selected
  }

  _buildCompressionNotes(session) {
    if (session.compressedNotes.length === 0) return { content: '', tokens: 0 }
    const content = session.compressedNotes.slice(-20).join('\n')
    return { content, tokens: this._estimateTokens(content) }
  }

  _summarizeEntry(entry) {
    const content = entry.content || ''
    const role = entry.role || 'unknown'
    const summary = content.length > 100 ? content.slice(0, 100) + '...' : content
    return `[${role}] ${summary}`
  }

  _inferPriority(entry) {
    const content = (entry.content || '').toLowerCase()
    if (!content) return 0.3
    if (this.defaultConfig.priorityTags.some(tag => content.includes(tag))) return 0.9
    if (content.includes('constraint') || content.includes('requirement') || content.includes('must')) return 0.8
    if (content.includes('style') || content.includes('color') || content.includes('motion')) return 0.7
    if (entry.role === 'system') return 0.6
    if (entry.role === 'assistant') return 0.4
    return 0.5
  }

  _estimateTokens(text) {
    if (!text) return 0
    return Math.ceil(text.length / 4)
  }

  _updateStats(compressions, tokensSaved, ratio) {
    this.compressionStats.totalCompressions += compressions
    this.compressionStats.totalTokensSaved += tokensSaved
    this.compressionStats.avgRatio = (this.compressionStats.avgRatio * (this.compressionStats.totalCompressions - 1) + ratio) / this.compressionStats.totalCompressions
  }

  destroy() {
    this.compressionSessions.clear()
    this.compressionStats = { totalCompressions: 0, totalTokensSaved: 0, avgRatio: 0 }
  }
}

module.exports = { ContextCompressionEngine }
