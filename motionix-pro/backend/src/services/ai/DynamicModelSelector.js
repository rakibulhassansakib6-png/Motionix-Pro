const { ModelCapabilityRegistry } = require('./ModelCapabilityRegistry')
const { CAPABILITY_DEFAULTS } = require('../ProviderCapabilityDetector')

class DynamicModelSelector {
  constructor(providerManager) {
    this.providerManager = providerManager
    this.capabilityRegistry = new ModelCapabilityRegistry()
    this.selectionHistory = new Map()
    this.providerLatencyCache = new Map()
    this.lastRefresh = 0
    this.refreshInterval = 30000
  }

  initialize() {
    this.capabilityRegistry.initialize()
  }

  async select(request) {
    const { taskType, prompt, preferredProvider, requiredCapabilities, constraints } = request
    await this._refreshIfNeeded()

    const estimateTokens = Math.ceil((prompt || '').length / 4)
    const taskModels = this.capabilityRegistry.getModelsByTaskType(taskType || 'quick-response')
    const candidates = []

    for (const modelName of taskModels) {
      const ok = await this._checkModelAvailable(modelName, preferredProvider, requiredCapabilities, constraints)
      if (!ok) continue
      const score = this._scoreModel(modelName, taskType, estimateTokens, constraints)
      candidates.push({ model: modelName, score })
    }

    if (candidates.length === 0) {
      const fallback = this._getFallbackModel(preferredProvider, requiredCapabilities)
      return { model: fallback.model, provider: fallback.provider, confidence: 0.3, fallback: true }
    }

    candidates.sort((a, b) => b.score - a.score)
    const selected = candidates[0]

    this._recordSelection(selected.model, taskType)
    return {
      model: selected.model,
      provider: this.capabilityRegistry.getProviderForModel(selected.model),
      confidence: Math.min(selected.score / 10, 1.0),
      alternatives: candidates.slice(1, 3).map(c => c.model),
      score: selected.score
    }
  }

  async _checkModelAvailable(modelName, preferredProvider, requiredCapabilities, constraints) {
    const spec = this.capabilityRegistry.getModel(modelName)
    if (!spec) return false

    if (preferredProvider && spec.provider !== preferredProvider) return false
    if (constraints) {
      if (constraints.provider && spec.provider !== constraints.provider) return false
      if (constraints.requireVision && !spec.vision) return false
      if (constraints.requireFunctions && !spec.functions) return false
      if (constraints.requireJson && !spec.jsonMode) return false
      if (constraints.minContextWindow && spec.contextWindow < constraints.minContextWindow) return false
    }

    if (requiredCapabilities) {
      for (const cap of requiredCapabilities) {
        if (cap === 'vision' && !spec.vision) return false
        if (cap === 'functions' && !spec.functions) return false
        if (cap === 'json' && !spec.jsonMode) return false
      }
    }

    const providerStatus = await this.providerManager.getAvailableProviders()
    const provider = providerStatus.find(p => p.name === spec.provider)
    if (!provider || !provider.connected) return false

    return true
  }

  _scoreModel(modelName, taskType, estimatedTokens, constraints) {
    const spec = this.capabilityRegistry.getModel(modelName)
    if (!spec) return 0

    let score = 5.0
    if (spec.contextWindow >= estimatedTokens * 3) score += 2.0
    else if (spec.contextWindow >= estimatedTokens * 2) score += 1.0
    else score -= 1.0

    const taskScores = {
      'creative-reasoning': { 'claude-3-5-sonnet': 3, 'gpt-4o': 2.5, 'gemini-2.5-pro': 2, 'gemini-3.1-pro': 2 },
      'style-analysis': { 'gpt-4o': 3, 'claude-3-5-sonnet': 2.5, 'gemini-2.5-pro': 2, 'gemini-3.1-pro': 2 },
      'prompt-generation': { 'gpt-4o-mini': 3, 'claude-3-haiku': 2.5, 'gemini-2.0-flash': 2, 'gemini-2.5-flash': 2.5 },
      'motion-analysis': { 'gpt-4o': 3, 'claude-3-5-sonnet': 2.5, 'deepseek-chat': 1.5 },
      'quick-response': { 'gpt-4o-mini': 3, 'claude-3-haiku': 2.5, 'gemini-2.0-flash': 2, 'gemini-2.5-flash': 2.5, 'mistral': 1 }
    }
    const taskBonus = taskScores[taskType]
    if (taskBonus && taskBonus[modelName]) score += taskBonus[modelName]

    const history = this.selectionHistory.get(modelName)
    if (history) {
      const successRate = history.success / Math.max(history.total, 1)
      if (successRate < 0.5) score -= 2.0
    }

    if (constraints && constraints.prioritizeSpeed) {
      if (modelName.includes('mini') || modelName.includes('haiku') || modelName.includes('flash')) score += 1.0
    }

    return score
  }

  _getFallbackModel(preferredProvider, requiredCapabilities) {
    const fallbackOrder = ['gpt-4o-mini', 'claude-3-haiku', 'gemini-2.0-flash', 'deepseek-chat', 'mistral']
    for (const model of fallbackOrder) {
      const spec = this.capabilityRegistry.getModel(model)
      if (!spec) continue
      if (preferredProvider && spec.provider !== preferredProvider) continue
      if (requiredCapabilities && requiredCapabilities.includes('vision') && !spec.vision) continue
      return { model, provider: spec.provider }
    }
    return { model: 'gpt-4o-mini', provider: 'openai' }
  }

  _recordSelection(modelName, taskType) {
    if (!this.selectionHistory.has(modelName)) {
      this.selectionHistory.set(modelName, { total: 0, success: 0, error: 0, tasks: new Map() })
    }
    const history = this.selectionHistory.get(modelName)
    history.total++
    const taskCount = history.tasks.get(taskType) || 0
    history.tasks.set(taskType, taskCount + 1)
  }

  recordSuccess(modelName) {
    const history = this.selectionHistory.get(modelName)
    if (history) history.success++
  }

  recordError(modelName) {
    const history = this.selectionHistory.get(modelName)
    if (history) history.error++
  }

  async getProviderLatency(providerName) {
    const cached = this.providerLatencyCache.get(providerName)
    if (cached && Date.now() - cached.timestamp < 60000) return cached.latency
    return 100
  }

  async _refreshIfNeeded() {
    if (Date.now() - this.lastRefresh < this.refreshInterval) return
    this.lastRefresh = Date.now()
    try {
      const providers = await this.providerManager.getAvailableProviders()
      for (const p of providers) {
        this.providerLatencyCache.set(p.name, { latency: p.latency || 100, timestamp: Date.now() })
      }
    } catch {
    }
  }

  getSelectionHistory() {
    const result = {}
    for (const [model, history] of this.selectionHistory) {
      result[model] = {
        total: history.total,
        success: history.success,
        error: history.error,
        successRate: history.total > 0 ? history.success / history.total : 0,
        tasks: Object.fromEntries(history.tasks)
      }
    }
    return result
  }

  destroy() {
    this.capabilityRegistry.destroy()
    this.selectionHistory.clear()
    this.providerLatencyCache.clear()
  }
}

module.exports = { DynamicModelSelector }
