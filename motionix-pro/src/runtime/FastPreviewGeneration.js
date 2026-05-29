class FastPreviewGeneration {
  constructor(opts = {}) {
    this.previewCache = new Map();
    this.maxCacheSize = opts.previewCacheSize || 500;
  }

  generate(ref) {
    const preview = {
      id: ref.id,
      title: (ref.title || '').slice(0, 80),
      source: ref.source || 'unknown',
      thumbnail: this._bestThumbnail(ref),
      tagPreview: (ref.tags || []).slice(0, 5),
      stylePreview: (ref.styles || []).slice(0, 3),
      authorName: ref.author?.name || null,
      engagement: ref.stats?.likes || 0,
      freshness: this._freshnessLabel(ref),
      aspectRatio: this._aspectRatio(ref)
    };
    if (this.previewCache.size < this.maxCacheSize) this.previewCache.set(ref.id, preview);
    return preview;
  }

  generateBatch(refs) {
    return refs.map(r => this.generate(r));
  }

  getCached(id) {
    return this.previewCache.get(id) || null;
  }

  invalidate(id) {
    this.previewCache.delete(id);
  }

  _bestThumbnail(ref) {
    const images = ref.images || [];
    return images[0]?.url || images[0]?.thumb || null;
  }

  _freshnessLabel(ref) {
    if (!ref.fetchedAt && !ref.publishedAt) return 'unknown';
    const ts = new Date(ref.fetchedAt || ref.publishedAt).getTime();
    const days = (Date.now() - ts) / 86400000;
    if (days < 1) return 'today';
    if (days < 7) return 'this_week';
    if (days < 30) return 'this_month';
    return 'archived';
  }

  _aspectRatio(ref) {
    const img = (ref.images || [])[0];
    if (img && img.width && img.height) return (img.width / img.height).toFixed(2);
    return null;
  }

  getState() {
    return { cacheSize: this.previewCache.size };
  }

  destroy() { this.previewCache.clear(); }
}

module.exports = FastPreviewGeneration;
