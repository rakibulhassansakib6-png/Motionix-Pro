const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');

class ImageDownloadPipeline extends EventEmitter {
  constructor(opts = {}) {
    super();
    this.assetManager = opts.assetManager;
    this.concurrency = opts.downloadConcurrency || 3;
    this.timeout = opts.downloadTimeout || 30000;
    this.maxRetries = opts.downloadRetries || 2;
    this.activeDownloads = new Map();
    this.queue = [];
    this.running = false;
  }

  async enqueue(url, refId) {
    const assetId = await this.assetManager.registerImage(url, refId);
    if (this.assetManager.needsProcessing(assetId)) {
      this.queue.push({ url, assetId, refId, retries: 0 });
      this._processQueue();
    }
    return assetId;
  }

  enqueueBatch(images, refId) {
    return images.map(img => this.enqueue(img.url || img, refId));
  }

  async _processQueue() {
    if (this.running) return;
    this.running = true;
    while (this.queue.length > 0 && this.activeDownloads.size < this.concurrency) {
      const job = this.queue.shift();
      this.activeDownloads.set(job.assetId, job);
      this._download(job);
    }
    this.running = false;
  }

  async _download(job) {
    try {
      const response = await this._fetchImage(job.url, job.assetId);
      const filePath = this.assetManager.getOriginalPath(job.assetId);
      const stream = fs.createWriteStream(filePath);
      response.data.pipe(stream);
      await new Promise((resolve, reject) => {
        stream.on('finish', resolve);
        stream.on('error', reject);
      });
      const stat = fs.statSync(filePath);
      await this.assetManager.markProcessed(job.assetId, { size: stat.size });
      this.emit('downloaded', { assetId: job.assetId, url: job.url, size: stat.size });
    } catch (err) {
      if (job.retries < this.maxRetries) {
        job.retries++;
        this.queue.unshift(job);
        this.emit('retry', { assetId: job.assetId, url: job.url, attempt: job.retries });
      } else {
        await this.assetManager.markFailed(job.assetId, err.message);
        this.emit('failed', { assetId: job.assetId, url: job.url, error: err.message });
      }
    } finally {
      this.activeDownloads.delete(job.assetId);
      this._processQueue();
    }
  }

  async _fetchImage(url, assetId) {
    const http = require('http');
    const https = require('https');
    const mod = url.startsWith('https') ? https : http;
    return new Promise((resolve, reject) => {
      const req = mod.get(url, { timeout: this.timeout }, (res) => {
        if (res.statusCode >= 400) {
          reject(new Error(`HTTP ${res.statusCode}`));
          return;
        }
        resolve({ data: res, headers: res.headers });
      });
      req.on('error', reject);
      req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
    });
  }

  get activeCount() {
    return this.activeDownloads.size;
  }

  get queuedCount() {
    return this.queue.length;
  }

  getState() {
    return {
      active: this.activeCount,
      queued: this.queuedCount,
      concurrency: this.concurrency
    };
  }

  async destroy() {
    this.running = false;
    this.queue = [];
    this.activeDownloads.clear();
    this.removeAllListeners();
  }
}

module.exports = ImageDownloadPipeline;
