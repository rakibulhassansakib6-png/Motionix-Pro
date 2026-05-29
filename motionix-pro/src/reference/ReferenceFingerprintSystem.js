const crypto = require('crypto');

class ReferenceFingerprintSystem {
  constructor(opts = {}) {
    this.fields = opts.fingerprintFields || ['id', 'url', 'title', 'source'];
    this.similarityThreshold = opts.similarityThreshold || 0.85;
    this.fingerprintCache = new Map();
    this.maxCacheSize = opts.fingerprintCacheSize || 50000;
  }

  compute(ref) {
    const parts = [];
    for (const field of this.fields) {
      const val = this._resolveNested(ref, field);
      if (val != null && val !== '') parts.push(String(val).trim().toLowerCase());
    }
    const raw = parts.join('|');
    const fp = crypto.createHash('sha256').update(raw).digest('hex');
    if (this.fingerprintCache.size >= this.maxCacheSize) {
      const firstKey = this.fingerprintCache.keys().next().value;
      this.fingerprintCache.delete(firstKey);
    }
    this.fingerprintCache.set(fp, Date.now());
    return fp;
  }

  computeBatch(refs) {
    return refs.map(r => ({
      ref: r,
      fingerprint: this.compute(r),
      id: r.id || r.externalId
    }));
  }

  contentHash(ref) {
    const text = [
      ref.title || '',
      ref.description || '',
      (ref.author?.name || ''),
      (ref.images?.[0]?.url || '')
    ].join('|').toLowerCase().replace(/\s+/g, ' ');
    return crypto.createHash('md5').update(text).digest('hex');
  }

  urlFingerprint(url) {
    if (!url) return '';
    const normalized = url
      .replace(/^https?:\/\//, '')
      .replace(/\/$/, '')
      .replace(/www\./, '')
      .toLowerCase();
    return crypto.createHash('md5').update(normalized).digest('hex');
  }

  compare(fp1, fp2) {
    if (fp1 === fp2) return 1.0;
    const minLen = Math.min(fp1.length, fp2.length);
    let matches = 0;
    for (let i = 0; i < minLen; i++) {
      if (fp1[i] === fp2[i]) matches++;
    }
    return matches / Math.max(fp1.length, fp2.length);
  }

  findSimilar(target, candidates, threshold) {
    const tFp = typeof target === 'string' ? target : this.compute(target);
    const t = threshold || this.similarityThreshold;
    const results = [];
    for (const candidate of candidates) {
      const cFp = typeof candidate === 'string' ? candidate : this.compute(candidate);
      const sim = this.compare(tFp, cFp);
      if (sim >= t) results.push({ fingerprint: cFp, similarity: sim, ref: candidate });
    }
    return results.sort((a, b) => b.similarity - a.similarity);
  }

  isSeen(fp) {
    return this.fingerprintCache.has(fp);
  }

  clear() {
    this.fingerprintCache.clear();
  }

  _resolveNested(obj, path) {
    const parts = path.split('.');
    let current = obj;
    for (const part of parts) {
      if (current == null) return undefined;
      current = current[part];
    }
    return current;
  }

  getState() {
    return {
      cacheSize: this.fingerprintCache.size,
      maxCacheSize: this.maxCacheSize,
      fingerprintFields: this.fields,
      similarityThreshold: this.similarityThreshold
    };
  }
}

module.exports = ReferenceFingerprintSystem;
