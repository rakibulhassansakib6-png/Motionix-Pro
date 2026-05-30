const googleProvider = require('../google')

const ID = 'gemini'
const NAME = 'Gemini (Google)'

const provider = {
  id: ID,
  name: NAME,
  api: {
    baseUrl: googleProvider.api.baseUrl,
    apiKey: googleProvider.api.apiKey,
    models: (process.env.GEMINI_MODELS || process.env.GOOGLE_AI_MODELS || 'gemini-3.1-pro,gemini-2.5-pro,gemini-2.5-flash,gemini-2.0-flash').split(','),
    supportsVision: googleProvider.api.supportsVision,
    supportsStreaming: googleProvider.api.supportsStreaming,
  },
  oauth: googleProvider.oauth,
  envVarMap: googleProvider.envVarMap,
  parentProvider: 'google',
  hasValidOAuth() {
    return googleProvider.hasValidOAuth()
  },
  hasValidApiKey() {
    return googleProvider.hasValidApiKey()
  },
  getResolvedConfig() {
    const googleCfg = googleProvider.getResolvedConfig()
    return {
      id: ID,
      name: NAME,
      api: {
        ...googleCfg.api,
        models: this.api.models,
      },
      oauth: googleCfg.oauth,
      parentProvider: 'google',
    }
  },
}

module.exports = provider
