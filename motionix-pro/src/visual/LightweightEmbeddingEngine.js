const crypto = require('crypto');

class LightweightEmbeddingEngine {
  constructor(opts = {}) {
    this.dimension = opts.embeddingDimension || 128;
    this.maxTokens = opts.embedMaxTokens || 256;
    this.seed = opts.embeddingSeed || 42;
    this.cache = new Map();
    this.maxCacheSize = opts.embedCacheSize || 5000;
  }

  embed(text) {
    if (!text || typeof text !== 'string') return this._zeroVector();
    const cacheKey = crypto.createHash('md5').update(text.slice(0, 200)).digest('hex');
    if (this.cache.has(cacheKey)) return this.cache.get(cacheKey);
    const tokens = this._tokenize(text);
    const vector = new Float64Array(this.dimension);
    for (const token of tokens) {
      const hash = this._featureHash(token);
      for (let i = 0; i < hash.length; i++) {
        vector[i % this.dimension] += hash[i % hash.length];
      }
    }
    const magnitude = Math.sqrt(vector.reduce((s, v) => s + v * v, 0));
    if (magnitude > 0) {
      for (let i = 0; i < vector.length; i++) vector[i] /= magnitude;
    }
    const result = Array.from(vector);
    if (this.cache.size < this.maxCacheSize) this.cache.set(cacheKey, result);
    return result;
  }

  embedBatch(texts) {
    return texts.map(t => this.embed(t));
  }

  embedRef(ref) {
    const parts = [];
    if (ref.title) parts.push(ref.title);
    if (ref.description) parts.push(ref.description);
    if (ref.tags?.length) parts.push(ref.tags.join(' '));
    if (ref.styles?.length) parts.push(ref.styles.join(' '));
    return this.embed(parts.join(' '));
  }

  embedVisual(visualFeatures = {}) {
    const parts = [];
    if (visualFeatures.dominantColor) parts.push(visualFeatures.dominantColor.hex);
    if (visualFeatures.palette) parts.push(visualFeatures.palette.map(c => c.hex).join(' '));
    if (visualFeatures.harmony) parts.push(visualFeatures.harmony);
    if (visualFeatures.orientation) parts.push(visualFeatures.orientation);
    if (visualFeatures.aspectRatio) parts.push(String(visualFeatures.aspectRatio));
    return this.embed(parts.join(' '));
  }

  cosineSimilarity(a, b) {
    let dot = 0, magA = 0, magB = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      magA += a[i] * a[i];
      magB += b[i] * b[i];
    }
    const mag = Math.sqrt(magA) * Math.sqrt(magB);
    return mag === 0 ? 0 : dot / mag;
  }

  nearestNeighbors(queryVector, vectors, k = 10) {
    const similarities = vectors.map((v, i) => ({ index: i, similarity: this.cosineSimilarity(queryVector, v.vector || v) }));
    similarities.sort((a, b) => b.similarity - a.similarity);
    return similarities.slice(0, k);
  }

  _tokenize(text) {
    return text.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(t => t.length >= 2 && t.length <= 50)
      .slice(0, this.maxTokens);
  }

  _featureHash(token) {
    const hash = crypto.createHash('md5').update(token + this.seed).digest();
    const features = [];
    for (let i = 0; i < hash.length; i += 2) {
      features.push((hash[i] || 0) / 255 * 2 - 1);
    }
    return features;
  }

  _zeroVector() {
    return new Array(this.dimension).fill(0);
  }

  dimensionHint() {
    return this.dimension;
  }

  clearCache() {
    this.cache.clear();
  }

  getState() {
    return {
      dimension: this.dimension,
      maxTokens: this.maxTokens,
      cacheSize: this.cache.size,
      maxCacheSize: this.maxCacheSize
    };
  }
}

module.exports = LightweightEmbeddingEngine;
