const ID = 'anthropic'
const NAME = 'Anthropic'

function getClientId() {
  return process.env.ANTHROPIC_CLIENT_ID || process.env.ANTHROPIC_OAUTH_CLIENT_ID || ''
}

function getClientSecret() {
  return process.env.ANTHROPIC_CLIENT_SECRET || process.env.ANTHROPIC_OAUTH_CLIENT_SECRET || ''
}

function getRedirectUri() {
  return process.env.ANTHROPIC_REDIRECT_URI || 'http://127.0.0.1:9800/callback'
}

function getApiKey() {
  return process.env.ANTHROPIC_API_KEY || ''
}

const provider = {
  id: ID,
  name: NAME,
  api: {
    baseUrl: process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com/v1',
    apiKey: getApiKey,
    models: (process.env.ANTHROPIC_MODELS || 'claude-3-5-sonnet,claude-3-opus,claude-3-haiku').split(','),
    supportsVision: true,
    supportsStreaming: true,
  },
  oauth: {
    clientId: getClientId,
    clientSecret: getClientSecret,
    redirectUri: getRedirectUri,
    authUrl: 'https://auth.anthropic.com/authorize',
    tokenUrl: 'https://auth.anthropic.com/token',
    revocationUrl: null,
    scopes: ['anthropic:read', 'anthropic:write'],
    expectedRedirectScheme: 'http',
    expectedOrigins: ['auth.anthropic.com', 'login.anthropic.com'],
    authMethod: 'pkce',
    requiresClientSecret: false,
    accessType: 'offline',
    prompt: 'consent',
  },
  envVarMap: {
    clientId: ['ANTHROPIC_CLIENT_ID', 'ANTHROPIC_OAUTH_CLIENT_ID'],
    clientSecret: ['ANTHROPIC_CLIENT_SECRET', 'ANTHROPIC_OAUTH_CLIENT_SECRET'],
    redirectUri: ['ANTHROPIC_REDIRECT_URI'],
    apiKey: ['ANTHROPIC_API_KEY'],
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
