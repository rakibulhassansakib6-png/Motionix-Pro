const EventEmitter = require('events');

class BaseAdapter extends EventEmitter {
  constructor(config = {}) {
    super();
    this.config = config;
    this.state = 'idle';
    this.cooldownUntil = 0;
    this.consecutiveErrors = 0;
    this.requestCount = 0;
    this.lastRequestTime = 0;
  }

  async initialize() {
    this.state = 'initializing';
    await this.onInit();
    this.state = 'ready';
    this.emit('ready');
  }

  async onInit() {}

  async fetch(params) {
    if (!this.canRequest()) {
      throw new Error('Adapter in cooldown');
    }
    this.state = 'fetching';
    this.requestCount++;
    this.lastRequestTime = Date.now();
    try {
      const result = await this.onFetch(params);
      this.consecutiveErrors = 0;
      this.emit('fetch', params);
      return result;
    } catch (err) {
      this.consecutiveErrors++;
      this.emit('error', err);
      throw err;
    } finally {
      this.state = 'ready';
    }
  }

  async onFetch(params) {
    throw new Error('Subclass must implement onFetch');
  }

  canRequest() {
    return Date.now() >= this.cooldownUntil;
  }

  applyCooldown(ms) {
    this.cooldownUntil = Date.now() + ms;
  }

  getBackoff() {
    return Math.min(1000 * Math.pow(2, this.consecutiveErrors), 60000);
  }

  async paginate(query, onPage) {
    let cursor = null;
    let hasMore = true;
    while (hasMore) {
      const page = await this.fetch({ ...query, cursor });
      if (onPage(page) === false) break;
      cursor = page.nextCursor;
      hasMore = page.hasMore === true && cursor != null;
    }
  }

  toNormalized(raw) {
    return {
      source: this.constructor.name,
      externalId: raw.id || raw.externalId,
      title: raw.title || '',
      description: raw.description || '',
      url: raw.url || '',
      author: raw.author || null,
      images: (raw.images || []).slice(0, 20),
      tags: raw.tags || [],
      metadata: raw.metadata || {},
      fetchedAt: new Date().toISOString()
    };
  }

  async destroy() {
    this.state = 'destroyed';
    this.removeAllListeners();
  }

  getState() {
    return {
      state: this.state,
      requestCount: this.requestCount,
      consecutiveErrors: this.consecutiveErrors,
      cooldownRemaining: Math.max(0, this.cooldownUntil - Date.now())
    };
  }
}

module.exports = BaseAdapter;
