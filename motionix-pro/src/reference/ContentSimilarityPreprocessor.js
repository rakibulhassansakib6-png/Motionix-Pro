const crypto = require('crypto');

class ContentSimilarityPreprocessor {
  constructor(opts = {}) {
    this.stopWords = new Set([
      'the','a','an','and','or','but','in','on','at','to','for','of','by',
      'with','from','is','are','was','were','be','been','being','have','has',
      'had','do','does','did','will','would','can','could','may','might',
      'this','that','these','those','it','its','it\'s','not','no','nor',
      'so','as','up','down','out','off','over','under','about','into',
      'through','during','before','after','between','some','any','each',
      'every','all','both','few','more','most','other','such','only','own'
    ]);
    this.minTokenLength = opts.minTokenLength || 3;
    this.maxFeatures = opts.maxFeatures || 200;
  }

  preprocess(ref) {
    const text = [
      ref.title || '',
      ref.description || '',
      (ref.tags || []).join(' ')
    ].join(' ').toLowerCase();
    const tokens = this._tokenize(text);
    const features = this._extractFeatures(tokens);
    return {
      id: ref.id,
      source: ref.source,
      tokens,
      features,
      featureCount: features.size,
      textLength: text.length
    };
  }

  preprocessBatch(refs) {
    return refs.map(r => this.preprocess(r));
  }

  similarity(a, b) {
    const fa = a.features;
    const fb = b.features;
    if (fa.size === 0 || fb.size === 0) return 0;
    let intersection = 0;
    for (const key of fa) {
      if (fb.has(key)) intersection++;
    }
    const union = fa.size + fb.size - intersection;
    return union === 0 ? 0 : intersection / union;
  }

  jaccard(aTokens, bTokens) {
    const setA = new Set(aTokens);
    const setB = new Set(bTokens);
    let intersection = 0;
    for (const t of setA) {
      if (setB.has(t)) intersection++;
    }
    const union = setA.size + setB.size - intersection;
    return union === 0 ? 0 : intersection / union;
  }

  cosineSimilarity(a, b) {
    const fa = this._featureVector(a.features);
    const fb = this._featureVector(b.features);
    let dot = 0, magA = 0, magB = 0;
    for (const key of fa) {
      dot += (fa.get(key) || 0) * (fb.get(key) || 0);
      magA += (fa.get(key) || 0) ** 2;
    }
    for (const val of fb.values()) magB += val ** 2;
    const mag = Math.sqrt(magA) * Math.sqrt(magB);
    return mag === 0 ? 0 : dot / mag;
  }

  findSimilar(target, candidates, threshold = 0.3) {
    const tp = typeof target === 'object' && target.tokens ? target : this.preprocess(target);
    return candidates
      .map(c => ({ ref: c, similarity: this.similarity(tp, c) }))
      .filter(r => r.similarity >= threshold)
      .sort((a, b) => b.similarity - a.similarity);
  }

  _tokenize(text) {
    return text
      .replace(/[^\w\s#]/g, ' ')
      .split(/\s+/)
      .filter(t => t.length >= this.minTokenLength && !this.stopWords.has(t))
      .slice(0, 500);
  }

  _extractFeatures(tokens) {
    const freqs = new Map();
    for (const t of tokens) freqs.set(t, (freqs.get(t) || 0) + 1);
    const sorted = [...freqs.entries()].sort((a, b) => b[1] - a[1]);
    return new Set(sorted.slice(0, this.maxFeatures).map(([t]) => t));
  }

  _featureVector(features) {
    const vec = new Map();
    for (const f of features) vec.set(f, 1);
    return vec;
  }

  contentSignature(ref) {
    const p = this.preprocess(ref);
    return crypto.createHash('md5').update([...p.features].sort().join('|')).digest('hex');
  }

  getStats() {
    return {
      stopWords: this.stopWords.size,
      minTokenLength: this.minTokenLength,
      maxFeatures: this.maxFeatures
    };
  }
}

module.exports = ContentSimilarityPreprocessor;
