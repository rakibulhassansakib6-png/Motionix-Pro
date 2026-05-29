const config = require('../config')

const PROVIDER_SDKS = {
  openai: { pkg: 'openai', symbol: 'OpenAI', type: 'openai-compat' },
  deepseek: { pkg: 'openai', symbol: 'OpenAI', type: 'openai-compat' },
  openrouter: { pkg: 'openai', symbol: 'OpenAI', type: 'openai-compat' },
  anthropic: { pkg: '@anthropic-ai/sdk', symbol: 'Anthropic', type: 'anthropic' },
  google: { pkg: '@google-ai/generativelanguage', symbol: 'GenerativeLanguage', type: 'google' },
  ollama: { type: 'ollama' }
}

const PROVIDER_STATES = {
  CONNECTED: 'connected',
  DEGRADED: 'degraded',
  UNVERIFIED: 'unverified',
  PENDING_VERIFICATION: 'pending-verification',
  UNAUTHORIZED: 'unauthorized',
  UNREACHABLE: 'unreachable',
  RECONNECT_REQUIRED: 'reconnect-required',
  EXPIRED: 'expired',
  DISCONNECTED: 'disconnected'
}

const VERIFICATION_STATUS = {
  UNVERIFIED: 'unverified',
  VERIFIED: 'verified',
  FAILED: 'failed',
  TIMEOUT: 'timeout'
}

const VERIFICATION_TIMEOUT_MS = 10000
const REVERIFY_INTERVAL_MS = 300000
const DEGRADE_ERROR_THRESHOLD = 3
const DEGRADE_ERROR_RATE_THRESHOLD = 0.5
const DEGRADE_MIN_REQUESTS = 5
const RECOVERY_CONSECUTIVE_SUCCESS = 3

class ProviderManager {
  constructor() {
    this.providers = new Map()
    this.activeProvider = null
    this.fallbackChain = []
    this._verificationLog = []
    this._reverifyTimers = new Map()
    this.runtimeAdapters = new Map()
    this._degradationAnalytics = {
      totalDegradations: 0,
      totalRecoveries: 0,
      currentDegraded: 0,
      degradationEvents: [],
      recoveryEvents: []
    }
  }

  async initialize() {
    const providerConfigs = config.providers
    for (const [name, cfg] of Object.entries(providerConfigs)) {
      this.providers.set(name, {
        name,
        ...cfg,
        connected: false,
        degraded: false,
        state: PROVIDER_STATES.DISCONNECTED,
        verificationStatus: VERIFICATION_STATUS.UNVERIFIED,
        verificationError: null,
        verificationTiming: null,
        lastVerified: null,
        lastReVerified: null,
        reVerificationCount: 0,
        reVerificationFailures: 0,
        latency: 0,
        errorRate: 0,
        consecutiveErrors: 0,
        consecutiveSuccesses: 0,
        totalRequests: 0,
        totalErrors: 0,
        lastError: null,
        lastDegradedTransition: null,
        totalDegradations: 0,
        reconnectRequired: false
      })
    }
    this.activeProvider = config.ai.defaultProvider
    this._buildFallbackChain()
    await this._autoConnectFromConfig()
  }

  _logVerification(provider, event, details = {}) {
    const entry = { provider, event, ...details, timestamp: Date.now() }
    this._verificationLog.push(entry)
    if (this._verificationLog.length > 500) this._verificationLog.shift()
    const detailsStr = details.reason ? ` (${details.reason})` : details.duration ? ` (${details.duration}ms)` : ''
    console.log(`[ProviderManager] ${provider}: ${event}${detailsStr}`)
  }

  async _autoConnectFromConfig() {
    const providerConfigs = config.providers
    for (const [name, cfg] of Object.entries(providerConfigs)) {
      const apiKey = cfg.apiKey || process.env[`${name.toUpperCase()}_API_KEY`] || process.env[`${name.toUpperCase()}_AI_API_KEY`]
      if (apiKey) {
        try {
          await this.connect(name, { apiKey, baseUrl: cfg.baseUrl })
        } catch (err) {
          const provider = this.providers.get(name)
          if (provider) {
            provider.connected = false
            if (this._isTimeoutError(err)) {
              provider.state = PROVIDER_STATES.UNREACHABLE
              provider.verificationStatus = VERIFICATION_STATUS.TIMEOUT
            } else if (this._isAuthError(err)) {
              provider.state = PROVIDER_STATES.UNAUTHORIZED
              provider.verificationStatus = VERIFICATION_STATUS.FAILED
            } else if (this._isUnreachableError(err)) {
              provider.state = PROVIDER_STATES.UNREACHABLE
              provider.verificationStatus = VERIFICATION_STATUS.FAILED
            } else {
              provider.state = PROVIDER_STATES.DISCONNECTED
              provider.verificationStatus = VERIFICATION_STATUS.FAILED
            }
            provider.verificationError = err.message
            provider.lastError = `Auto-connect failed: ${err.message}`
            this._logVerification(name, 'auto_connect_failed', { reason: err.message })
          }
        }
      }
    }
  }

  _buildFallbackChain() {
    this.fallbackChain = ['openai', 'anthropic', 'deepseek', 'google', 'openrouter']
  }

  async connect(providerName, credentials) {
    const provider = this.providers.get(providerName)
    if (!provider) throw new Error(`Unknown provider: ${providerName}`)

    const startTime = Date.now()
    this._logVerification(providerName, 'connect_started')

    try {
      provider.state = PROVIDER_STATES.UNVERIFIED
      provider.verificationStatus = VERIFICATION_STATUS.UNVERIFIED
      provider.verificationError = null
      provider.reconnectRequired = false
      provider.degraded = false
      provider.connected = false
      provider.consecutiveErrors = 0
      provider.consecutiveSuccesses = 0
      provider.totalErrors = 0
      provider.totalRequests = 0

      const existingAdapter = this.runtimeAdapters.get(providerName)
      if (existingAdapter) {
        if (credentials && credentials.apiKey) {
          existingAdapter.setToken({
            accessToken: credentials.apiKey,
            refreshToken: credentials.refreshToken,
            expiresAt: credentials.expiresAt
          })
        }
      }
      if (existingAdapter && existingAdapter.isInferenceReady()) {
        provider.connected = true
        provider.state = PROVIDER_STATES.CONNECTED
        provider.verificationStatus = VERIFICATION_STATUS.VERIFIED
        provider.lastVerified = Date.now()
        provider.lastReVerified = Date.now()
        provider.verificationTiming = Date.now() - startTime
        provider.client = null
        this._logVerification(providerName, 'connect_success_via_adapter', { duration: Date.now() - startTime })
        this._startPeriodicReVerification(providerName)
        return { connected: true, state: PROVIDER_STATES.CONNECTED, latency: provider.latency, provider: providerName }
      }

      const client = this._createClient(providerName, credentials)
      provider.client = client
      provider.latency = Date.now() - startTime
      provider.lastError = null

      provider.state = PROVIDER_STATES.PENDING_VERIFICATION
      provider.verificationStatus = VERIFICATION_STATUS.UNVERIFIED

      if (providerName === 'ollama') {
        const ollamaOk = await this._verifyOllama(credentials)
        if (!ollamaOk) {
          provider.connected = false
          provider.state = PROVIDER_STATES.UNREACHABLE
          provider.verificationStatus = VERIFICATION_STATUS.FAILED
          provider.verificationError = 'Ollama endpoint unreachable'
          provider.lastError = 'Ollama endpoint unreachable'
          provider.verificationTiming = Date.now() - startTime
          this._logVerification(providerName, 'connect_failed', { reason: 'ollama_unreachable', duration: Date.now() - startTime })
          throw new Error(`Ollama endpoint unreachable at ${credentials.baseUrl || config.providers.ollama.baseUrl}`)
        }
        provider.connected = true
        provider.state = PROVIDER_STATES.CONNECTED
        provider.verificationStatus = VERIFICATION_STATUS.VERIFIED
        provider.lastVerified = Date.now()
        provider.lastReVerified = Date.now()
        provider.verificationTiming = Date.now() - startTime
        this._logVerification(providerName, 'connect_success', { duration: Date.now() - startTime })
        this._startPeriodicReVerification(providerName)
        return { connected: true, state: PROVIDER_STATES.CONNECTED, latency: provider.latency, provider: providerName }
      }

      await this._verifyConnection(providerName, client)

      provider.connected = true
      provider.state = PROVIDER_STATES.CONNECTED
      provider.verificationStatus = VERIFICATION_STATUS.VERIFIED
      provider.lastVerified = Date.now()
      provider.lastReVerified = Date.now()
      provider.degraded = false
      provider.verificationError = null
      provider.verificationTiming = Date.now() - startTime
      this._logVerification(providerName, 'connect_success', { duration: Date.now() - startTime })
      this._startPeriodicReVerification(providerName)

      return { connected: true, state: PROVIDER_STATES.CONNECTED, latency: provider.latency, provider: providerName }
    } catch (error) {
      const elapsed = Date.now() - startTime
      provider.connected = false
      provider.degraded = false
      provider.errorRate++
      provider.totalErrors++
      provider.lastError = error.message
      provider.verificationError = error.message
      provider.verificationTiming = elapsed

      if (this._isTimeoutError(error)) {
        provider.state = PROVIDER_STATES.UNREACHABLE
        provider.verificationStatus = VERIFICATION_STATUS.TIMEOUT
        this._logVerification(providerName, 'connect_timeout', { reason: error.message, duration: elapsed })
      } else if (this._isAuthError(error)) {
        provider.state = PROVIDER_STATES.UNAUTHORIZED
        provider.verificationStatus = VERIFICATION_STATUS.FAILED
        this._logVerification(providerName, 'connect_unauthorized', { reason: error.message, duration: elapsed })
      } else if (this._isUnreachableError(error)) {
        provider.state = PROVIDER_STATES.UNREACHABLE
        provider.verificationStatus = VERIFICATION_STATUS.FAILED
        this._logVerification(providerName, 'connect_unreachable', { reason: error.message, duration: elapsed })
      } else {
        provider.state = PROVIDER_STATES.DISCONNECTED
        provider.verificationStatus = VERIFICATION_STATUS.FAILED
        this._logVerification(providerName, 'connect_failed', { reason: error.message, duration: elapsed })
      }

      throw error
    }
  }

  async reverifyProvider(providerName) {
    const provider = this.providers.get(providerName)
    if (!provider) return { verified: false, reason: 'unknown_provider' }
    if (!provider.connected) return { verified: false, reason: 'not_connected' }

    const startTime = Date.now()
    provider.reVerificationCount++
    this._logVerification(providerName, 'reverification_started', { attempt: provider.reVerificationCount })

    try {
      if (providerName === 'ollama') {
        const baseUrl = provider.baseUrl || config.providers.ollama.baseUrl
        const res = await fetch(`${baseUrl}/api/tags`, { signal: AbortSignal.timeout(5000) })
        if (!res.ok) {
          throw new Error(`Ollama endpoint unreachable: HTTP ${res.status}`)
        }
      } else if (provider.client) {
        if (provider.client.models && typeof provider.client.models.list === 'function') {
          await provider.client.models.list({ signal: AbortSignal.timeout(VERIFICATION_TIMEOUT_MS) })
        } else if (providerName === 'google') {
          const baseUrl = config.providers.google.baseUrl || 'https://generativelanguage.googleapis.com/v1'
          const apiKey = process.env.GOOGLE_AI_API_KEY
          if (apiKey) {
            const res = await fetch(`${baseUrl}/models?key=${apiKey}`, { signal: AbortSignal.timeout(VERIFICATION_TIMEOUT_MS) })
            if (!res.ok) throw new Error(`Google API unreachable: HTTP ${res.status}`)
          }
        } else {
          throw new Error('No verification method available')
        }
      } else {
        throw new Error('No client available for re-verification')
      }

      const previousState = provider.state
      provider.lastReVerified = Date.now()
      provider.reVerificationFailures = 0
      provider.state = PROVIDER_STATES.CONNECTED
      provider.connected = true
      provider.degraded = false
      provider.verificationStatus = VERIFICATION_STATUS.VERIFIED

      if (previousState === PROVIDER_STATES.DEGRADED || previousState === PROVIDER_STATES.UNREACHABLE) {
        this._logVerification(providerName, 'reverification_recovered', { duration: Date.now() - startTime })
      }
      this._logVerification(providerName, 'reverification_success', { duration: Date.now() - startTime })

      return { verified: true, provider: providerName, duration: Date.now() - startTime }
    } catch (error) {
      provider.reVerificationFailures++
      provider.lastReVerified = Date.now()
      provider.verificationError = error.message
      provider.lastError = `Re-verification failed: ${error.message}`
      this._logVerification(providerName, 'reverification_failed', { reason: error.message, duration: Date.now() - startTime })

      if (this._isAuthError(error)) {
        provider.state = PROVIDER_STATES.UNAUTHORIZED
        provider.verificationStatus = VERIFICATION_STATUS.FAILED
        provider.reconnectRequired = true
      } else if (this._isUnreachableError(error) || this._isTimeoutError(error)) {
        provider.state = PROVIDER_STATES.UNREACHABLE
        provider.verificationStatus = VERIFICATION_STATUS.TIMEOUT
      } else {
        provider.state = PROVIDER_STATES.RECONNECT_REQUIRED
        provider.reconnectRequired = true
      }
      provider.connected = false

      return { verified: false, provider: providerName, reason: error.message }
    }
  }

  _startPeriodicReVerification(providerName) {
    if (this._reverifyTimers.has(providerName)) return

    const provider = this.providers.get(providerName)
    if (!provider) return

    const timer = setInterval(async () => {
      const p = this.providers.get(providerName)
      if (!p || !p.connected) {
        this._stopPeriodicReVerification(providerName)
        return
      }
      await this.reverifyProvider(providerName)
    }, REVERIFY_INTERVAL_MS)

    this._reverifyTimers.set(providerName, timer)
    this._logVerification(providerName, 'periodic_reverify_started', { intervalMs: REVERIFY_INTERVAL_MS })
  }

  _stopPeriodicReVerification(providerName) {
    const timer = this._reverifyTimers.get(providerName)
    if (timer) {
      clearInterval(timer)
      this._reverifyTimers.delete(providerName)
    }
  }

  _checkAndTransitionDegradation(provider, error) {
    provider.totalRequests++
    provider.totalErrors++
    provider.consecutiveErrors++
    provider.consecutiveSuccesses = 0
    provider.lastError = error.message
    provider.errorRate = provider.totalRequests > 0 ? provider.totalErrors / provider.totalRequests : 1

    const shouldDegrade = (
      provider.consecutiveErrors >= DEGRADE_ERROR_THRESHOLD ||
      (provider.errorRate >= DEGRADE_ERROR_RATE_THRESHOLD && provider.totalRequests >= DEGRADE_MIN_REQUESTS)
    )

    if (shouldDegrade && provider.state === PROVIDER_STATES.CONNECTED) {
      provider.state = PROVIDER_STATES.DEGRADED
      provider.degraded = true
      provider.lastDegradedTransition = Date.now()
      provider.totalDegradations++
      this._degradationAnalytics.totalDegradations++
      this._degradationAnalytics.currentDegraded++
      this._degradationAnalytics.degradationEvents.push({
        provider: provider.name,
        timestamp: Date.now(),
        consecutiveErrors: provider.consecutiveErrors,
        errorRate: provider.errorRate,
        reason: error.message
      })
      if (this._degradationAnalytics.degradationEvents.length > 50) {
        this._degradationAnalytics.degradationEvents.shift()
      }
      this._logVerification(provider.name, 'degraded', {
        consecutiveErrors: provider.consecutiveErrors,
        errorRate: Math.round(provider.errorRate * 100) / 100,
        reason: error.message
      })
    }
  }

  _checkAndTransitionRecovery(provider) {
    provider.consecutiveSuccesses++
    provider.consecutiveErrors = 0

    if (provider.state === PROVIDER_STATES.DEGRADED && provider.degraded) {
      if (provider.consecutiveSuccesses >= RECOVERY_CONSECUTIVE_SUCCESS) {
        provider.state = PROVIDER_STATES.CONNECTED
        provider.degraded = false
        provider.errorRate = 0
        provider.totalErrors = 0
        provider.totalRequests = 0
        provider.lastDegradedTransition = null
        this._degradationAnalytics.totalRecoveries++
        this._degradationAnalytics.currentDegraded--
        this._degradationAnalytics.recoveryEvents.push({
          provider: provider.name,
          timestamp: Date.now(),
          consecutiveSuccesses: provider.consecutiveSuccesses
        })
        if (this._degradationAnalytics.recoveryEvents.length > 50) {
          this._degradationAnalytics.recoveryEvents.shift()
        }
        this._logVerification(provider.name, 'recovered', {
          consecutiveSuccesses: provider.consecutiveSuccesses
        })
      }
    }
  }

  _isTimeoutError(error) {
    return error.name === 'AbortError' ||
      error.code === 'ETIMEDOUT' ||
      error.code === 'ECONNABORTED' ||
      error.message.toLowerCase().includes('timeout') ||
      error.message.toLowerCase().includes('timed out') ||
      error.message.toLowerCase().includes('aborted')
  }

  _isAuthError(error) {
    const msg = (error.message || '').toLowerCase()
    return error.status === 401 ||
      error.status === 403 ||
      msg.includes('401') ||
      msg.includes('403') ||
      msg.includes('api key') ||
      msg.includes('unauthorized') ||
      msg.includes('forbidden') ||
      msg.includes('incorrect api key') ||
      msg.includes('invalid api key') ||
      msg.includes('authentication') ||
      msg.includes('auth_error') ||
      msg.includes('access denied')
  }

  _isUnreachableError(error) {
    const msg = (error.message || '').toLowerCase()
    return error.code === 'ECONNREFUSED' ||
      error.code === 'ENOTFOUND' ||
      error.code === 'ENETUNREACH' ||
      error.code === 'EAI_AGAIN' ||
      msg.includes('econnrefused') ||
      msg.includes('enotfound') ||
      msg.includes('fetch failed') ||
      msg.includes('unreachable') ||
      msg.includes('network error') ||
      msg.includes('failed to fetch') ||
      msg.includes('dns')
  }

  async _verifyOllama(credentials) {
    try {
      const baseUrl = credentials.baseUrl || config.providers.ollama.baseUrl
      const res = await fetch(`${baseUrl}/api/tags`, { signal: AbortSignal.timeout(5000) })
      if (!res.ok) return false
      const data = await res.json().catch(() => null)
      return data !== null
    } catch {
      return false
    }
  }

  async _verifyConnection(providerName, client) {
    const sdk = PROVIDER_SDKS[providerName]
    if (!sdk) {
      throw new Error(`No SDK configuration for ${providerName}`)
    }

    this._logVerification(providerName, 'verification_started')

    const signal = AbortSignal.timeout(VERIFICATION_TIMEOUT_MS)

    try {
      if (sdk.type === 'openai-compat') {
        const models = await client.models.list({ signal })
        if (!models || !models.data || !Array.isArray(models.data)) {
          throw new Error('Provider returned invalid model list response')
        }
        this._logVerification(providerName, 'verification_success', { modelsCount: models.data.length })
        return
      }

      if (sdk.type === 'anthropic') {
        const models = await client.models.list({ signal })
        if (!models || !models.data || !Array.isArray(models.data)) {
          throw new Error('Anthropic returned invalid model list response')
        }
        this._logVerification(providerName, 'verification_success', { modelsCount: models.data.length })
        return
      }

      if (sdk.type === 'google') {
        const baseUrl = config.providers[providerName]?.baseUrl || 'https://generativelanguage.googleapis.com/v1'
        const apiKey = process.env.GOOGLE_AI_API_KEY
        if (!apiKey) throw new Error('Google API key not configured')

        const url = `${baseUrl}/models?key=${apiKey}`
        const res = await fetch(url, { signal })
        if (!res.ok) {
          const body = await res.text().catch(() => '')
          if (res.status === 401 || res.status === 403) {
            throw Object.assign(new Error(`Google API key rejected: HTTP ${res.status}`), { status: res.status })
          }
          throw new Error(`Google API unreachable: HTTP ${res.status} ${body.slice(0, 200)}`)
        }
        const data = await res.json()
        if (!data || !data.models || !Array.isArray(data.models)) {
          throw new Error('Google API returned invalid model list')
        }
        this._logVerification(providerName, 'verification_success', { modelsCount: data.models.length })
        return
      }

      throw new Error(`Unsupported provider type for verification: ${sdk.type}`)
    } catch (error) {
      if (error.name === 'TimeoutError' || error.code === 'ETIMEDOUT' || error.message.includes('aborted')) {
        throw Object.assign(new Error(`Verification timed out after ${VERIFICATION_TIMEOUT_MS}ms: ${error.message}`), { name: 'AbortError' })
      }
      if (error.status === 401 || error.status === 403) {
        throw error
      }
      throw error
    }
  }

  _createClient(providerName, credentials) {
    const sdk = PROVIDER_SDKS[providerName]
    if (!sdk) {
      throw new Error(`Provider ${providerName} has no SDK configuration`)
    }

    if (sdk.type === 'openai-compat') {
      const OpenAI = require(sdk.pkg)
      const baseUrl = credentials.baseUrl || config.providers[providerName]?.baseUrl
      return new OpenAI({ apiKey: credentials.apiKey, baseURL: baseUrl })
    }

    if (sdk.type === 'anthropic') {
      const Anthropic = require(sdk.pkg)
      return new Anthropic({ apiKey: credentials.apiKey })
    }

    if (sdk.type === 'google') {
      try {
        const { GoogleGenerativeAI } = require('@google/generative-ai')
        return new GoogleGenerativeAI(credentials.apiKey || process.env.GOOGLE_AI_API_KEY)
      } catch (e) {
        const { GenerativeLanguage } = require(sdk.pkg)
        const gl = new GenerativeLanguage.GenerativeLanguageClient()
        gl.apiKey = credentials.apiKey || process.env.GOOGLE_AI_API_KEY
        return gl
      }
    }

    if (sdk.type === 'ollama') {
      return { type: 'ollama', baseUrl: credentials.baseUrl || config.providers.ollama.baseUrl }
    }

    throw new Error(`Unsupported provider type: ${sdk.type} for ${providerName}`)
  }

  async generate(providerName, model, prompt, options = {}) {
    const provider = this.providers.get(providerName)
    const hasAdapter = this.runtimeAdapters.has(providerName)
    if (provider && (provider.connected || hasAdapter) && (provider.state === PROVIDER_STATES.CONNECTED || provider.state === PROVIDER_STATES.DEGRADED || hasAdapter)) {
      return await this._doGenerate(provider, model, prompt, options)
    }
    return await this._fallbackGenerate(model, prompt, options)
  }

  async _fallbackGenerate(model, prompt, options) {
    const errors = []
    for (const fallbackName of this.fallbackChain) {
      const provider = this.providers.get(fallbackName)
      if (provider?.connected && (provider.state === PROVIDER_STATES.CONNECTED || provider.state === PROVIDER_STATES.DEGRADED) && !provider.degraded && provider.state === PROVIDER_STATES.CONNECTED) {
        try {
          const result = await this._doGenerate(provider, model, prompt, options)
          result._fallback = true
          result._originalProvider = options._requestedProvider || fallbackName
          result._servedBy = fallbackName
          return result
        } catch (e) {
          errors.push({ provider: fallbackName, error: e.message })
          continue
        }
      }
    }
    throw new Error(`No available AI provider after trying all fallbacks. Errors: ${JSON.stringify(errors)}`)
  }

  async _doGenerate(provider, model, prompt, options) {
    const startTime = Date.now()
    const stream = options.stream || false
    const maxTokens = options.maxTokens || 4096
    const temperature = options.temperature !== undefined ? options.temperature : config.ai.temperature

    try {
      provider.totalRequests++
      let result

      const adapter = this.runtimeAdapters.get(provider.name)
      if (adapter) {
        result = stream
          ? await adapter.streamGenerate(model, prompt, { maxTokens, temperature, signal: options.signal })
          : await adapter.generate(model, prompt, { maxTokens, temperature, signal: options.signal })
        if (result.latency !== undefined) provider.latency = result.latency
        this._checkAndTransitionRecovery(provider)
        return result
      }

      if (provider.name === 'openai' || provider.name === 'deepseek' || provider.name === 'openrouter') {
        result = await this._generateOpenAICompat(provider, model, prompt, { maxTokens, temperature, stream, signal: options.signal })
      } else if (provider.name === 'anthropic') {
        result = await this._generateAnthropic(provider, model, prompt, { maxTokens, temperature, stream, signal: options.signal })
      } else if (provider.name === 'google') {
        result = await this._generateGoogle(provider, model, prompt, { maxTokens, temperature, stream, signal: options.signal })
      } else if (provider.name === 'ollama') {
        result = await this._generateOllama(provider, model, prompt, { maxTokens, temperature, stream, signal: options.signal })
      } else {
        throw new Error(`Unsupported provider: ${provider.name}`)
      }

      this._checkAndTransitionRecovery(provider)
      return result
    } catch (error) {
      this._checkAndTransitionDegradation(provider, error)
      throw error
    }
  }

  async _generateOpenAICompat(provider, model, prompt, { maxTokens, temperature, stream, signal }) {
    const startTime = Date.now()

    if (stream) {
      const streamResponse = await provider.client.chat.completions.create({
        model: model || 'gpt-4o',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: maxTokens,
        temperature,
        stream: true
      })

      return {
        provider: provider.name,
        content: streamResponse,
        isStream: true,
        latency: Date.now() - startTime
      }
    }

    const response = await provider.client.chat.completions.create({
      model: model || 'gpt-4o',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: maxTokens,
      temperature,
      stream: false
    })

    provider.latency = Date.now() - startTime
    return {
      provider: provider.name,
      content: response.choices[0].message.content,
      isStream: false,
      model: response.model,
      usage: response.usage ? {
        promptTokens: response.usage.prompt_tokens,
        completionTokens: response.usage.completion_tokens,
        totalTokens: response.usage.total_tokens
      } : null,
      latency: Date.now() - startTime
    }
  }

  async _generateAnthropic(provider, model, prompt, { maxTokens, temperature, stream, signal }) {
    const startTime = Date.now()

    if (stream) {
      const streamResponse = await provider.client.messages.create({
        model: model || 'claude-3-5-sonnet',
        max_tokens: maxTokens,
        messages: [{ role: 'user', content: prompt }],
        stream: true
      })

      return {
        provider: provider.name,
        content: streamResponse,
        isStream: true,
        latency: Date.now() - startTime
      }
    }

    const response = await provider.client.messages.create({
      model: model || 'claude-3-5-sonnet',
      max_tokens: maxTokens,
      messages: [{ role: 'user', content: prompt }]
    })

    provider.latency = Date.now() - startTime
    return {
      provider: provider.name,
      content: response.content[0].text,
      isStream: false,
      model: response.model,
      usage: response.usage ? {
        promptTokens: response.usage.input_tokens,
        completionTokens: response.usage.output_tokens,
        totalTokens: response.usage.input_tokens + response.usage.output_tokens
      } : null,
      latency: Date.now() - startTime
    }
  }

  async _generateGoogle(provider, model, prompt, { maxTokens, temperature, stream, signal }) {
    const startTime = Date.now()
    const modelName = model || 'gemini-2.0-flash'

    try {
      if (provider.client && provider.client.getGenerativeModel) {
        const genModel = provider.client.getGenerativeModel({ model: modelName })
        const generationConfig = {
          maxOutputTokens: maxTokens,
          temperature
        }

        if (stream) {
          const result = await genModel.generateContentStream({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig
          })

          return {
            provider: provider.name,
            content: result,
            isStream: true,
            model: modelName,
            latency: Date.now() - startTime
          }
        }

        const result = await genModel.generateContent({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig
        })

        provider.latency = Date.now() - startTime
        const text = result.response?.text?.() || result.response?.candidates?.[0]?.content?.parts?.[0]?.text || ''
        const usageInfo = result.response?.usageMetadata || {}
        return {
          provider: provider.name,
          content: text,
          isStream: false,
          model: modelName,
          usage: usageInfo ? {
            promptTokens: usageInfo.promptTokenCount,
            completionTokens: usageInfo.candidatesTokenCount,
            totalTokens: usageInfo.totalTokenCount
          } : null,
          latency: Date.now() - startTime
        }
      }

      const baseUrl = config.providers.google.baseUrl
      const apiKey = process.env.GOOGLE_AI_API_KEY

      if (stream) {
        const url = `${baseUrl}/models/${modelName}:streamGenerateContent?alt=sse&key=${apiKey}`
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { maxOutputTokens: maxTokens, temperature }
          }),
          signal
        })

        if (!response.ok) {
          throw new Error(`Google API error: ${response.status} ${response.statusText}`)
        }

        return {
          provider: provider.name,
          content: response.body,
          isStream: true,
          model: modelName,
          latency: Date.now() - startTime
        }
      }

      const url = `${baseUrl}/models/${modelName}:generateContent?key=${apiKey}`
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: maxTokens, temperature }
        }),
        signal
      })

      if (!response.ok) {
        const errBody = await response.text().catch(() => '')
        throw new Error(`Google API error ${response.status}: ${errBody || response.statusText}`)
      }

      const data = await response.json()
      provider.latency = Date.now() - startTime
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || ''
      const usageInfo = data.usageMetadata || {}
      return {
        provider: provider.name,
        content: text,
        isStream: false,
        model: modelName,
        usage: usageInfo ? {
          promptTokens: usageInfo.promptTokenCount,
          completionTokens: usageInfo.candidatesTokenCount,
          totalTokens: usageInfo.totalTokenCount
        } : null,
        latency: Date.now() - startTime
      }
    } catch (error) {
      throw new Error(`Gemini (${modelName}) generation failed: ${error.message}`)
    }
  }

  async _generateOllama(provider, model, prompt, { maxTokens, temperature, stream, signal }) {
    const startTime = Date.now()

    if (stream) {
      const response = await fetch(`${provider.baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: model || 'llama3', prompt, stream: true }),
        signal
      })

      if (!response.ok) {
        throw new Error(`Ollama error: ${response.status} ${response.statusText}`)
      }

      return {
        provider: provider.name,
        content: response.body,
        isStream: true,
        model: model || 'llama3',
        latency: Date.now() - startTime
      }
    }

    const response = await fetch(`${provider.baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: model || 'llama3', prompt, stream: false }),
      signal
    })
    const data = await response.json()
    provider.latency = Date.now() - startTime
    return {
      provider: provider.name,
      content: data.response,
      isStream: false,
      model: model || 'llama3',
      usage: data.eval_count ? {
        promptTokens: data.prompt_eval_count || 0,
        completionTokens: data.eval_count,
        totalTokens: (data.prompt_eval_count || 0) + data.eval_count
      } : null,
      latency: Date.now() - startTime
    }
  }

  getAvailableProviders() {
    const result = []
    for (const [name, provider] of this.providers) {
      result.push({
        name,
        connected: provider.connected,
        degraded: provider.degraded,
        state: provider.state,
        verificationStatus: provider.verificationStatus,
        verificationError: provider.verificationError,
        lastVerified: provider.lastVerified,
        lastReVerified: provider.lastReVerified,
        reVerificationCount: provider.reVerificationCount,
        latency: provider.latency,
        supportsVision: provider.supportsVision,
        supportsStreaming: provider.supportsStreaming,
        inferenceReady: (this.runtimeAdapters.get(name)?.isInferenceReady()) || false,
        isLocal: provider.local || false,
        models: provider.models,
        lastError: provider.lastError,
        reconnectRequired: provider.reconnectRequired,
        consecutiveErrors: provider.consecutiveErrors,
        totalRequests: provider.totalRequests,
        errorRate: provider.totalRequests > 0 ? Math.round((provider.totalErrors / provider.totalRequests) * 1000) / 1000 : 0,
        lastDegradedTransition: provider.lastDegradedTransition,
        totalDegradations: provider.totalDegradations
      })
    }
    return result
  }

  async switchProvider(providerName) {
    if (!this.providers.has(providerName)) {
      throw new Error(`Unknown provider: ${providerName}`)
    }
    this.activeProvider = providerName
    return { activeProvider: providerName }
  }

  setRuntimeAdapter(providerName, adapter) {
    this.runtimeAdapters.set(providerName, adapter)
    const provider = this.providers.get(providerName)
    if (provider) {
      provider.connected = true
      provider.state = PROVIDER_STATES.CONNECTED
    }
    this._logVerification(providerName, 'runtime_adapter_set', { ready: adapter.isInferenceReady() })
  }

  getVerificationLog(provider = null, limit = 50) {
    if (provider) {
      return this._verificationLog.filter(e => e.provider === provider).slice(-limit)
    }
    return this._verificationLog.slice(-limit)
  }

  getDegradationAnalytics() {
    return { ...this._degradationAnalytics }
  }

  getProviderState(providerName) {
    const provider = this.providers.get(providerName)
    if (!provider) return null
    return {
      name: provider.name,
      connected: provider.connected,
      state: provider.state,
      verificationStatus: provider.verificationStatus,
      verificationError: provider.verificationError,
      lastVerified: provider.lastVerified,
      lastReVerified: provider.lastReVerified,
      reVerificationCount: provider.reVerificationCount,
      degraded: provider.degraded,
      latency: provider.latency,
      lastError: provider.lastError,
      reconnectRequired: provider.reconnectRequired,
      errorRate: provider.totalRequests > 0 ? Math.round((provider.totalErrors / provider.totalRequests) * 1000) / 1000 : 0,
      consecutiveErrors: provider.consecutiveErrors,
      consecutiveSuccesses: provider.consecutiveSuccesses,
      totalRequests: provider.totalRequests,
      totalErrors: provider.totalErrors,
      lastDegradedTransition: provider.lastDegradedTransition,
      totalDegradations: provider.totalDegradations
    }
  }

  destroy() {
    for (const [providerName] of this._reverifyTimers) {
      this._stopPeriodicReVerification(providerName)
    }
    this.providers.clear()
    this._verificationLog = []
    this._reverifyTimers.clear()
    this._degradationAnalytics.degradationEvents = []
    this._degradationAnalytics.recoveryEvents = []
  }
}

module.exports = { ProviderManager }
