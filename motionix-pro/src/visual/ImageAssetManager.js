const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

class ImageAssetManager {
  constructor(opts = {}) {
    this.basePath = opts.imagePath || './data/images';
    this.maxDiskBytes = opts.maxDiskBytes || 2147483648;
    this.thumbPath = path.join(this.basePath, 'thumbs');
    this.originalPath = path.join(this.basePath, 'originals');
    this.manifest = new Map();
    this.currentDiskUsage = 0;
  }

  async initialize() {
    for (const dir of [this.basePath, this.thumbPath, this.originalPath]) {
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    }
    this._loadManifest();
  }

  async registerImage(url, refId) {
    const assetId = this._assetId(url);
    const existing = this.manifest.get(assetId);
    if (existing) {
      existing.refs.add(refId);
      existing.accessCount++;
      existing.lastAccess = Date.now();
      return assetId;
    }
    const entry = {
      assetId,
      url,
      refs: new Set([refId]),
      created: Date.now(),
      lastAccess: Date.now(),
      accessCount: 1,
      size: 0,
      thumbSize: 0,
      width: null,
      height: null,
      processed: false,
      error: null
    };
    this.manifest.set(assetId, entry);
    return assetId;
  }

  registerBatch(imageUrls, refId) {
    return imageUrls.map(url => this.registerImage(url, refId));
  }

  async markProcessed(assetId, metadata = {}) {
    const entry = this.manifest.get(assetId);
    if (!entry) return;
    entry.processed = true;
    entry.width = metadata.width || entry.width;
    entry.height = metadata.height || entry.height;
    entry.size = metadata.size || entry.size;
    entry.thumbSize = metadata.thumbSize || entry.thumbSize;
  }

  async markFailed(assetId, error) {
    const entry = this.manifest.get(assetId);
    if (entry) entry.error = error;
  }

  getOriginalPath(assetId) {
    return path.join(this.originalPath, `${assetId}.img`);
  }

  getThumbPath(assetId, size = 'sm') {
    return path.join(this.thumbPath, `${size}_${assetId}.jpg`);
  }

  hasAsset(assetId) {
    return this.manifest.has(assetId);
  }

  needsProcessing(assetId) {
    const entry = this.manifest.get(assetId);
    if (!entry) return true;
    if (entry.error) return true;
    return !entry.processed;
  }

  getPendingAssets() {
    return [...this.manifest.values()].filter(e => !e.processed && !e.error);
  }

  getStats() {
    const entries = [...this.manifest.values()];
    return {
      totalImages: entries.length,
      processed: entries.filter(e => e.processed).length,
      failed: entries.filter(e => e.error).length,
      pending: entries.filter(e => !e.processed && !e.error).length,
      diskUsage: this.currentDiskUsage,
      maxDiskBytes: this.maxDiskBytes
    };
  }

  async evictLRU(count = 50) {
    const sorted = [...this.manifest.values()].sort((a, b) => a.lastAccess - b.lastAccess);
    let evicted = 0;
    for (const entry of sorted) {
      if (evicted >= count) break;
      if (entry.accessCount <= 1 && entry.processed) {
        this._removeFiles(entry.assetId);
        this.manifest.delete(entry.assetId);
        evicted++;
      }
    }
    return evicted;
  }

  _assetId(url) {
    return crypto.createHash('sha256').update(url).digest('hex').slice(0, 16);
  }

  _removeFiles(assetId) {
    const files = [
      this.getOriginalPath(assetId),
      this.getThumbPath(assetId, 'sm'),
      this.getThumbPath(assetId, 'md'),
      this.getThumbPath(assetId, 'lg')
    ];
    for (const f of files) { try { fs.rmSync(f); } catch {} }
  }

  _loadManifest() {
    const filePath = path.join(this.basePath, 'manifest.json');
    if (!fs.existsSync(filePath)) return;
    try {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      for (const [id, entry] of Object.entries(data)) {
        entry.refs = new Set(entry.refs || []);
        this.manifest.set(id, entry);
      }
    } catch {}
  }

  async saveManifest() {
    const data = {};
    for (const [id, entry] of this.manifest) {
      data[id] = { ...entry, refs: [...entry.refs] };
    }
    fs.writeFileSync(path.join(this.basePath, 'manifest.json'), JSON.stringify(data));
  }

  async destroy() {
    this.manifest.clear();
  }
}

module.exports = ImageAssetManager;
