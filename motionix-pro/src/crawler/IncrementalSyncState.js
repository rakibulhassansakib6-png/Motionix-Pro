const fs = require('fs');
const path = require('path');

class IncrementalSyncState {
  constructor(opts = {}) {
    this.basePath = opts.syncStatePath || './data/sync';
    this.state = new Map();
    this._dirty = false;
    this._flushTimer = null;
  }

  async initialize() {
    if (!fs.existsSync(this.basePath)) {
      fs.mkdirSync(this.basePath, { recursive: true });
    }
    this._load();
    this._flushTimer = setInterval(() => this._flush(), 15000);
    this._flushTimer.unref();
  }

  getLastSync(provider) {
    const entry = this.state.get(provider);
    return entry ? entry.lastSyncAt : 0;
  }

  beginSession(provider, sessionId) {
    const entry = this.state.get(provider) || { sessions: [], lastSyncAt: 0, totalFetched: 0 };
    entry.sessions.push({ id: sessionId, startedAt: Date.now(), completedAt: null, items: 0 });
    this.state.set(provider, entry);
    this._dirty = true;
  }

  completeSession(provider, sessionId, itemsFetched) {
    const entry = this.state.get(provider);
    if (!entry) return;
    const session = entry.sessions.find(s => s.id === sessionId);
    if (session) {
      session.completedAt = Date.now();
      session.items = itemsFetched || 0;
    }
    if (itemsFetched > 0) {
      entry.lastSyncAt = Date.now();
      entry.totalFetched += itemsFetched;
    }
    this._dirty = true;
  }

  getPendingSessions(provider) {
    const entry = this.state.get(provider);
    if (!entry) return [];
    return entry.sessions.filter(s => !s.completedAt);
  }

  needsFullSync(provider) {
    const last = this.getLastSync(provider);
    if (last === 0) return true;
    return Date.now() - last > 86400000;
  }

  getProviderStats(provider) {
    return this.state.get(provider) || { sessions: [], lastSyncAt: 0, totalFetched: 0 };
  }

  getState() {
    const state = {};
    for (const [provider, data] of this.state) {
      state[provider] = {
        lastSyncAt: data.lastSyncAt,
        totalFetched: data.totalFetched,
        sessionCount: data.sessions.length,
        pendingSessions: data.sessions.filter(s => !s.completedAt).length
      };
    }
    return state;
  }

  _load() {
    const filePath = path.join(this.basePath, 'sync_state.json');
    if (!fs.existsSync(filePath)) return;
    try {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      for (const [provider, entry] of Object.entries(data)) {
        this.state.set(provider, entry);
      }
    } catch {}
  }

  _flush() {
    if (!this._dirty) return;
    if (!fs.existsSync(this.basePath)) fs.mkdirSync(this.basePath, { recursive: true });
    const data = {};
    for (const [provider, entry] of this.state) {
      data[provider] = entry;
    }
    fs.writeFileSync(path.join(this.basePath, 'sync_state.json'), JSON.stringify(data));
    this._dirty = false;
  }

  async destroy() {
    if (this._flushTimer) clearInterval(this._flushTimer);
    this._flush();
    this.state.clear();
  }
}

module.exports = IncrementalSyncState;
