const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

class DiskCache {
  constructor(opts = {}) {
    this.basePath = opts.basePath || './data/cache';
    this.ttlMs = opts.ttlMs || 3600000;
    this.maxEntries = opts.maxEntries || 100000;
    this.currentSize = 0;
    this.index = new Map();
  }

  async initialize() {
    if (!fs.existsSync(this.basePath)) {
      fs.mkdirSync(this.basePath, { recursive: true });
    }
    this._loadIndex();
  }

  async get(key) {
    const cacheKey = this._hashKey(key);
    const meta = this.index.get(cacheKey);
    if (!meta) return null;
    if (this._isExpired(meta)) {
      this.index.delete(cacheKey);
      this._removeFile(cacheKey);
      return null;
    }
    meta.lastAccess = Date.now();
    const filePath = this._filePath(cacheKey);
    if (!fs.existsSync(filePath)) {
      this.index.delete(cacheKey);
      return null;
    }
    try {
      const raw = fs.readFileSync(filePath, 'utf8');
      return JSON.parse(raw);
    } catch {
      this.index.delete(cacheKey);
      return null;
    }
  }

  async set(key, value) {
    if (this.index.size >= this.maxEntries) this._evict();
    const cacheKey = this._hashKey(key);
    const filePath = this._filePath(cacheKey);
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(value), 'utf8');
    this.index.set(cacheKey, {
      created: Date.now(),
      lastAccess: Date.now(),
      size: Buffer.byteLength(JSON.stringify(value), 'utf8')
    });
  }

  async has(key) {
    const cacheKey = this._hashKey(key);
    const meta = this.index.get(cacheKey);
    if (!meta) return false;
    if (this._isExpired(meta)) {
      this.index.delete(cacheKey);
      return false;
    }
    return fs.existsSync(this._filePath(cacheKey));
  }

  async delete(key) {
    const cacheKey = this._hashKey(key);
    this.index.delete(cacheKey);
    this._removeFile(cacheKey);
  }

  async clear() {
    if (fs.existsSync(this.basePath)) {
      const files = fs.readdirSync(this.basePath);
      for (const file of files) {
        fs.rmSync(path.join(this.basePath, file), { recursive: true, force: true });
      }
    }
    this.index.clear();
  }

  getStats() {
    return {
      entries: this.index.size,
      maxEntries: this.maxEntries,
      ttlMs: this.ttlMs,
      basePath: this.basePath
    };
  }

  _hashKey(key) {
    return crypto.createHash('sha256').update(String(key)).digest('hex').slice(0, 16);
  }

  _filePath(cacheKey) {
    return path.join(this.basePath, `${cacheKey}.json`);
  }

  _isExpired(meta) {
    return Date.now() - meta.created > this.ttlMs;
  }

  _removeFile(cacheKey) {
    const filePath = this._filePath(cacheKey);
    try {
      if (fs.existsSync(filePath)) fs.rmSync(filePath);
    } catch {}
  }

  _evict() {
    const sorted = [...this.index.entries()].sort((a, b) => a[1].lastAccess - b[1].lastAccess);
    const toRemove = Math.ceil(this.maxEntries * 0.2);
    for (let i = 0; i < toRemove && i < sorted.length; i++) {
      this._removeFile(sorted[i][0]);
      this.index.delete(sorted[i][0]);
    }
  }

  _loadIndex() {
    if (!fs.existsSync(this.basePath)) return;
    try {
      const files = fs.readdirSync(this.basePath).filter(f => f.endsWith('.json'));
      for (const file of files) {
        const cacheKey = file.replace('.json', '');
        const filePath = path.join(this.basePath, file);
        const stat = fs.statSync(filePath);
        this.index.set(cacheKey, {
          created: stat.mtimeMs,
          lastAccess: stat.atimeMs || stat.mtimeMs,
          size: stat.size
        });
      }
    } catch {}
  }

  async destroy() {
    await this.clear();
  }
}

module.exports = DiskCache;
