const CrawlQueueManager = require('./CrawlQueueManager');
const ThrottleController = require('./ThrottleController');

class RequestScheduler {
  constructor(opts = {}) {
    this.concurrency = opts.concurrency || 3;
    this.providerThrottles = new Map();
    this.throttle = new ThrottleController(opts);
    this.queue = new CrawlQueueManager(opts);
    this.active = 0;
    this.running = false;
  }

  registerProvider(name, cooldownMs = 1000) {
    this.providerThrottles.set(name, { lastCall: 0, cooldownMs });
  }

  async schedule(provider, task) {
    this.queue.enqueue({ provider, task });
    if (!this.running) this.start();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.processLoop();
  }

  stop() {
    this.running = false;
  }

  async processLoop() {
    while (this.running) {
      if (this.active >= this.concurrency) {
        await sleep(50);
        continue;
      }
      const item = this.queue.dequeue();
      if (!item) {
        if (this.queue.isFinished()) this.stop();
        else await sleep(100);
        continue;
      }
      this.executeTask(item);
    }
  }

  async executeTask(item) {
    this.active++;
    const throttle = this.providerThrottles.get(item.provider);
    if (throttle) {
      const elapsed = Date.now() - throttle.lastCall;
      if (elapsed < throttle.cooldownMs) {
        await sleep(throttle.cooldownMs - elapsed);
      }
      throttle.lastCall = Date.now();
    }
    try {
      await item.task();
      this.queue.complete(item);
    } catch (err) {
      this.queue.fail(item, err);
    } finally {
      this.active--;
    }
  }

  retryFailed() {
    const count = this.queue.retryFailed();
    if (count > 0 && !this.running) this.start();
    return count;
  }

  getStats() {
    return {
      active: this.active,
      concurrency: this.concurrency,
      ...this.queue.toJSON()
    };
  }

  saveState(filePath) {
    this.queue.saveSnapshot(filePath);
  }

  loadState(filePath) {
    return this.queue.loadSnapshot(filePath);
  }
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

module.exports = RequestScheduler;
