const { CAPABILITY_DEFAULTS } = require('../ProviderCapabilityDetector')

const MODEL_SPECIFICS = {
  'gpt-4o': { contextWindow: 128000, maxOutput: 16384, vision: true, functions: true, jsonMode: true, costPer1kInput: 0.0025, costPer1kOutput: 0.01, provider: 'openai' },
  'gpt-4o-mini': { contextWindow: 128000, maxOutput: 16384, vision: true, functions: true, jsonMode: true, costPer1kInput: 0.00015, costPer1kOutput: 0.0006, provider: 'openai' },
  'gpt-4-turbo': { contextWindow: 128000, maxOutput: 4096, vision: true, functions: true, jsonMode: true, costPer1kInput: 0.01, costPer1kOutput: 0.03, provider: 'openai' },
  'gpt-3.5-turbo': { contextWindow: 16384, maxOutput: 4096, vision: false, functions: true, jsonMode: true, costPer1kInput: 0.0005, costPer1kOutput: 0.0015, provider: 'openai' },
  'claude-3-5-sonnet': { contextWindow: 200000, maxOutput: 8192, vision: true, functions: true, jsonMode: false, costPer1kInput: 0.003, costPer1kOutput: 0.015, provider: 'anthropic' },
  'claude-3-opus': { contextWindow: 200000, maxOutput: 4096, vision: true, functions: true, jsonMode: false, costPer1kInput: 0.015, costPer1kOutput: 0.075, provider: 'anthropic' },
  'claude-3-haiku': { contextWindow: 200000, maxOutput: 4096, vision: true, functions: true, jsonMode: false, costPer1kInput: 0.00025, costPer1kOutput: 0.00125, provider: 'anthropic' },
  'gemini-3.1-pro': { contextWindow: 1000000, maxOutput: 8192, vision: true, functions: true, jsonMode: true, costPer1kInput: 0.0025, costPer1kOutput: 0.01, provider: 'google' },
  'gemini-2.5-pro': { contextWindow: 1000000, maxOutput: 8192, vision: true, functions: true, jsonMode: true, costPer1kInput: 0.00125, costPer1kOutput: 0.005, provider: 'google' },
  'gemini-2.5-flash': { contextWindow: 1000000, maxOutput: 8192, vision: true, functions: true, jsonMode: true, costPer1kInput: 0.00015, costPer1kOutput: 0.0006, provider: 'google' },
  'gemini-2.0-flash': { contextWindow: 1000000, maxOutput: 8192, vision: true, functions: true, jsonMode: true, costPer1kInput: 0.0001, costPer1kOutput: 0.0004, provider: 'google' },
  'deepseek-chat': { contextWindow: 65536, maxOutput: 8192, vision: false, functions: true, jsonMode: true, costPer1kInput: 0.00014, costPer1kOutput: 0.00028, provider: 'deepseek' },
  'deepseek-reasoner': { contextWindow: 65536, maxOutput: 8192, vision: false, functions: false, jsonMode: false, costPer1kInput: 0.00055, costPer1kOutput: 0.00219, provider: 'deepseek' },
  'openai/gpt-4o': { contextWindow: 128000, maxOutput: 16384, vision: true, functions: true, jsonMode: true, costPer1kInput: 0.003, costPer1kOutput: 0.012, provider: 'openrouter' },
  'anthropic/claude-3.5-sonnet': { contextWindow: 200000, maxOutput: 8192, vision: true, functions: true, jsonMode: false, costPer1kInput: 0.0035, costPer1kOutput: 0.016, provider: 'openrouter' },
  'llama3': { contextWindow: 8192, maxOutput: 4096, vision: false, functions: false, jsonMode: false, costPer1kInput: 0, costPer1kOutput: 0, provider: 'ollama' },
  'mistral': { contextWindow: 8192, maxOutput: 4096, vision: false, functions: false, jsonMode: true, costPer1kInput: 0, costPer1kOutput: 0, provider: 'ollama' },
  'gemma': { contextWindow: 8192, maxOutput: 4096, vision: false, functions: false, jsonMode: false, costPer1kInput: 0, costPer1kOutput: 0, provider: 'ollama' }
}

const TASK_TYPE_MODEL_MAP = {
  'creative-reasoning': ['claude-3-5-sonnet', 'gpt-4o', 'gemini-3.1-pro', 'gemini-2.5-pro', 'claude-3-opus'],
  'style-analysis': ['gpt-4o', 'claude-3-5-sonnet', 'gemini-3.1-pro', 'gemini-2.5-pro', 'gpt-4o-mini'],
  'prompt-generation': ['gpt-4o-mini', 'claude-3-haiku', 'gemini-2.5-flash', 'gemini-2.0-flash', 'deepseek-chat'],
  'concept-expansion': ['gpt-4o', 'claude-3-5-sonnet', 'gemini-3.1-pro', 'gemini-2.5-pro', 'deepseek-reasoner'],
  'motion-analysis': ['gpt-4o', 'claude-3-5-sonnet', 'gemini-3.1-pro', 'gemini-2.5-pro', 'deepseek-chat'],
  'brief-generation': ['claude-3-5-sonnet', 'gpt-4o', 'gemini-3.1-pro', 'gemini-2.5-pro', 'claude-3-opus'],
  'reference-fusion': ['gpt-4o', 'claude-3-5-sonnet', 'gemini-3.1-pro', 'gemini-2.5-pro', 'deepseek-chat'],
  'creative-direction': ['claude-3-5-sonnet', 'gpt-4o', 'gemini-3.1-pro', 'gemini-2.5-pro', 'claude-3-haiku'],
  'context-compression': ['gpt-4o-mini', 'claude-3-haiku', 'gemini-2.5-flash', 'gemini-2.0-flash', 'deepseek-chat'],
  'quick-response': ['gpt-4o-mini', 'claude-3-haiku', 'gemini-2.5-flash', 'gemini-2.0-flash', 'mistral']
}

class ModelCapabilityRegistry {
  constructor() {
    this.models = new Map()
    this.providerModels = new Map()
    this.taskTypeModels = new Map()
  }

  initialize() {
    for (const [name, spec] of Object.entries(MODEL_SPECIFICS)) {
      this.models.set(name, { ...spec })
      const provider = spec.provider
      if (!this.providerModels.has(provider)) this.providerModels.set(provider, [])
      this.providerModels.get(provider).push(name)
    }
    for (const [task, models] of Object.entries(TASK_TYPE_MODEL_MAP)) {
      this.taskTypeModels.set(task, [...models])
    }
  }

  getModel(modelName) {
    return this.models.get(modelName) || null
  }

  getModelsByProvider(providerName) {
    return this.providerModels.get(providerName) || []
  }

  getModelsByTaskType(taskType) {
    return this.taskTypeModels.get(taskType) || []
  }

  getBestModelForTask(taskType, constraints = {}) {
    const candidates = this.taskTypeModels.get(taskType)
    if (!candidates || candidates.length === 0) return null
    for (const modelName of candidates) {
      const spec = this.models.get(modelName)
      if (!spec) continue
      if (constraints.provider && spec.provider !== constraints.provider) continue
      if (constraints.requireVision && !spec.vision) continue
      if (constraints.requireFunctions && !spec.functions) continue
      if (constraints.requireJson && !spec.jsonMode) continue
      if (constraints.minContextWindow && spec.contextWindow < constraints.minContextWindow) continue
      if (constraints.maxCost && spec.costPer1kInput > constraints.maxCost) continue
      return modelName
    }
    return candidates[0] || null
  }

  getProviderForModel(modelName) {
    const spec = this.models.get(modelName)
    return spec ? spec.provider : null
  }

  supportsCapability(modelName, capability) {
    const spec = this.models.get(modelName)
    if (!spec) return false
    switch (capability) {
      case 'vision': return spec.vision
      case 'functions': return spec.functions
      case 'json': return spec.jsonMode
      case 'streaming': return true
      default: return false
    }
  }

  estimateCost(modelName, inputTokens, outputTokens) {
    const spec = this.models.get(modelName)
    if (!spec) return 0
    return (inputTokens / 1000) * spec.costPer1kInput + (outputTokens / 1000) * spec.costPer1kOutput
  }

  getAllModels() {
    const result = {}
    for (const [name, spec] of this.models) {
      result[name] = { ...spec }
    }
    return result
  }

  getTaskTypeRecommendations() {
    const result = {}
    for (const [task, models] of this.taskTypeModels) {
      result[task] = [...models]
    }
    return result
  }

  registerModel(modelName, spec) {
    this.models.set(modelName, { ...spec })
    const provider = spec.provider
    if (!this.providerModels.has(provider)) this.providerModels.set(provider, [])
    if (!this.providerModels.get(provider).includes(modelName)) {
      this.providerModels.get(provider).push(modelName)
    }
  }

  destroy() {
    this.models.clear()
    this.providerModels.clear()
    this.taskTypeModels.clear()
  }
}

module.exports = { ModelCapabilityRegistry, MODEL_SPECIFICS, TASK_TYPE_MODEL_MAP }
