const ID = 'grok'
const NAME = 'Grok (xAI)'

function getApiKey() {
  return process.env.GROK_API_KEY || process.env.XAI_API_KEY || ''
}

const provider = {
  id: ID,
  name: NAME,
  api: {
    baseUrl: process.env.GROK_BASE_URL || process.env.XAI_BASE_URL || 'https://api.x.ai/v1',
    apiKey: getApiKey,
    models: (process.env.GROK_MODELS || 'grok-2,grok-2-vision').split(','),
    supportsVision: true,
    supportsStreaming: true,
  },
  oauth: null,
  envVarMap: {
    apiKey: ['GROK_API_KEY', 'XAI_API_KEY'],
  },
  hasValidOAuth() {
    return false
  },
  hasValidApiKey() {
    const key = getApiKey()
    return key.length > 0
  },
  getResolvedConfig() {
    return {
      id: ID,
      name: NAME,
      api: {
        baseUrl: this.api.baseUrl,
        apiKey: getApiKey(),
        models: this.api.models,
        supportsVision: this.api.supportsVision,
        supportsStreaming: this.api.supportsStreaming,
      },
      oauth: null,
    }
  },
}

module.exports = provider
