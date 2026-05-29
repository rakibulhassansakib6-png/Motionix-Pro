const fs = require('fs');
const path = require('path');

class CrawlMetricsCollector {
  constructor(opts = {}) {
    this.basePath = opts.metricsPath || './data/metrics';
    this.sessions = new Map();
    this.global = {
      sessionsStarted: 0,
      sessionsCompleted: 0,
      sessionsFailed: 0,
      totalFetched: 0,
      totalDuplicates: 0,
      totalErrors: 0,
      totalPages: 0,
      startTime: Date.now(),
      lastActivity: Date.now()
    };
    this.providerMetrics = new Map();
    this._flushTimer = null;
  }

  startSession(sessionId, provider) {
    const session = {
      id: sessionId,
      provider,
      startedAt: Date.now(),
      completedAt: null,
      fetched: 0,
      duplicates: 0,
      errors: 0,
      pages: 0,
      failed: false
    };
    this.sessions.set(sessionId, session);
    this.global.sessionsStarted++;
    this.global.lastActivity = Date.now();
    this._ensureProvider(provider);
  }

  endSession(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) return;
    session.completedAt = Date.now();
    if (!session.failed) this.global.sessionsCompleted++;
    this.global.lastActivity = Date.now();
  }

  recordFetch(sessionId) {
    const session = this.sessions.get(sessionId);
    if (session) session.fetched++;
    this.global.totalFetched++;
  }

  recordDuplicate(sessionId) {
    const session = this.sessions.get(sessionId);
    if (session) session.duplicates++;
    this.global.totalDuplicates++;
  }

  recordError(sessionId) {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.errors++;
      session.failed = true;
    }
    this.global.totalErrors++;
    this.global.sessionsFailed++;
  }

  recordPage(sessionId) {
    const session = this.sessions.get(sessionId);
    if (session) session.pages++;
    this.global.totalPages++;
  }

  _ensureProvider(provider) {
    if (!this.providerMetrics.has(provider)) {
      this.providerMetrics.set(provider, {
        fetched: 0,
        duplicates: 0,
        errors: 0,
        pages: 0,
        sessions: 0
      });
    }
    this.providerMetrics.get(provider).sessions++;
  }

  summary() {
    return {
      global: { ...this.global, uptime: Date.now() - this.global.startTime },
      providers: Object.fromEntries(this.providerMetrics),
      activeSessions: [...this.sessions.values()].filter(s => !s.completedAt).length
    };
  }

  getSessionMetrics(sessionId) {
    return this.sessions.get(sessionId) || null;
  }

  async snapshot() {
    if (!fs.existsSync(this.basePath)) fs.mkdirSync(this.basePath, { recursive: true });
    const filePath = path.join(this.basePath, `metrics_${Date.now()}.json`);
    fs.writeFileSync(filePath, JSON.stringify(this.summary(), null, 2));
  }

  async destroy() {
    await this.snapshot();
    this.sessions.clear();
    this.providerMetrics.clear();
  }
}

module.exports = CrawlMetricsCollector;
