const ID = 'google'
const NAME = 'Google'

function getClientId() {
  return process.env.GOOGLE_CLIENT_ID || process.env.GOOGLE_OAUTH_CLIENT_ID || ''
}

function getClientSecret() {
  return process.env.GOOGLE_CLIENT_SECRET || process.env.GOOGLE_OAUTH_CLIENT_SECRET || ''
}

function getRedirectUri() {
  return process.env.GOOGLE_REDIRECT_URI || 'http://127.0.0.1:9800/callback'
}

function getApiKey() {
  return process.env.GOOGLE_AI_API_KEY || process.env.GOOGLE_API_KEY || ''
}

const provider = {
  id: ID,
  name: NAME,
  api: {
    baseUrl: process.env.GOOGLE_AI_BASE_URL || 'https://generativelanguage.googleapis.com/v1',
    apiKey: getApiKey,
    models: (process.env.GOOGLE_AI_MODELS || 'gemini-3.1-pro,gemini-2.5-pro,gemini-2.5-flash,gemini-2.0-flash').split(','),
    supportsVision: true,
    supportsStreaming: true,
  },
  oauth: {
    clientId: getClientId,
    clientSecret: getClientSecret,
    redirectUri: getRedirectUri,
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    revocationUrl: 'https://oauth2.googleapis.com/revoke',
    scopes: ['openid', 'email', 'profile'],
    expectedRedirectScheme: 'http',
    expectedOrigins: ['accounts.google.com'],
    authMethod: 'pkce',
    requiresClientSecret: true,
    accessType: 'offline',
    prompt: 'consent',
  },
  envVarMap: {
    clientId: ['GOOGLE_CLIENT_ID', 'GOOGLE_OAUTH_CLIENT_ID'],
    clientSecret: ['GOOGLE_CLIENT_SECRET', 'GOOGLE_OAUTH_CLIENT_SECRET'],
    redirectUri: ['GOOGLE_REDIRECT_URI'],
    apiKey: ['GOOGLE_AI_API_KEY', 'GOOGLE_API_KEY'],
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
