const EventEmitter = require('events')

class AIConversationMemory extends EventEmitter {
  constructor() {
    super()
    this.conversations = new Map()
    this.defaultConfig = {
      maxHistoryTokens: 8000,
      maxEntries: 100,
      summaryThreshold: 0.7,
      autoSummarize: true,
      compressionEnabled: true,
      ttl: 3600000
    }
    this.memoryStats = { totalConversations: 0, totalEntries: 0, totalSummaries: 0 }
  }

  createConversation(conversationId, config = {}) {
    const cfg = { ...this.defaultConfig, ...config }
    this.conversations.set(conversationId, {
      id: conversationId,
      config: cfg,
      entries: [],
      summary: null,
      summaries: [],
      totalTokens: 0,
      context: new Map(),
      metadata: {
        createdAt: Date.now(),
        lastAccessed: Date.now(),
        accessCount: 0,
        turnCount: 0
      }
    })
    this.memoryStats.totalConversations++
    this.emit('memory:created', { conversationId })
    return conversationId
  }

  addMessage(conversationId, role, content, metadata = {}) {
    const conversation = this._getConversation(conversationId)
    const tokens = this._estimateTokens(content)
    const entry = {
      role,
      content,
      tokens,
      timestamp: Date.now(),
      metadata,
      id: conversation.entries.length + 1
    }
    conversation.entries.push(entry)
    conversation.totalTokens += tokens
    conversation.metadata.lastAccessed = Date.now()
    conversation.metadata.turnCount++
    this.memoryStats.totalEntries++

    if (conversation.config.autoSummarize && this._shouldSummarize(conversation)) {
      this._summarize(conversation)
    }
    if (conversation.config.compressionEnabled && this._shouldCompress(conversation)) {
      this._compress(conversation)
    }
    return { entryId: entry.id, tokens, totalTokens: conversation.totalTokens, turnCount: conversation.metadata.turnCount }
  }

  getContext(conversationId, options = {}) {
    const conversation = this._getConversation(conversationId)
    const maxTokens = options.maxTokens || conversation.config.maxHistoryTokens
    conversation.metadata.accessCount++
    conversation.metadata.lastAccessed = Date.now()
    const context = this._buildContext(conversation, maxTokens)
    return {
      messages: context.messages,
      totalTokens: context.totalTokens,
      entryCount: conversation.entries.length,
      summaryCount: conversation.summaries.length,
      hasSummary: !!conversation.summary,
      turnCount: conversation.metadata.turnCount,
      compressionRatio: conversation.totalTokens > 0
        ? 1 - (context.totalTokens / conversation.totalTokens) : 0
    }
  }

  getRecentMessages(conversationId, count = 10) {
    const conversation = this._getConversation(conversationId)
    return conversation.entries.slice(-count).map(e => ({ role: e.role, content: e.content, timestamp: e.timestamp }))
  }

  searchMemory(conversationId, query) {
    const conversation = this._getConversation(conversationId)
    const lower = query.toLowerCase()
    return conversation.entries
      .filter(e => e.content.toLowerCase().includes(lower))
      .map(e => ({ role: e.role, content: e.content.slice(0, 200), timestamp: e.timestamp, id: e.id }))
  }

  updateContext(conversationId, key, value) {
    const conversation = this._getConversation(conversationId)
    conversation.context.set(key, value)
  }

  getContextValue(conversationId, key) {
    const conversation = this._getConversation(conversationId)
    return conversation.context.get(key)
  }

  async summarize(conversationId) {
    const conversation = this._getConversation(conversationId)
    return this._summarize(conversation)
  }

  getSummary(conversationId) {
    const conversation = this._getConversation(conversationId)
    return conversation.summary || null
  }

  getConversationInfo(conversationId) {
    const conversation = this.conversations.get(conversationId)
    if (!conversation) return null
    return {
      id: conversation.id,
      entries: conversation.entries.length,
      totalTokens: conversation.totalTokens,
      summarizedEntries: conversation.summaries.length,
      turnCount: conversation.metadata.turnCount,
      accessCount: conversation.metadata.accessCount,
      createdAt: conversation.metadata.createdAt,
      lastAccessed: conversation.metadata.lastAccessed,
      hasSummary: !!conversation.summary
    }
  }

  getActiveConversations() {
    const result = []
    for (const [id, conv] of this.conversations) {
      result.push({
        id,
        entries: conv.entries.length,
        totalTokens: conv.totalTokens,
        turnCount: conv.metadata.turnCount
      })
    }
    return result
  }

  deleteConversation(conversationId) {
    this.conversations.delete(conversationId)
    this.emit('memory:deleted', { conversationId })
  }

  trimExpired() {
    const now = Date.now()
    let trimmed = 0
    for (const [id, conv] of this.conversations) {
      if (now - conv.metadata.lastAccessed > conv.config.ttl) {
        this.conversations.delete(id)
        trimmed++
      }
    }
    if (trimmed > 0) this.emit('memory:trimmed', { count: trimmed })
    return trimmed
  }

  getMemoryStats() {
    return { ...this.memoryStats, activeConversations: this.conversations.size }
  }

  _getConversation(conversationId) {
    const conversation = this.conversations.get(conversationId)
    if (!conversation) throw new Error('Conversation not found: ' + conversationId)
    return conversation
  }

  _shouldSummarize(conversation) {
    const threshold = conversation.config.summaryThreshold * conversation.config.maxHistoryTokens
    return conversation.totalTokens > threshold && conversation.entries.length > 10
  }

  _shouldCompress(conversation) {
    return conversation.entries.length > conversation.config.maxEntries
  }

  _summarize(conversation) {
    const entriesToSummarize = conversation.entries.slice(0, -10)
    if (entriesToSummarize.length === 0) return null
    const summaryLines = entriesToSummarize.slice(-5).map(e =>
      '[' + e.role + ']: ' + e.content.slice(0, 150)
    )
    const summary = 'Previous context: ' + summaryLines.join(' | ')
    conversation.summary = summary
    conversation.summaries.push({ content: summary, timestamp: Date.now(), entryCount: entriesToSummarize.length })
    this.memoryStats.totalSummaries++
    return summary
  }

  _compress(conversation) {
    const overflow = conversation.entries.length - conversation.config.maxEntries
    if (overflow <= 0) return
    const toRemove = conversation.entries.splice(0, overflow)
    for (const entry of toRemove) {
      conversation.totalTokens -= entry.tokens
    }
    this.emit('memory:compressed', {
      conversationId: conversation.id,
      removedCount: toRemove.length,
      tokensFreed: toRemove.reduce((s, e) => s + e.tokens, 0)
    })
  }

  _buildContext(conversation, maxTokens) {
    const messages = []
    let tokenCount = 0

    if (conversation.summary) {
      const summaryTokens = this._estimateTokens(conversation.summary)
      messages.push({ role: 'system', content: 'Context summary: ' + conversation.summary })
      tokenCount += summaryTokens
    }
    const recentEntries = [...conversation.entries]
    for (let i = recentEntries.length - 1; i >= 0; i--) {
      const entry = recentEntries[i]
      if (tokenCount + entry.tokens > maxTokens) break
      messages.push({ role: entry.role, content: entry.content })
      tokenCount += entry.tokens
    }
    return { messages, totalTokens: tokenCount }
  }

  _estimateTokens(text) {
    if (!text) return 0
    return Math.ceil(text.length / 4)
  }

  destroy() {
    this.conversations.clear()
    this.memoryStats = { totalConversations: 0, totalEntries: 0, totalSummaries: 0 }
    this.removeAllListeners()
  }
}

module.exports = { AIConversationMemory }
