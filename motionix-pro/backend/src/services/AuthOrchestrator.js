const config = require('../config')
const { AuthManager } = require('./AuthManager')

const PROVIDER_CONFIG = {
  openai: {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    authMethods: ['api_key'],
    defaultModel: 'gpt-4o',
    models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-3.5-turbo']
  },
  anthropic: {
    label: 'Anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    authMethods: ['api_key'],
    defaultModel: 'claude-3-5-sonnet',
    models: ['claude-3-5-sonnet', 'claude-3-opus', 'claude-3-haiku']
  },
  google: {
    label: 'Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1',
    authMethods: ['api_key', 'cli_runtime'],
    defaultModel: 'gemini-2.5-flash',
    models: ['gemini-3.1-pro', 'gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.0-flash']
  },
  deepseek: {
    label: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    authMethods: ['api_key'],
    defaultModel: 'deepseek-chat',
    models: ['deepseek-chat', 'deepseek-reasoner']
  },
  openrouter: {
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    authMethods: ['api_key'],
    defaultModel: 'openai/gpt-4o',
    models: ['openai/gpt-4o', 'anthropic/claude-3.5-sonnet']
  },
  ollama: {
    label: 'Ollama',
    baseUrl: 'http://localhost:11434',
    authMethods: ['local'],
    defaultModel: 'llama3',
    models: ['llama3', 'mistral', 'gemma']
  }
}

class AuthOrchestrator {
  constructor(authManager) {
    this.authManager = authManager || new AuthManager()
    this.providerStates = new Map()
    this._initialized = false
  }

  async initialize() {
    if (this._initialized) return
    await this.authManager.initialize()
    for (const providerId of Object.keys(PROVIDER_CONFIG)) {
      this.providerStates.set(providerId, {
        status: 'disconnected',
        authMethod: null,
        lastConnected: null
      })
    }
    this._initialized = true
  }

  async authenticate(provider, method, credentials) {
    const providerConfig = PROVIDER_CONFIG[provider]
    if (!providerConfig) throw new Error(`Unknown provider: ${provider}`)
    if (!providerConfig.authMethods.includes(method)) {
      throw new Error(`Auth method ${method} not supported for ${provider}`)
    }
    const state = this.providerStates.get(provider)
    try {
      if (method === 'api_key') {
        await this.authManager.loginWithApiKey(provider, credentials.apiKey, credentials.baseUrl)
      }
      state.status = 'connected'
      state.authMethod = method
      state.lastConnected = Date.now()
      return { provider, method, status: 'connected' }
    } catch (error) {
      state.status = 'error'
      state.lastError = error.message
      throw error
    }
  }

  getConnectedProviders() {
    const connected = []
    for (const [provider, state] of this.providerStates) {
      if (state.status === 'connected') {
        connected.push({ provider, authMethod: state.authMethod, lastConnected: state.lastConnected })
      }
    }
    return connected
  }

  listProviders() {
    return Object.entries(PROVIDER_CONFIG).map(([id, cfg]) => {
      const state = this.providerStates.get(id)
      return {
        id, label: cfg.label, authMethods: cfg.authMethods,
        models: cfg.models, defaultModel: cfg.defaultModel,
        status: state ? state.status : 'unknown'
      }
    })
  }

  getProviderConfig(provider) {
    return PROVIDER_CONFIG[provider] || null
  }

  setProviderManager(providerManager) {
    this.providerManager = providerManager
  }

  getPersistenceDiagnostics() {
    const providerStates = []
    for (const [provider, state] of this.providerStates) {
      providerStates.push({ provider, ...state })
    }
    return { providerStates, providerCount: this.providerStates.size, connectedCount: this.getConnectedProviders().length }
  }

  destroy() {
    this.authManager.destroy()
    this.providerStates.clear()
    this._initialized = false
  }
}

module.exports = { AuthOrchestrator, PROVIDER_CONFIG }
