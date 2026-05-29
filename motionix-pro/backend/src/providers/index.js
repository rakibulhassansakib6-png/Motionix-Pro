const google = require('./google')
const openai = require('./openai')
const anthropic = require('./anthropic')
const grok = require('./grok')
const gemini = require('./gemini')

const providers = {
  google,
  openai,
  anthropic,
  grok,
  gemini,
}

const providerList = Object.values(providers)

function getProvider(id) {
  return providers[id] || null
}

function getAllProviders() {
  return providerList.map(p => ({
    id: p.id,
    name: p.name,
    hasOAuth: p.oauth !== null,
    hasApiKey: p.hasValidApiKey(),
    parentProvider: p.parentProvider || null,
  }))
}

function getProviderIds() {
  return Object.keys(providers)
}

function getOAuthProviders() {
  return providerList.filter(p => p.oauth !== null)
}

function getApiKeyProviders() {
  return providerList.filter(p => p.api && typeof p.api.apiKey === 'function')
}

function validateEnv(options = {}) {
  const { strict = false } = options
  const results = []

  for (const provider of providerList) {
    const entry = { id: provider.id, name: provider.name, warnings: [], errors: [] }

    if (provider.oauth) {
      const clientId = provider.oauth.clientId()
      if (!clientId || clientId === 'motionix-pro') {
        const msg = `OAuth client ID not configured — set ${provider.envVarMap.clientId.join(' or ')}`
        if (strict) entry.errors.push(msg)
        else entry.warnings.push(msg)
      }
      if (provider.oauth.requiresClientSecret) {
        const secret = provider.oauth.clientSecret()
        if (!secret) {
          const msg = `OAuth client secret not configured — set ${provider.envVarMap.clientSecret.join(' or ')}`
          if (strict) entry.errors.push(msg)
          else entry.warnings.push(msg)
        }
      }
    }

    if (provider.hasValidApiKey) {
      const key = provider.api.apiKey()
      if (!key) {
        entry.warnings.push(`API key not configured — set ${provider.envVarMap.apiKey.join(' or ')}`)
      }
    }

    results.push(entry)
  }

  return results
}

function validateStrict() {
  return validateEnv({ strict: true })
}

function validateAndLog() {
  const results = validateEnv({ strict: false })
  const allWarnings = []
  const allErrors = []

  for (const entry of results) {
    for (const w of entry.warnings) {
      allWarnings.push(`[${entry.id}] ${w}`)
    }
    for (const e of entry.errors) {
      allErrors.push(`[${entry.id}] ${e}`)
    }
  }

  if (allWarnings.length > 0) {
    console.log('[Providers] Configuration warnings:')
    for (const w of allWarnings) {
      console.log(`  ⚠  ${w}`)
    }
  }

  if (allErrors.length > 0) {
    console.log('[Providers] Configuration errors:')
    for (const e of allErrors) {
      console.log(`  ✖  ${e}`)
    }
  }

  return { warnings: allWarnings, errors: allErrors }
}

module.exports = {
  providers,
  getProvider,
  getAllProviders,
  getProviderIds,
  getOAuthProviders,
  getApiKeyProviders,
  validateEnv,
  validateStrict,
  validateAndLog,
}
