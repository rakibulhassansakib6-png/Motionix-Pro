class AdaptiveRetryManager {
  constructor(opts = {}) {
    this.maxRetries = opts.maxRetries || 3;
    this.baseDelay = opts.baseDelay || 1000;
    this.maxDelay = opts.maxDelay || 30000;
    this.jitterFactor = opts.jitterFactor || 0.2;
    this.retryCounts = new Map();
    this.cooldowns = new Map();
    this.providerState = new Map();
  }

  async withRetry(provider, fn) {
    let lastError;
    const providerRetries = this.retryCounts.get(provider) || 0;
    const maxAttempts = Math.min(this.maxRetries + 1, this.maxRetries + 1 + Math.floor(providerRetries / 10));
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        this._ensureProvider(provider);
        this.providerState.get(provider).lastAttempt = Date.now();
        const result = await fn();
        this._recordSuccess(provider);
        return result;
      } catch (err) {
        lastError = err;
        this._recordFailure(provider);
        if (attempt >= maxAttempts) break;
        const delay = this._computeDelay(provider, attempt, err);
        this.providerState.get(provider).nextRetryAt = Date.now() + delay;
        await sleep(delay);
      }
    }
    throw lastError;
  }

  _ensureProvider(provider) {
    if (!this.providerState.has(provider)) {
      this.providerState.set(provider, {
        consecutiveFailures: 0,
        totalFailures: 0,
        lastAttempt: 0,
        nextRetryAt: 0,
        backoffMultiplier: 1
      });
    }
  }

  _recordSuccess(provider) {
    const state = this.providerState.get(provider);
    if (state) {
      state.consecutiveFailures = 0;
      state.backoffMultiplier = Math.max(0.5, state.backoffMultiplier * 0.9);
    }
    this.retryCounts.set(provider, 0);
  }

  _recordFailure(provider) {
    const state = this.providerState.get(provider);
    if (state) {
      state.consecutiveFailures++;
      state.totalFailures++;
      state.backoffMultiplier = Math.min(8, state.backoffMultiplier * 2);
    }
    const count = (this.retryCounts.get(provider) || 0) + 1;
    this.retryCounts.set(provider, count);
  }

  _computeDelay(provider, attempt, err) {
    const state = this.providerState.get(provider);
    const multiplier = state ? state.backoffMultiplier : 1;
    const base = this.baseDelay * Math.pow(2, attempt - 1) * multiplier;
    const jitter = base * this.jitterFactor * (Math.random() * 2 - 1);
    const delay = Math.min(base + jitter, this.maxDelay);
    if (err && (err.status === 429 || err.response?.status === 429)) {
      const retryAfter = parseInt(err.headers?.['retry-after'] || err.response?.headers?.['retry-after'], 10);
      if (!isNaN(retryAfter)) return Math.max(delay, retryAfter * 1000);
    }
    return Math.max(100, delay);
  }

  getRemainingCooldown(provider) {
    const state = this.providerState.get(provider);
    if (!state || state.nextRetryAt === 0) return 0;
    return Math.max(0, state.nextRetryAt - Date.now());
  }

  canRetry(provider) {
    const state = this.providerState.get(provider);
    if (!state) return true;
    if (state.consecutiveFailures >= 10) return false;
    return Date.now() >= state.nextRetryAt;
  }

  resetProvider(provider) {
    this.providerState.delete(provider);
    this.retryCounts.set(provider, 0);
  }

  getState() {
    const state = {};
    for (const [provider, data] of this.providerState) {
      state[provider] = { ...data };
    }
    return state;
  }
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

module.exports = AdaptiveRetryManager;
