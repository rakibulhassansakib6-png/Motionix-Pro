const BaseAdapter = require('./BaseAdapter');

class ProviderAdapter extends BaseAdapter {
  constructor(config = {}) {
    super(config);
    this.providerName = config.providerName || 'unknown';
    this.baseUrl = config.baseUrl;
    this.apiKey = config.apiKey;
    this.concurrencyLimit = config.concurrencyLimit || 3;
    this.activeRequests = 0;
    this.rateLimitRemaining = Infinity;
    this.rateLimitReset = 0;
  }

  get provider() {
    return this.providerName;
  }

  async validateCredentials() {
    throw new Error('Subclass must implement validateCredentials');
  }

  async search(query, opts = {}) {
    return this.paginate({ query, ...opts }, opts.onPage);
  }

  async getById(id) {
    return this.fetch({ id });
  }

  handleRateLimit(headers = {}) {
    const remaining = parseInt(headers['x-ratelimit-remaining'], 10);
    const reset = parseInt(headers['x-ratelimit-reset'], 10);
    if (!isNaN(remaining)) this.rateLimitRemaining = remaining;
    if (!isNaN(reset)) this.rateLimitReset = reset * 1000;
    if (remaining === 0 && reset) {
      const waitMs = Math.max(0, reset * 1000 - Date.now());
      this.applyCooldown(waitMs);
    }
  }

  async acquireSlot() {
    while (this.activeRequests >= this.concurrencyLimit) {
      await new Promise(r => setTimeout(r, 100));
    }
    this.activeRequests++;
  }

  releaseSlot() {
    this.activeRequests = Math.max(0, this.activeRequests - 1);
  }

  async rateLimitedFetch(url, options = {}) {
    await this.acquireSlot();
    try {
      await this.waitIfNeeded();
      return await this.httpGet(url, options);
    } finally {
      this.releaseSlot();
    }
  }

  async waitIfNeeded() {
    if (this.rateLimitRemaining <= 1 && this.rateLimitReset > Date.now()) {
      const wait = this.rateLimitReset - Date.now();
      this.emit('rate-limited', { wait, provider: this.providerName });
      await new Promise(r => setTimeout(r, wait));
    }
  }

  async httpGet(url, options = {}) {
    const axios = require('axios');
    const response = await axios.get(url, {
      timeout: options.timeout || 30000,
      headers: {
        'Accept': 'application/json',
        ...options.headers
      },
      responseType: options.stream ? 'stream' : 'json'
    });
    this.handleRateLimit(response.headers);
    return response.data;
  }

  onFetch(params) {
    return this.fetchRemote(params);
  }

  async fetchRemote(params) {
    throw new Error('Subclass must implement fetchRemote');
  }
}

module.exports = ProviderAdapter;
