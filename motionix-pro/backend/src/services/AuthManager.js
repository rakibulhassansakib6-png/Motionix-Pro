const config = require('../config')

class AuthManager {
  constructor() {
    this.apiKeys = new Map()
  }

  async initialize() {
    return true
  }

  async loginWithApiKey(provider, apiKey, baseUrl = null) {
    if (!apiKey || !provider) {
      throw new Error('Provider and API key are required')
    }
    const validation = await this._validateApiKey(provider, apiKey)
    if (!validation.valid) {
      throw new Error(`API key validation failed for ${provider}: ${validation.reason}`)
    }
    this.apiKeys.set(provider, {
      provider,
      apiKey,
      baseUrl: baseUrl || config.providers[provider]?.baseUrl,
      createdAt: Date.now()
    })
    return { success: true, provider, validated: true }
  }

  getConnectedProviders() {
    const providers = []
    for (const [provider] of this.apiKeys) {
      providers.push({ provider, type: 'api-key' })
    }
    return providers
  }

  removeApiKey(provider) {
    this.apiKeys.delete(provider)
    return { success: true }
  }

  async _validateApiKey(provider, apiKey) {
    const providerCfg = config.providers[provider]
    if (provider === 'ollama') {
      try {
        const res = await fetch(`${providerCfg.baseUrl}/api/tags`, { signal: AbortSignal.timeout(5000) })
        if (res.ok) return { valid: true, provider }
        return { valid: false, reason: `Ollama unreachable: ${res.status}` }
      } catch (e) {
        return { valid: false, reason: `Ollama connection failed: ${e.message}` }
      }
    }
    if (!apiKey || apiKey.length < 8) {
      return { valid: false, reason: 'API key too short or empty' }
    }
    try {
      let url, headers
      if (provider === 'openai') {
        url = `${providerCfg.baseUrl}/models`
        headers = { 'Authorization': `Bearer ${apiKey}` }
      } else if (provider === 'anthropic') {
        url = `${providerCfg.baseUrl}/models`
        headers = { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' }
      } else if (provider === 'google') {
        url = `${providerCfg.baseUrl}/models?key=${apiKey}`
        headers = {}
      } else if (provider === 'deepseek') {
        url = `${providerCfg.baseUrl}/models`
        headers = { 'Authorization': `Bearer ${apiKey}` }
      } else if (provider === 'openrouter') {
        url = `${providerCfg.baseUrl}/models`
        headers = { 'Authorization': `Bearer ${apiKey}` }
      } else {
        return { valid: false, reason: 'unsupported_provider' }
      }
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(10000) })
      if (res.ok) return { valid: true, provider }
      if (res.status === 401 || res.status === 403) {
        return { valid: false, reason: `API key rejected: HTTP ${res.status}` }
      }
      const body = await res.text().catch(() => '')
      return { valid: false, reason: `Validation failed: HTTP ${res.status} ${body.slice(0, 200)}` }
    } catch (e) {
      if (e.name === 'TimeoutError' || e.code === 'ETIMEDOUT' || e.code === 'ECONNREFUSED') {
        return { valid: false, reason: `Provider unreachable: ${e.message}` }
      }
      return { valid: false, reason: `Validation error: ${e.message}` }
    }
  }

  destroy() {
    this.apiKeys.clear()
  }
}

module.exports = { AuthManager }
