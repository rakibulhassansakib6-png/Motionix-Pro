class ThrottleController {
  constructor(opts = {}) {
    this.maxRequests = opts.maxRequests || 60;
    this.windowMs = opts.windowMs || 60000;
    this.tokens = this.maxRequests;
    this.lastRefill = Date.now();
    this.coolDownMultiplier = 1;
  }

  async acquire(count = 1) {
    this.refill();
    while (this.tokens < count) {
      const wait = this.timeUntilNextToken();
      await sleep(Math.min(wait, 5000));
      this.refill();
    }
    this.tokens -= count;
  }

  refill() {
    const now = Date.now();
    const elapsed = now - this.lastRefill;
    const tokensToAdd = (elapsed / this.windowMs) * this.maxRequests;
    this.tokens = Math.min(this.maxRequests, this.tokens + tokensToAdd);
    this.lastRefill = now;
  }

  timeUntilNextToken() {
    if (this.tokens >= 1) return 0;
    const tokensNeeded = 1 - this.tokens;
    return Math.ceil((tokensNeeded / this.maxRequests) * this.windowMs);
  }

  onSuccess() {
    this.coolDownMultiplier = Math.max(0.5, this.coolDownMultiplier * 0.9);
  }

  onError() {
    this.coolDownMultiplier = Math.min(8, this.coolDownMultiplier * 2);
  }

  get effectiveMaxRequests() {
    return Math.max(1, Math.floor(this.maxRequests / this.coolDownMultiplier));
  }

  updateFromProvider(headers = {}) {
    const remaining = headers['x-ratelimit-remaining'];
    const reset = headers['x-ratelimit-reset'];
    if (remaining !== undefined) {
      this.tokens = Math.min(this.tokens, parseInt(remaining, 10));
    }
    if (reset !== undefined) {
      const resetMs = parseInt(reset, 10) * 1000;
      const wait = Math.max(0, resetMs - Date.now());
      if (wait > 0) this.windowMs = wait + 1000;
    }
  }

  reset() {
    this.tokens = this.maxRequests;
    this.coolDownMultiplier = 1;
  }

  getState() {
    return {
      tokens: this.tokens,
      maxRequests: this.maxRequests,
      windowMs: this.windowMs,
      coolDownMultiplier: this.coolDownMultiplier
    };
  }
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

module.exports = ThrottleController;
