const fs = require('fs');
const path = require('path');

class ThumbnailGenerationLayer {
  constructor(opts = {}) {
    this.imageCache = opts.imageCache;
    this.assetManager = opts.assetManager;
    this.sizes = opts.thumbnailSizes || {
      sm: { width: 150, height: 150 },
      md: { width: 320, height: 320 },
      lg: { width: 640, height: 640 }
    };
    this.concurrency = opts.thumbConcurrency || 2;
    this.active = 0;
    this.queue = [];
    this.processingLog = new Set();
  }

  async generate(assetId) {
    if (this.processingLog.has(assetId)) return;
    this.processingLog.add(assetId);
    const srcPath = this.assetManager.getOriginalPath(assetId);
    if (!fs.existsSync(srcPath)) return false;
    const stat = fs.statSync(srcPath);
    if (stat.size === 0) return false;
    for (const [level, dims] of Object.entries(this.sizes)) {
      if (this.imageCache.has(assetId, level)) continue;
      const destPath = this.imageCache.getPath(assetId, level);
      await this._generateThumbnail(srcPath, destPath, dims);
      const destStat = fs.statSync(destPath);
      await this.imageCache.store(assetId, level, fs.readFileSync(destPath));
    }
    return true;
  }

  async generateBatch(assetIds) {
    const results = [];
    for (let i = 0; i < assetIds.length; i += this.concurrency) {
      const chunk = assetIds.slice(i, i + this.concurrency);
      const batch = await Promise.allSettled(chunk.map(id => this.generate(id)));
      results.push(...batch.map(r => r.status === 'fulfilled' ? r.value : false));
      await new Promise(r => setImmediate(r));
    }
    return results;
  }

  async _generateThumbnail(srcPath, destPath, dims) {
    try {
      const sharp = require('sharp');
      await sharp(srcPath)
        .resize(dims.width, dims.height, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 80, progressive: true })
        .toFile(destPath);
    } catch {
      await this._fallbackCopy(srcPath, destPath);
    }
  }

  async _fallbackCopy(srcPath, destPath) {
    try {
      fs.copyFileSync(srcPath, destPath);
    } catch {}
  }

  needsGeneration(assetId) {
    for (const level of Object.keys(this.sizes)) {
      if (!this.imageCache.has(assetId, level)) return true;
    }
    return false;
  }

  getPendingCount() {
    return this.queue.length;
  }

  getState() {
    return {
      sizes: Object.keys(this.sizes),
      concurrency: this.concurrency,
      processingLogSize: this.processingLog.size,
      queued: this.queue.length
    };
  }

  async destroy() {
    this.queue = [];
    this.processingLog.clear();
  }
}

module.exports = ThumbnailGenerationLayer;
