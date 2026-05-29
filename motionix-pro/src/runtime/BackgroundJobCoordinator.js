const EventEmitter = require('events');

class BackgroundJobCoordinator extends EventEmitter {
  constructor(opts = {}) {
    super();
    this.jobs = new Map();
    this.running = false;
    this.maxConcurrent = opts.maxBackgroundJobs || 3;
    this.activeCount = 0;
    this.queue = [];
  }

  start() {
    this.running = true;
    this._processQueue();
  }

  stop() {
    this.running = false;
  }

  register(id, jobFn, opts = {}) {
    this.jobs.set(id, { id, fn: jobFn, priority: opts.priority || 0, interval: opts.interval || 0, lastRun: 0, singleRun: opts.singleRun || false });
  }

  enqueue(id, payload = {}) {
    const job = this.jobs.get(id);
    if (!job) return false;
    this.queue.push({ ...job, payload, queuedAt: Date.now() });
    this.queue.sort((a, b) => b.priority - a.priority);
    if (this.running) this._processQueue();
    return true;
  }

  async run(id, payload = {}) {
    const job = this.jobs.get(id);
    if (!job) return null;
    return this._execute(job, payload);
  }

  scheduleRecurring(id, intervalMs) {
    const job = this.jobs.get(id);
    if (!job) return;
    job.interval = intervalMs;
    const tick = async () => {
      if (!this.running) return;
      try { await this.run(id); } catch {}
      if (this.running && job.interval > 0) setTimeout(tick, job.interval);
    };
    setTimeout(tick, intervalMs);
  }

  async _processQueue() {
    while (this.running && this.queue.length > 0 && this.activeCount < this.maxConcurrent) {
      const job = this.queue.shift();
      if (!job) continue;
      this._execute(job, job.payload).finally(() => this._processQueue());
    }
  }

  async _execute(job, payload) {
    this.activeCount++;
    this.emit('job:start', job.id);
    try {
      const result = await job.fn(payload);
      job.lastRun = Date.now();
      this.emit('job:complete', { id: job.id, result });
      return result;
    } catch (err) {
      this.emit('job:error', { id: job.id, error: err.message });
      throw err;
    } finally {
      this.activeCount--;
    }
  }

  getState() {
    return { active: this.activeCount, queued: this.queue.length, total: this.jobs.size, running: this.running };
  }

  destroy() {
    this.running = false;
    this.jobs.clear();
    this.queue = [];
    this.removeAllListeners();
  }
}

module.exports = BackgroundJobCoordinator;
