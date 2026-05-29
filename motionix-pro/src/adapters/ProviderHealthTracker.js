class ProviderHealthTracker {
  constructor(opts = {}) {
    this.cooldownBase = opts.cooldownBase || 5000;
    this.cooldownMax = opts.cooldownMax || 300000;
    this.successWindow = opts.successWindow || 60000;
    this.providers = new Map();
  }

  register(name) {
    this.providers.set(name, {
      healthy: true,
      consecutiveErrors: 0,
      consecutiveSuccesses: 0,
      totalRequests: 0,
      totalErrors: 0,
      totalSuccesses: 0,
      avgLatency: 0,
      cooldownUntil: 0,
      lastErrorTime: 0,
      lastSuccessTime: 0,
      errorRate: 0
    });
  }

  isHealthy(name) {
    const p = this.providers.get(name);
    if (!p) return true;
    if (p.cooldownUntil > Date.now()) return false;
    if (p.consecutiveErrors >= 5) return false;
    if (p.errorRate > 0.5 && p.totalRequests > 10) return false;
    return true;
  }

  getCooldown(name) {
    const p = this.providers.get(name);
    if (!p) return 0;
    return Math.max(0, p.cooldownUntil - Date.now());
  }

  recordSuccess(name, latency) {
    const p = this.providers.get(name);
    if (!p) return;
    p.consecutiveErrors = 0;
    p.consecutiveSuccesses++;
    p.totalSuccesses++;
    p.totalRequests++;
    p.lastSuccessTime = Date.now();
    p.avgLatency = p.avgLatency === 0 ? latency : (p.avgLatency * 0.9 + latency * 0.1);
    p.errorRate = p.totalErrors / p.totalRequests;
    if (p.consecutiveSuccesses >= 3) {
      p.cooldownUntil = 0;
    }
  }

  recordError(name) {
    const p = this.providers.get(name);
    if (!p) return;
    p.consecutiveErrors++;
    p.consecutiveSuccesses = 0;
    p.totalErrors++;
    p.totalRequests++;
    p.lastErrorTime = Date.now();
    p.errorRate = p.totalErrors / p.totalRequests;
    if (p.consecutiveErrors >= 2) {
      const backoff = Math.min(
        this.cooldownMax,
        this.cooldownBase * Math.pow(2, p.consecutiveErrors - 2)
      );
      p.cooldownUntil = Date.now() + backoff;
    }
  }

  recordRateLimit(name, retryAfter) {
    const p = this.providers.get(name);
    if (!p) return;
    p.consecutiveErrors++;
    p.totalErrors++;
    p.totalRequests++;
    p.errorRate = p.totalErrors / p.totalRequests;
    const wait = retryAfter ? retryAfter * 1000 : this.cooldownBase * 4;
    p.cooldownUntil = Date.now() + Math.min(wait, this.cooldownMax);
  }

  getRecoveryEstimate(name) {
    const p = this.providers.get(name);
    if (!p) return 0;
    if (p.cooldownUntil <= Date.now()) return 0;
    return p.cooldownUntil - Date.now();
  }

  getState() {
    const state = {};
    for (const [name, p] of this.providers) {
      state[name] = {
        healthy: this.isHealthy(name),
        consecutiveErrors: p.consecutiveErrors,
        totalRequests: p.totalRequests,
        errorRate: p.errorRate,
        avgLatency: Math.round(p.avgLatency),
        cooldownRemaining: this.getCooldown(name),
        recoveryEstimate: this.getRecoveryEstimate(name)
      };
    }
    return state;
  }
}

module.exports = ProviderHealthTracker;
