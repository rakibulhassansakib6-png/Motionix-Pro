const EventEmitter = require('events');

class RealtimeFeedSyncEngine extends EventEmitter {
  constructor(opts = {}) {
    super();
    this.pollInterval = opts.pollInterval || 60000;
    this.providers = new Map();
    this.lastSync = new Map();
    this._pollTimer = null;
    this.running = false;
  }

  registerProvider(name, fetchFn) {
    this.providers.set(name, fetchFn);
    this.lastSync.set(name, 0);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this._poll();
    this._pollTimer = setInterval(() => this._poll(), this.pollInterval);
    this._pollTimer.unref();
  }

  stop() {
    this.running = false;
    if (this._pollTimer) clearInterval(this._pollTimer);
  }

  async syncNow(provider) {
    if (provider) return this._syncProvider(provider);
    const results = [];
    for (const name of this.providers.keys()) {
      results.push(await this._syncProvider(name));
    }
    return results;
  }

  async _poll() {
    if (!this.running) return;
    for (const name of this.providers.keys()) {
      const elapsed = Date.now() - (this.lastSync.get(name) || 0);
      if (elapsed >= this.pollInterval) {
        this._syncProvider(name).catch(() => {});
      }
    }
  }

  async _syncProvider(name) {
    const fetchFn = this.providers.get(name);
    if (!fetchFn) return null;
    this.emit('sync:start', name);
    try {
      const data = await fetchFn(this.lastSync.get(name) || 0);
      this.lastSync.set(name, Date.now());
      if (data && data.items && data.items.length > 0) {
        this.emit('sync:data', { provider: name, items: data.items, count: data.items.length });
      }
      this.emit('sync:complete', { provider: name, count: data?.items?.length || 0 });
      return data;
    } catch (err) {
      this.emit('sync:error', { provider: name, error: err.message });
      return null;
    }
  }

  getSyncLag(name) {
    const last = this.lastSync.get(name) || 0;
    return Date.now() - last;
  }

  getState() {
    const syncs = {};
    for (const [name] of this.providers) syncs[name] = { lag: this.getSyncLag(name) };
    return { running: this.running, pollInterval: this.pollInterval, providers: syncs };
  }

  destroy() {
    this.stop();
    this.providers.clear();
    this.removeAllListeners();
  }
}

module.exports = RealtimeFeedSyncEngine;
