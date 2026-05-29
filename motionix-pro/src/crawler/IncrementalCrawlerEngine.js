const EventEmitter = require('events');
const CrawlSessionManager = require('./CrawlSessionManager');
const SmartReferenceFetcher = require('./SmartReferenceFetcher');
const DeduplicationEngine = require('../reference/DeduplicationEngine');
const StreamedResultWriter = require('../utils/StreamedResultWriter');
const CrawlMetricsCollector = require('./CrawlMetricsCollector');

class IncrementalCrawlerEngine extends EventEmitter {
  constructor(opts = {}) {
    super();
    this.sessions = new CrawlSessionManager(opts);
    this.fetcher = new SmartReferenceFetcher(opts);
    this.dedup = new DeduplicationEngine(opts);
    this.writer = new StreamedResultWriter(opts);
    this.metrics = new CrawlMetricsCollector(opts);
    this.running = false;
    this.storage = opts.storage;
    this.concurrency = opts.concurrency || 2;
    this.activeJobs = new Map();
  }

  async startSession(provider, query, opts = {}) {
    const session = await this.sessions.create(provider, query, opts);
    this.emit('session:start', session.getState());
    this._processSession(session);
    return session;
  }

  async resumeSession(sessionId) {
    const session = await this.sessions.resume(sessionId);
    if (!session) return null;
    this.emit('session:resume', session.getState());
    this._processSession(session);
    return session;
  }

  async _processSession(session) {
    this.running = true;
    this.activeJobs.set(session.id, session);
    this.metrics.startSession(session.id, session.provider);
    try {
      while (session.hasNext() && this.running) {
        if (await this.sessions.shouldPause(session.id)) {
          await this.sessions.save(session);
          this.emit('session:paused', session.getState());
          break;
        }
        const page = await this.fetcher.fetchPage(session);
        if (!page || !page.items || page.items.length === 0) {
          session.markComplete();
          break;
        }
        const seen = new Set();
        for (const raw of page.items) {
          const fp = this.dedup.fingerprint(raw, session.provider);
          if (seen.has(fp)) continue;
          seen.add(fp);
          if (await this.dedup.isDuplicate(fp)) {
            this.metrics.recordDuplicate(session.id);
            session.stats.skipped++;
            continue;
          }
          const normalized = this.fetcher.normalize(raw, session.provider);
          this.dedup.markProcessed(fp, normalized.id);
          await this.writer.write(normalized);
          this.metrics.recordFetch(session.id);
          session.stats.fetched++;
        }
        session.updateCursor(page.nextCursor);
        session.stats.pages++;
        this.emit('session:progress', session.getState());
        if (session.stats.pages % 5 === 0) {
          await this.sessions.save(session);
        }
      }
      session.markComplete();
      await this.sessions.save(session);
      this.metrics.endSession(session.id);
      this.emit('session:complete', session.getState());
    } catch (err) {
      session.markFailed(err.message);
      await this.sessions.save(session);
      this.metrics.recordError(session.id);
      this.emit('session:error', { sessionId: session.id, error: err.message });
    } finally {
      this.activeJobs.delete(session.id);
      await this.writer.flush();
      if (this.activeJobs.size === 0) this.running = false;
    }
  }

  async pauseAll() {
    this.running = false;
    for (const [id, session] of this.activeJobs) {
      await this.sessions.save(session);
    }
    this.emit('all:paused');
  }

  async stop() {
    this.running = false;
    for (const [id, session] of this.activeJobs) {
      await this.sessions.save(session);
      this.activeJobs.delete(id);
    }
    await this.writer.flush();
    this.emit('all:stopped');
  }

  getState() {
    return {
      running: this.running,
      activeSessions: this.activeJobs.size,
      metrics: this.metrics.summary(),
      sessions: this.sessions.getState()
    };
  }

  async destroy() {
    await this.stop();
    this.removeAllListeners();
  }
}

module.exports = IncrementalCrawlerEngine;
