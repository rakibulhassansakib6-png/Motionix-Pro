const fs = require('fs');
const path = require('path');
const IncrementalSyncState = require('./IncrementalSyncState');
const ProviderHealthTracker = require('../adapters/ProviderHealthTracker');
const AdaptiveRetryManager = require('../queue/AdaptiveRetryManager');

class CrawlSessionManager {
  constructor(opts = {}) {
    this.sessions = new Map();
    this.basePath = opts.sessionPath || './data/sessions';
    this.sync = new IncrementalSyncState(opts);
    this.health = new ProviderHealthTracker(opts);
    this.retry = new AdaptiveRetryManager(opts);
  }

  async create(provider, query, opts = {}) {
    const id = `session_${provider}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const lastSync = this.sync.getLastSync(provider);
    const session = {
      id,
      provider,
      query: { ...query, since: lastSync || query.since },
      cursor: null,
      stats: { pages: 0, fetched: 0, skipped: 0, errors: 0 },
      state: 'active',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      maxPages: opts.maxPages || 200,
      maxItems: opts.maxItems || 2000
    };
    this.sessions.set(id, session);
    await this.sync.beginSession(provider, id);
    return new CrawlSession(session, this);
  }

  async resume(sessionId) {
    const filePath = path.join(this.basePath, `${sessionId}.json`);
    if (!fs.existsSync(filePath)) return null;
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const session = {
      ...raw,
      state: 'resumed',
      updatedAt: Date.now()
    };
    this.sessions.set(sessionId, session);
    return new CrawlSession(session, this);
  }

  async save(session) {
    if (!fs.existsSync(this.basePath)) fs.mkdirSync(this.basePath, { recursive: true });
    const filePath = path.join(this.basePath, `${session.id}.json`);
    const data = session.toJSON ? session.toJSON() : session;
    data.updatedAt = Date.now();
    fs.writeFileSync(filePath, JSON.stringify(data));
  }

  async shouldPause(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) return true;
    if (session.stats.pages >= session.maxPages) return true;
    if (session.stats.fetched >= session.maxItems) return true;
    if (!this.health.isHealthy(session.provider)) return true;
    return false;
  }

  remove(sessionId) {
    this.sessions.delete(sessionId);
    const filePath = path.join(this.basePath, `${sessionId}.json`);
    try { fs.rmSync(filePath); } catch {}
  }

  getActiveSessions() {
    return [...this.sessions.values()].filter(s => s.state === 'active' || s.state === 'resumed');
  }

  listIncomplete() {
    const results = [];
    if (!fs.existsSync(this.basePath)) return results;
    const files = fs.readdirSync(this.basePath).filter(f => f.endsWith('.json'));
    for (const file of files) {
      try {
        const data = JSON.parse(fs.readFileSync(path.join(this.basePath, file), 'utf8'));
        if (data.state !== 'completed') results.push(data);
      } catch {}
    }
    return results;
  }

  getState() {
    return {
      active: this.getActiveSessions().length,
      total: this.sessions.size,
      health: this.health.getState(),
      retry: this.retry.getState()
    };
  }

  async destroy() {
    for (const session of this.sessions.values()) {
      if (session.state === 'active') {
        session.state = 'interrupted';
        await this.save(session);
      }
    }
    this.sessions.clear();
  }
}

class CrawlSession {
  constructor(data, manager) {
    this.id = data.id;
    this.provider = data.provider;
    this.query = data.query;
    this.cursor = data.cursor || null;
    this.stats = data.stats || { pages: 0, fetched: 0, skipped: 0, errors: 0 };
    this.state = data.state || 'active';
    this.createdAt = data.createdAt || Date.now();
    this.updatedAt = data.updatedAt || Date.now();
    this.maxPages = data.maxPages || 200;
    this.maxItems = data.maxItems || 2000;
    this._manager = manager;
  }

  hasNext() {
    return this.state === 'active' || this.state === 'resumed';
  }

  updateCursor(cursor) {
    this.cursor = cursor || this.cursor;
    this.updatedAt = Date.now();
  }

  markComplete() {
    this.state = 'completed';
    this.updatedAt = Date.now();
  }

  markFailed(error) {
    this.state = 'failed';
    this.stats.errors++;
    this._error = error;
    this.updatedAt = Date.now();
  }

  toJSON() {
    return {
      id: this.id,
      provider: this.provider,
      query: this.query,
      cursor: this.cursor,
      stats: this.stats,
      state: this.state,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      maxPages: this.maxPages,
      maxItems: this.maxItems
    };
  }

  getState() {
    return { ...this.toJSON(), progress: this.stats.pages > 0 ? Math.min(100, (this.stats.pages / this.maxPages) * 100) : 0 };
  }
}

module.exports = CrawlSessionManager;
