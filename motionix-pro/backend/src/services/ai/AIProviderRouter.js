const EventEmitter = require('events')

class AIProviderRouter extends EventEmitter {
  constructor(providerManager) {
    super()
    this.providerManager = providerManager
    this.routingTable = new Map()
    this.fallbackCache = new Map()
    this.routeStats = new Map()
    this.defaultStrategy = 'capability-first'
  }

  async initialize() {
    const available = await this.providerManager.getAvailableProviders()
    for (const p of available) {
      this.routingTable.set(p.name, {
        name: p.name,
        connected: p.connected,
        priority: this._getDefaultPriority(p.name),
        capabilityScore: this._scoreCapabilities(p),
        cooldownUntil: 0,
        consecutiveErrors: 0
      })
      this.routeStats.set(p.name, { calls: 0, errors: 0, totalLatency: 0, avgLatency: 0 })
    }
    this._buildFallbackChain()
  }

  async route(request) {
    const { taskType, requiredCapabilities, preferredProvider, stream } = request
    const candidates = this._getCandidates(taskType, requiredCapabilities, preferredProvider)
    if (candidates.length === 0) throw new Error('No available provider for routing')

    const selected = candidates[0]
    const provider = this.routingTable.get(selected.name)
    if (!provider) throw new Error(`Routing target missing: ${selected.name}`)

    const startTime = Date.now()
    try {
      const result = await this.providerManager.generate(selected.name, request.model || selected.defaultModel, request.prompt, {
        maxTokens: request.maxTokens,
        temperature: request.temperature,
        stream: stream || false,
        sessionId: request.sessionId
      })
      this._recordSuccess(selected.name, Date.now() - startTime)
      return { provider: selected.name, ...result }
    } catch (error) {
      this._recordError(selected.name)
      if (request.allowFallback !== false) {
        return await this._fallbackRoute(request, [selected.name])
      }
      throw error
    }
  }

  async _fallbackRoute(request, excludeProviders) {
    const fallbacks = this.fallbackChain.filter(p => !excludeProviders.includes(p.name))
    for (const fb of fallbacks) {
      if (Date.now() < fb.cooldownUntil) continue
      try {
        const startTime = Date.now()
        const result = await this.providerManager.generate(fb.name, request.model || fb.defaultModel, request.prompt, {
          maxTokens: request.maxTokens,
          temperature: request.temperature,
          stream: request.stream || false,
          sessionId: request.sessionId
        })
        this._recordSuccess(fb.name, Date.now() - startTime)
        return { provider: fb.name, ...result, _fallback: true }
      } catch {
        this._recordError(fb.name)
        continue
      }
    }
    throw new Error('All providers exhausted in fallback chain')
  }

  _getCandidates(taskType, requiredCapabilities, preferredProvider) {
    const candidates = []
    for (const [name, entry] of this.routingTable) {
      if (Date.now() < entry.cooldownUntil) continue
      if (requiredCapabilities && !this._hasCapabilities(name, requiredCapabilities)) continue
      if (preferredProvider && name !== preferredProvider) continue
      candidates.push(entry)
    }
    candidates.sort((a, b) => {
      if (preferredProvider) {
        if (a.name === preferredProvider) return -1
        if (b.name === preferredProvider) return 1
      }
      return b.capabilityScore - a.capabilityScore
    })
    return candidates
  }

  _hasCapabilities(providerName, capabilities) {
    const caps = this._getCapabilities(providerName)
    if (!caps) return false
    for (const cap of capabilities) {
      if (cap === 'vision' && !caps.vision) return false
      if (cap === 'streaming' && !caps.streaming) return false
      if (cap === 'functions' && !caps.supportsFunctions) return false
      if (cap === 'json' && !caps.supportsJsonMode) return false
    }
    return true
  }

  _getCapabilities(providerName) {
    const { CAPABILITY_DEFAULTS } = require('../ProviderCapabilityDetector')
    return CAPABILITY_DEFAULTS[providerName] || null
  }

  _scoreCapabilities(provider) {
    const caps = this._getCapabilities(provider.name)
    if (!caps) return 0
    let score = 1.0
    if (caps.contextWindow >= 100000) score += 0.3
    else if (caps.contextWindow >= 32000) score += 0.2
    else score += 0.1
    if (caps.vision) score += 0.2
    if (caps.supportsFunctions) score += 0.15
    if (caps.supportsJsonMode) score += 0.1
    if (provider.isLocal) score += 0.05
    return Math.min(score, 2.0)
  }

  _getDefaultPriority(name) {
    const priorities = { openai: 1, anthropic: 2, google: 3, deepseek: 4, openrouter: 5, ollama: 6 }
    return priorities[name] || 99
  }

  _buildFallbackChain() {
    this.fallbackChain = [...this.routingTable.values()].sort((a, b) => a.priority - b.priority)
  }

  _recordSuccess(providerName, latency) {
    const stats = this.routeStats.get(providerName)
    if (stats) {
      stats.calls++
      stats.totalLatency += latency
      stats.avgLatency = stats.totalLatency / stats.calls
    }
    const entry = this.routingTable.get(providerName)
    if (entry) entry.consecutiveErrors = 0
  }

  _recordError(providerName) {
    const stats = this.routeStats.get(providerName)
    if (stats) stats.errors++
    const entry = this.routingTable.get(providerName)
    if (entry) {
      entry.consecutiveErrors++
      if (entry.consecutiveErrors >= 3) {
        entry.cooldownUntil = Date.now() + Math.min(entry.consecutiveErrors * 5000, 60000)
      }
    }
  }

  getRouteStats() {
    const result = {}
    for (const [name, stats] of this.routeStats) {
      result[name] = { ...stats }
    }
    return result
  }

  getRoutingTable() {
    const result = {}
    for (const [name, entry] of this.routingTable) {
      result[name] = {
        name: entry.name,
        connected: entry.connected,
        priority: entry.priority,
        capabilityScore: entry.capabilityScore,
        onCooldown: Date.now() < entry.cooldownUntil,
        consecutiveErrors: entry.consecutiveErrors
      }
    }
    return result
  }

  async updateProviderStatus(providerName) {
    const available = await this.providerManager.getAvailableProviders()
    const found = available.find(p => p.name === providerName)
    const entry = this.routingTable.get(providerName)
    if (entry && found) {
      entry.connected = found.connected
      entry.capabilityScore = this._scoreCapabilities(found)
    }
  }

  refreshRoutingTable() {
    this._buildFallbackChain()
    this.emit('routing:refreshed', { providers: this.routingTable.size })
  }

  destroy() {
    this.routingTable.clear()
    this.fallbackCache.clear()
    this.routeStats.clear()
    this.fallbackChain = []
    this.removeAllListeners()
  }
}

module.exports = { AIProviderRouter }
