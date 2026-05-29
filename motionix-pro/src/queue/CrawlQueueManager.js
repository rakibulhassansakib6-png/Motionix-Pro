const path = require('path');
const fs = require('fs');

class CrawlQueueManager {
  constructor(opts = {}) {
    this.maxSize = opts.maxSize || 50000;
    this.storagePath = opts.storagePath;
    this.queue = [];
    this.processing = new Set();
    this.completed = new Set();
    this.failed = new Map();
    this.drained = false;
  }

  enqueue(items) {
    const batch = Array.isArray(items) ? items : [items];
    let added = 0;
    for (const item of batch) {
      const key = this.itemKey(item);
      if (this.completed.has(key)) continue;
      if (this.failed.has(key)) continue;
      if (this.processing.has(key)) continue;
      if (this.queue.length >= this.maxSize) break;
      this.queue.push(item);
      added++;
    }
    return added;
  }

  dequeue() {
    if (this.queue.length === 0) return null;
    const item = this.queue.shift();
    const key = this.itemKey(item);
    this.processing.add(key);
    return item;
  }

  complete(item) {
    const key = this.itemKey(item);
    this.processing.delete(key);
    this.completed.add(key);
  }

  fail(item, error) {
    const key = this.itemKey(item);
    this.processing.delete(key);
    this.failed.set(key, { item, error: error.message, time: Date.now() });
  }

  retryFailed() {
    const retries = [];
    this.failed.forEach((entry, key) => {
      this.failed.delete(key);
      retries.push(entry.item);
    });
    return this.enqueue(retries);
  }

  itemKey(item) {
    return item.id || item.url || JSON.stringify(item);
  }

  get size() {
    return this.queue.length;
  }

  get pending() {
    return this.queue.length;
  }

  get inProgress() {
    return this.processing.size;
  }

  get done() {
    return this.completed.size;
  }

  get failedCount() {
    return this.failed.size;
  }

  isFinished() {
    return this.queue.length === 0 && this.processing.size === 0;
  }

  toJSON() {
    return {
      pending: this.queue.length,
      processing: this.processing.size,
      completed: this.completed.size,
      failed: this.failed.size,
      drained: this.drained
    };
  }

  saveSnapshot(filePath) {
    const snapshot = {
      pending: this.queue.slice(0, 1000),
      completed: [...this.completed],
      failed: [...this.failed.entries()],
      drained: this.drained
    };
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(snapshot));
  }

  loadSnapshot(filePath) {
    if (!fs.existsSync(filePath)) return false;
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    this.queue = data.pending || [];
    this.completed = new Set(data.completed || []);
    this.failed = new Map(data.failed || []);
    this.drained = data.drained || false;
    return true;
  }

  clear() {
    this.queue = [];
    this.processing.clear();
    this.completed.clear();
    this.failed.clear();
    this.drained = false;
  }
}

module.exports = CrawlQueueManager;
