const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');

class CrawlJob extends EventEmitter {
  constructor(opts = {}) {
    super();
    this.id = opts.id || `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    this.provider = opts.provider;
    this.query = opts.query;
    this.state = 'pending';
    this.results = [];
    this.errorCount = 0;
    this.maxErrors = opts.maxErrors || 10;
    this.createdAt = Date.now();
    this.updatedAt = Date.now();
    this.checkpointPath = opts.checkpointPath || './data/checkpoints';
    this.batchSize = opts.batchSize || 50;
    this.maxResults = opts.maxResults || 500;
    this.progress = { total: 0, saved: 0, failed: 0, pages: 0 };
  }

  async run(adapter, storage) {
    this.state = 'running';
    this.emit('start', this);
    try {
      let cursor = null;
      let hasMore = true;
      while (hasMore && this.progress.total < this.maxResults) {
        if (this.errorCount >= this.maxErrors) {
          this.state = 'failed';
          this.emit('failed', this);
          return this;
        }
        try {
          const page = await adapter.fetch({ query: this.query, cursor });
          if (page && page.items) {
            const batch = page.items.slice(0, this.batchSize);
            await storage.storeBatch(batch);
            this.progress.saved += batch.length;
            this.progress.total += page.items.length;
            this.results.push(...batch);
          }
          this.progress.pages++;
          cursor = page?.nextCursor;
          hasMore = page?.hasMore === true && cursor != null;
          this.updatedAt = Date.now();
          if (this.progress.pages % 5 === 0) await this.checkpoint();
          this.emit('progress', this.progress);
        } catch (err) {
          this.errorCount++;
          this.progress.failed++;
          this.emit('error', err);
          if (adapter.getBackoff) {
            await sleep(adapter.getBackoff());
          }
        }
      }
      this.state = this.errorCount > 0 ? 'completed_with_errors' : 'completed';
      await this.checkpoint();
      this.emit('complete', this);
    } catch (err) {
      this.state = 'failed';
      this.emit('error', err);
      this.emit('failed', this);
    }
    return this;
  }

  async checkpoint() {
    if (!fs.existsSync(this.checkpointPath)) fs.mkdirSync(this.checkpointPath, { recursive: true });
    const filePath = path.join(this.checkpointPath, `${this.id}.json`);
    const snapshot = this.toJSON();
    fs.writeFileSync(filePath, JSON.stringify(snapshot, null, 2));
  }

  static async resume(id, checkpointPath, adapter, storage) {
    const filePath = path.join(checkpointPath, `${id}.json`);
    if (!fs.existsSync(filePath)) return null;
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const job = new CrawlJob({
      id: raw.id,
      provider: raw.provider,
      query: raw.query,
      checkpointPath: raw.checkpointPath,
      batchSize: raw.batchSize,
      maxResults: raw.maxResults
    });
    job.progress = raw.progress;
    job.state = 'resumed';
    job.updatedAt = Date.now();
    job.emit('resumed', job);
    return job;
  }

  toJSON() {
    return {
      id: this.id,
      provider: this.provider,
      query: this.query,
      state: this.state,
      progress: this.progress,
      errorCount: this.errorCount,
      maxErrors: this.maxErrors,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      checkpointPath: this.checkpointPath,
      batchSize: this.batchSize,
      maxResults: this.maxResults
    };
  }

  getState() {
    return {
      id: this.id,
      provider: this.provider,
      state: this.state,
      progress: this.progress,
      errorCount: this.errorCount
    };
  }
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

module.exports = CrawlJob;
