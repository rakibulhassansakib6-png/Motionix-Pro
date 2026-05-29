const IncrementalVectorIndex = require('./IncrementalVectorIndex');
const LightweightEmbeddingEngine = require('./LightweightEmbeddingEngine');

class SimilarReferenceRetrieval {
  constructor(opts = {}) {
    this.vectorIndex = new IncrementalVectorIndex(opts);
    this.embedder = new LightweightEmbeddingEngine(opts);
    this.retrievalCache = new Map();
    this.maxCacheSize = opts.retrievalCacheSize || 2000;
  }

  async initialize() {
    await this.vectorIndex.initialize();
  }

  async index(ref) {
    const vector = this.embedder.embedRef(ref);
    await this.vectorIndex.insert(ref.id, vector, {
      source: ref.source,
      tags: ref.tags,
      styles: ref.styles,
      author: ref.author?.name
    });
  }

  async indexBatch(refs) {
    let count = 0;
    for (const ref of refs) {
      await this.index(ref);
      count++;
      if (count % 20 === 0) await new Promise(r => setImmediate(r));
    }
    return count;
  }

  async findByText(text, k = 10) {
    const queryVector = this.embedder.embed(text);
    return this._search(queryVector, k);
  }

  async findByRef(ref, k = 10) {
    const queryVector = this.embedder.embedRef(ref);
    return this._search(queryVector, k);
  }

  async findByVisual(visualFeatures, k = 10) {
    const queryVector = this.embedder.embedVisual(visualFeatures);
    return this._search(queryVector, k);
  }

  async findByVector(vector, k = 10) {
    return this._search(vector, k);
  }

  async findByTextWithFilter(text, filterFn, k = 10) {
    const queryVector = this.embedder.embed(text);
    const results = this.vectorIndex.searchWithFilter(queryVector, filterFn, k);
    return this._formatResults(results);
  }

  async findBySource(text, source, k = 10) {
    return this.findByTextWithFilter(text, meta => meta.source === source, k);
  }

  async findByTags(text, tags, k = 10) {
    const tagSet = new Set(tags.map(t => t.toLowerCase()));
    return this.findByTextWithFilter(text, meta => {
      return (meta.tags || []).some(t => tagSet.has(t.toLowerCase()));
    }, k);
  }

  async _search(queryVector, k) {
    const cacheKey = this._cacheKey(queryVector, k);
    const cached = this.retrievalCache.get(cacheKey);
    if (cached) return cached;
    const results = this.vectorIndex.search(queryVector, k);
    const formatted = this._formatResults(results);
    if (this.retrievalCache.size < this.maxCacheSize) {
      this.retrievalCache.set(cacheKey, formatted);
    }
    return formatted;
  }

  _formatResults(results) {
    return results.map(r => ({
      id: r.metadata?.id,
      source: r.metadata?.source,
      similarity: r.similarity,
      metadata: r.metadata,
      index: r.index
    }));
  }

  _cacheKey(vector, k) {
    return vector.slice(0, 8).map(v => v.toFixed(4)).join(',') + `:k=${k}`;
  }

  count() {
    return this.vectorIndex.count();
  }

  async consolidate() {
    await this.vectorIndex.consolidate();
  }

  clearCache() {
    this.retrievalCache.clear();
  }

  getState() {
    return {
      indexed: this.vectorIndex.count(),
      dimension: this.vectorIndex.dimension,
      embedder: this.embedder.getState(),
      cacheSize: this.retrievalCache.size
    };
  }

  async destroy() {
    this.clearCache();
    await this.vectorIndex.destroy();
  }
}

module.exports = SimilarReferenceRetrieval;
