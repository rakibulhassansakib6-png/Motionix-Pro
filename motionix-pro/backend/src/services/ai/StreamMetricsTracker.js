class StreamMetricsTracker {
  constructor() {
    this.streamLogs = []
    this.maxLogEntries = 1000
    this.tokenTotals = new Map()
    this.latencyTotals = new Map()
    this.interruptionLog = []
    this.degradedLog = []
    this.providerMetrics = new Map()
    this.resetInterval = null
  }

  recordStreamStart(streamId, provider, model, requestId) {
    const entry = {
      streamId,
      provider,
      model,
      requestId,
      type: 'start',
      timestamp: Date.now(),
      tokensReceived: 0,
      duration: 0,
      interrupted: false,
      degraded: false,
      fallback: false
    }
    this.streamLogs.push(entry)
    if (this.streamLogs.length > this.maxLogEntries) {
      this.streamLogs.shift()
    }
    return entry
  }

  recordToken(streamId, token) {
    const entry = this._findStreamEntry(streamId)
    if (entry) {
      entry.tokensReceived++
      entry.lastTokenAt = Date.now()
    }
    this._incrementProviderCounter(entry?.provider, 'tokens')
  }

  recordStreamComplete(streamId, metadata = {}) {
    const entry = this._findStreamEntry(streamId)
    if (!entry) return

    entry.type = 'complete'
    entry.duration = Date.now() - entry.timestamp
    entry.tokensReceived = metadata.tokenCount || entry.tokensReceived
    entry.endTime = Date.now()

    this._trackProviderLatency(entry.provider, entry.duration)
    this._trackProviderTokens(entry.provider, entry.tokensReceived)
  }

  recordStreamInterrupted(streamId, reason) {
    const entry = this._findStreamEntry(streamId)
    if (!entry) return

    entry.type = 'interrupted'
    entry.interrupted = true
    entry.interruptionReason = reason
    entry.duration = Date.now() - entry.timestamp
    entry.endTime = Date.now()

    this.interruptionLog.push({
      streamId,
      provider: entry.provider,
      reason,
      timestamp: Date.now(),
      tokensBeforeInterruption: entry.tokensReceived
    })

    if (this.interruptionLog.length > 500) {
      this.interruptionLog.shift()
    }
  }

  recordDegraded(streamId, reason) {
    const entry = this._findStreamEntry(streamId)
    if (entry) {
      entry.degraded = true
      entry.degradedReason = reason
    }

    this.degradedLog.push({
      streamId,
      provider: entry?.provider || 'unknown',
      reason,
      timestamp: Date.now()
    })

    if (this.degradedLog.length > 500) {
      this.degradedLog.shift()
    }
  }

  recordFallback(streamId, fromProvider, toProvider) {
    const entry = this._findStreamEntry(streamId)
    if (entry) {
      entry.fallback = true
      entry.fallbackFrom = fromProvider
      entry.fallbackTo = toProvider
    }
  }

  getStreamMetrics() {
    return {
      activeStreams: this.streamLogs.filter(e => e.type === 'start').length,
      totalStreams: this.streamLogs.length,
      completedStreams: this.streamLogs.filter(e => e.type === 'complete').length,
      interruptedStreams: this.streamLogs.filter(e => e.interrupted).length,
      degradedStreams: this.streamLogs.filter(e => e.degraded).length,
      fallbackStreams: this.streamLogs.filter(e => e.fallback).length,
      totalInterruptions: this.interruptionLog.length,
      totalDegradedEvents: this.degradedLog.length,
      providerMetrics: this._getProviderSummary(),
      recentInterruptions: this.interruptionLog.slice(-10),
      recentDegraded: this.degradedLog.slice(-10)
    }
  }

  _findStreamEntry(streamId) {
    for (let i = this.streamLogs.length - 1; i >= 0; i--) {
      if (this.streamLogs[i].streamId === streamId) return this.streamLogs[i]
    }
    return null
  }

  _incrementProviderCounter(provider, metric) {
    if (!provider) return
    if (!this.providerMetrics.has(provider)) {
      this.providerMetrics.set(provider, {
        totalTokens: 0,
        totalLatency: 0,
        streamCount: 0,
        interruptedCount: 0,
        degradedCount: 0,
        fallbackCount: 0
      })
    }
    const stats = this.providerMetrics.get(provider)
    if (metric === 'tokens') stats.totalTokens++
  }

  _trackProviderLatency(provider, latency) {
    if (!provider) return
    if (!this.providerMetrics.has(provider)) {
      this.providerMetrics.set(provider, {
        totalTokens: 0, totalLatency: 0, streamCount: 0,
        interruptedCount: 0, degradedCount: 0, fallbackCount: 0
      })
    }
    const stats = this.providerMetrics.get(provider)
    stats.totalLatency += latency
    stats.streamCount++
  }

  _trackProviderTokens(provider, tokens) {
    if (!provider) return
    const stats = this.providerMetrics.get(provider)
    if (stats) {
      stats.totalTokens += tokens
    }
  }

  _getProviderSummary() {
    const summary = {}
    for (const [provider, stats] of this.providerMetrics) {
      summary[provider] = {
        totalStreams: stats.streamCount,
        totalTokens: stats.totalTokens,
        averageLatency: stats.streamCount > 0 ? Math.round(stats.totalLatency / stats.streamCount) : 0,
        interruptedCount: stats.interruptedCount,
        degradedCount: stats.degradedCount,
        fallbackCount: stats.fallbackCount
      }
    }
    return summary
  }

  clear() {
    this.streamLogs = []
    this.tokenTotals.clear()
    this.latencyTotals.clear()
    this.interruptionLog = []
    this.degradedLog = []
    this.providerMetrics.clear()
  }
}

module.exports = { StreamMetricsTracker }
