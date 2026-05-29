const ID = 'openai'
const NAME = 'OpenAI'

function getClientId() {
  return process.env.OPENAI_CLIENT_ID || process.env.OPENAI_OAUTH_CLIENT_ID || ''
}

function getClientSecret() {
  return process.env.OPENAI_CLIENT_SECRET || process.env.OPENAI_OAUTH_CLIENT_SECRET || ''
}

function getRedirectUri() {
  return process.env.OPENAI_REDIRECT_URI || 'http://127.0.0.1:9800/callback'
}

function getApiKey() {
  return process.env.OPENAI_API_KEY || ''
}

const provider = {
  id: ID,
  name: NAME,
  api: {
    baseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
    apiKey: getApiKey,
    models: (process.env.OPENAI_MODELS || 'gpt-4o,gpt-4o-mini,gpt-4-turbo').split(','),
    supportsVision: true,
    supportsStreaming: true,
  },
  oauth: {
    clientId: getClientId,
    clientSecret: getClientSecret,
    redirectUri: getRedirectUri,
    authUrl: 'https://auth.openai.com/authorize',
    tokenUrl: 'https://auth.openai.com/token',
    revocationUrl: 'https://auth.openai.com/oauth/revoke',
    scopes: ['openai.api.read', 'openai.api.write', 'openai.email'],
    expectedRedirectScheme: 'http',
    expectedOrigins: ['auth.openai.com', 'login.openai.com'],
    authMethod: 'pkce',
    requiresClientSecret: false,
    accessType: 'offline',
    prompt: 'consent',
  },
  envVarMap: {
    clientId: ['OPENAI_CLIENT_ID', 'OPENAI_OAUTH_CLIENT_ID'],
    clientSecret: ['OPENAI_CLIENT_SECRET', 'OPENAI_OAUTH_CLIENT_SECRET'],
    redirectUri: ['OPENAI_REDIRECT_URI'],
    apiKey: ['OPENAI_API_KEY'],
  },
  hasValidOAuth() {
    const id = getClientId()
    return id.length > 0 && id !== 'motionix-pro'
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
      oauth: {
        clientId: getClientId(),
        clientSecret: getClientSecret(),
        redirectUri: getRedirectUri(),
        authUrl: this.oauth.authUrl,
        tokenUrl: this.oauth.tokenUrl,
        revocationUrl: this.oauth.revocationUrl,
        scopes: this.oauth.scopes,
        expectedRedirectScheme: this.oauth.expectedRedirectScheme,
        expectedOrigins: this.oauth.expectedOrigins,
        authMethod: this.oauth.authMethod,
        requiresClientSecret: this.oauth.requiresClientSecret,
        accessType: this.oauth.accessType,
        prompt: this.oauth.prompt,
      },
    }
  },
}

module.exports = provider
