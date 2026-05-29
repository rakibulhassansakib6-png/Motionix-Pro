export class SmartRetryCoordinator {
  constructor(plugin) {
    this.plugin = plugin
    this._retryCounts = new Map()
    this._maxRetries = 3
  }

  async initialize() { return this }

  executeWithRetry(operation, fn, options = {}) {
    const maxRetries = options.maxRetries || this._maxRetries
    const key = options.key || operation
    const currentCount = this._retryCounts.get(key) || 0
    if (currentCount >= maxRetries) {
      this._logRetryLimit(key, maxRetries)
      return null
    }
    try {
      const result = fn()
      this._retryCounts.set(key, 0)
      return result
    } catch (error) {
      const newCount = currentCount + 1
      this._retryCounts.set(key, newCount)
      const severity = this._getSeverity(newCount, maxRetries)
      if (newCount >= maxRetries) {
        this._logRetryLimit(key, maxRetries)
        return null
      }
      if (severity === 'escalate') {
        return this.executeWithRetry(operation, fn, { ...options, maxRetries: 1 })
      }
      return null
    }
  }

  async executeWithRetryAsync(operation, fn, options = {}) {
    const maxRetries = options.maxRetries || this._maxRetries
    const key = options.key || operation
    const currentCount = this._retryCounts.get(key) || 0
    if (currentCount >= maxRetries) {
      this._logRetryLimit(key, maxRetries)
      return null
    }
    try {
      const result = await fn()
      this._retryCounts.set(key, 0)
      return result
    } catch (error) {
      const newCount = currentCount + 1
      this._retryCounts.set(key, newCount)
      if (newCount >= maxRetries) {
        this._logRetryLimit(key, maxRetries)
        return null
      }
      if (this._getSeverity(newCount, maxRetries) === 'escalate') {
        return this.executeWithRetryAsync(operation, fn, { ...options, maxRetries: 1 })
      }
      return null
    }
  }

  _getSeverity(count, max) {
    if (count >= max) return 'exhausted'
    if (count >= Math.ceil(max / 2)) return 'escalate'
    return 'normal'
  }

  _logRetryLimit(key, max) {
    if (typeof this.plugin._log === 'function') {
      this.plugin._log('warn', `Retry limit reached for ${key} (max: ${max})`)
    }
  }

  resetCounts() { this._retryCounts.clear() }

  getRetryCount(key) { return this._retryCounts.get(key) || 0 }

  destroy() { this._retryCounts.clear() }
}