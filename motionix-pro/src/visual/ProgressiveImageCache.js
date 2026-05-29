const fs = require('fs');
const path = require('path');

class ProgressiveImageCache {
  constructor(opts = {}) {
    this.basePath = opts.cachePath || './data/image_cache';
    this.maxEntries = opts.maxCacheEntries || 5000;
    this.qualityLevels = opts.qualityLevels || ['sm', 'md', 'lg'];
    this.index = new Map();
  }

  async initialize() {
    if (!fs.existsSync(this.basePath)) fs.mkdirSync(this.basePath, { recursive: true });
    for (const level of this.qualityLevels) {
      const dir = path.join(this.basePath, level);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir);
    }
    this._loadIndex();
  }

  getPath(assetId, level) {
    return path.join(this.basePath, level, `${assetId}.jpg`);
  }

  has(assetId, level = 'sm') {
    return this.index.has(`${assetId}:${level}`);
  }

  hasAny(assetId) {
    return this.qualityLevels.some(l => this.has(assetId, l));
  }

  async store(assetId, level, buffer) {
    const key = `${assetId}:${level}`;
    const filePath = this.getPath(assetId, level);
    fs.writeFileSync(filePath, buffer);
    this.index.set(key, { assetId, level, size: buffer.length, cachedAt: Date.now() });
    this._evictIfNeeded();
  }

  async get(assetId, level) {
    const key = `${assetId}:${level}`;
    if (!this.index.has(key)) return null;
    const meta = this.index.get(key);
    meta.lastAccess = Date.now();
    const filePath = this.getPath(assetId, level);
    try {
      return fs.readFileSync(filePath);
    } catch {
      this.index.delete(key);
      return null;
    }
  }

  async getStream(assetId, level) {
    const filePath = this.getPath(assetId, level);
    if (!fs.existsSync(filePath)) return null;
    return fs.createReadStream(filePath);
  }

  async remove(assetId) {
    for (const level of this.qualityLevels) {
      const key = `${assetId}:${level}`;
      this.index.delete(key);
      try { fs.rmSync(this.getPath(assetId, level)); } catch {}
    }
  }

  async clear() {
    for (const level of this.qualityLevels) {
      const dir = path.join(this.basePath, level);
      if (fs.existsSync(dir)) {
        for (const file of fs.readdirSync(dir)) {
          fs.rmSync(path.join(dir, file));
        }
      }
    }
    this.index.clear();
  }

  getStats() {
    const stats = { entries: this.index.size, maxEntries: this.maxEntries, byLevel: {} };
    for (const level of this.qualityLevels) {
      stats.byLevel[level] = [...this.index.values()].filter(e => e.level === level).length;
    }
    return stats;
  }

  _evictIfNeeded() {
    if (this.index.size <= this.maxEntries) return;
    const entries = [...this.index.values()].sort((a, b) => (a.lastAccess || 0) - (b.lastAccess || 0));
    const toRemove = Math.ceil(this.maxEntries * 0.2);
    for (let i = 0; i < toRemove && i < entries.length; i++) {
      const key = `${entries[i].assetId}:${entries[i].level}`;
      this.index.delete(key);
      try { fs.rmSync(this.getPath(entries[i].assetId, entries[i].level)); } catch {}
    }
  }

  _loadIndex() {
    for (const level of this.qualityLevels) {
      const dir = path.join(this.basePath, level);
      if (!fs.existsSync(dir)) continue;
      for (const file of fs.readdirSync(dir)) {
        if (!file.endsWith('.jpg')) continue;
        const assetId = file.replace('.jpg', '');
        const key = `${assetId}:${level}`;
        const filePath = path.join(dir, file);
        try {
          const stat = fs.statSync(filePath);
          this.index.set(key, { assetId, level, size: stat.size, cachedAt: stat.mtimeMs, lastAccess: stat.atimeMs });
        } catch {}
      }
    }
  }

  async destroy() {
    await this.clear();
  }
}

module.exports = ProgressiveImageCache;
