class TaskAwareRouter {
  constructor(providerManager, capabilityRegistry) {
    this.providerManager = providerManager
    this.capabilityRegistry = capabilityRegistry
    this.taskingHistory = new Map()
    this.taskProfiles = this._buildTaskProfiles()
  }

  _buildTaskProfiles() {
    return {
      'cinematic-reasoning': {
        preferredProvider: 'anthropic',
        preferredModel: 'claude-3-5-sonnet',
        requiredCapabilities: ['reasoning', 'long-context'],
        fallbackChain: [['openai', 'gpt-4o'], ['google', 'gemini-2.5-pro']],
        temperature: 0.7,
        maxTokens: 4096,
        description: 'Deep cinematic narrative and pacing analysis — needs strong reasoning'
      },
      'reference-analysis': {
        preferredProvider: 'google',
        preferredModel: 'gemini-2.5-pro',
        requiredCapabilities: ['vision', 'analysis'],
        fallbackChain: [['openai', 'gpt-4o'], ['anthropic', 'claude-3-5-sonnet']],
        temperature: 0.3,
        maxTokens: 2048,
        description: 'Multimodal reference understanding — needs vision capabilities'
      },
      'preview-analysis': {
        preferredProvider: 'openai',
        preferredModel: 'gpt-4o-mini',
        requiredCapabilities: ['json', 'analysis'],
        fallbackChain: [['anthropic', 'claude-3-haiku'], ['google', 'gemini-2.0-flash']],
        temperature: 0.3,
        maxTokens: 2048,
        description: 'Preview quality analysis — fast structured output needed'
      },
      'structured-generation': {
        preferredProvider: 'openai',
        preferredModel: 'gpt-4o',
        requiredCapabilities: ['json', 'functions'],
        fallbackChain: [['google', 'gemini-2.5-pro'], ['deepseek', 'deepseek-chat']],
        temperature: 0.4,
        maxTokens: 4096,
        description: 'Structured JSON scene generation — needs reliable JSON mode'
      },
      'style-analysis': {
        preferredProvider: 'openai',
        preferredModel: 'gpt-4o',
        requiredCapabilities: ['analysis'],
        fallbackChain: [['anthropic', 'claude-3-5-sonnet'], ['google', 'gemini-2.5-pro']],
        temperature: 0.4,
        maxTokens: 2048,
        description: 'Style and aesthetic analysis — balanced reasoning'
      },
      'motion-planning': {
        preferredProvider: 'openai',
        preferredModel: 'gpt-4o',
        requiredCapabilities: ['json'],
        fallbackChain: [['anthropic', 'claude-3-5-sonnet'], ['google', 'gemini-2.5-pro']],
        temperature: 0.5,
        maxTokens: 3072,
        description: 'Motion planning with camera, transitions, pacing'
      },
      'quick-response': {
        preferredProvider: 'openai',
        preferredModel: 'gpt-4o-mini',
        requiredCapabilities: [],
        fallbackChain: [['anthropic', 'claude-3-haiku'], ['google', 'gemini-2.0-flash'], ['ollama', 'mistral']],
        temperature: 0.5,
        maxTokens: 1024,
        description: 'Fast lightweight generation — prioritizes speed'
      },
      'creative-direction': {
        preferredProvider: 'anthropic',
        preferredModel: 'claude-3-5-sonnet',
        requiredCapabilities: ['reasoning', 'long-context'],
        fallbackChain: [['openai', 'gpt-4o'], ['google', 'gemini-2.5-pro']],
        temperature: 0.7,
        maxTokens: 4096,
        description: 'Full creative direction generation — needs rich reasoning'
      },
      'local-fallback': {
        preferredProvider: 'ollama',
        preferredModel: 'mistral',
        requiredCapabilities: [],
        fallbackChain: [],
        temperature: 0.5,
        maxTokens: 2048,
        description: 'Local execution when no cloud providers available'
      }
    }
  }

  async route(taskType, options = {}) {
    const profile = this.taskProfiles[taskType]
    if (!profile) {
      return {
        provider: options.preferredProvider || 'openai',
        model: options.preferredModel || 'gpt-4o-mini',
        taskType,
        confidence: 0.5,
        _note: 'No specific task profile — using defaults'
      }
    }

    const preferredProvider = options.preferredProvider || profile.preferredProvider
    const preferredModel = options.preferredModel || profile.preferredModel

    const available = await this._getAvailable()
    const providerStatus = available.find(p => p.name === preferredProvider)

    if (providerStatus && providerStatus.connected) {
      this._recordTask(taskType, preferredProvider, true)
      return {
        provider: preferredProvider,
        model: preferredModel,
        taskType,
        temperature: profile.temperature,
        maxTokens: profile.maxTokens,
        confidence: 0.9,
        routingStrategy: 'preferred'
      }
    }

    for (const [fallbackProvider, fallbackModel] of profile.fallbackChain) {
      const fbStatus = available.find(p => p.name === fallbackProvider)
      if (fbStatus && fbStatus.connected) {
        this._recordTask(taskType, fallbackProvider, true)
        return {
          provider: fallbackProvider,
          model: fallbackModel,
          taskType,
          temperature: profile.temperature,
          maxTokens: profile.maxTokens,
          confidence: 0.7,
          routingStrategy: 'fallback',
          fallbackReason: `${preferredProvider} unavailable`
        }
      }
    }

    for (const p of available) {
      if (p.connected) {
        const defaultModel = p.models?.[0] || 'gpt-4o-mini'
        this._recordTask(taskType, p.name, false)
        return {
          provider: p.name,
          model: defaultModel,
          taskType,
          temperature: profile.temperature,
          maxTokens: profile.maxTokens,
          confidence: 0.4,
          routingStrategy: 'any-available',
          fallbackReason: `Preferred and fallback providers unavailable`
        }
      }
    }

    return {
      provider: 'local',
      model: 'none',
      taskType,
      temperature: profile.temperature,
      maxTokens: profile.maxTokens,
      confidence: 0.1,
      routingStrategy: 'none-available',
      _note: 'No providers available — will use local generation'
    }
  }

  async batchRoute(tasks) {
    const results = {}
    for (const [taskId, taskConfig] of Object.entries(tasks)) {
      results[taskId] = await this.route(taskConfig.type, taskConfig.options || {})
    }
    return results
  }

  _recordTask(taskType, provider, success) {
    if (!this.taskingHistory.has(taskType)) {
      this.taskingHistory.set(taskType, { total: 0, byProvider: {} })
    }
    const record = this.taskingHistory.get(taskType)
    record.total++
    if (!record.byProvider[provider]) record.byProvider[provider] = { attempts: 0, successes: 0 }
    record.byProvider[provider].attempts++
    if (success) record.byProvider[provider].successes++
  }

  async _getAvailable() {
    try {
      return await this.providerManager.getAvailableProviders()
    } catch {
      return []
    }
  }

  getTaskProfiles() {
    return Object.entries(this.taskProfiles).map(([id, profile]) => ({
      id,
      ...profile,
      history: this.taskingHistory.get(id) || { total: 0, byProvider: {} }
    }))
  }

  getTaskHistory(taskType) {
    return this.taskingHistory.get(taskType) || null
  }

  destroy() {
    this.taskingHistory.clear()
  }
}

module.exports = { TaskAwareRouter }
