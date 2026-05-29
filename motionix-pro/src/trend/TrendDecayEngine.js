class TrendDecayEngine {
  constructor(opts = {}) {
    this.halfLife = opts.trendHalfLife || 604800000;
    this.maxAge = opts.trendMaxAge || 7776000000;
    this.minScore = opts.trendMinScore || 0.01;
  }

  compute(tag, hits, lastSeen, totalEngagement) {
    const now = Date.now();
    const age = now - lastSeen;
    if (age > this.maxAge) return { tag, score: 0, decayed: true, age };
    const freshness = Math.pow(0.5, age / this.halfLife);
    const frequency = Math.min(1, Math.log10(hits + 1) / 5);
    const engagement = Math.min(1, Math.log10(totalEngagement + 1) / 7);
    const rawScore = freshness * 0.5 + frequency * 0.3 + engagement * 0.2;
    const score = Math.max(this.minScore, rawScore);
    return { tag, score: Math.round(score * 1000) / 1000, freshness, frequency, engagement, age, decayed: age > this.halfLife * 3 };
  }

  computeBatch(tags) {
    return tags.map(t => this.compute(t.tag || t, t.hits || 1, t.lastSeen || Date.now(), t.totalEngagement || 0));
  }

  shouldPrune(tag, hits, lastSeen) {
    const result = this.compute(tag, hits, lastSeen, 0);
    return result.score < this.minScore || result.decayed;
  }

  getHalfLife() {
    return this.halfLife;
  }

  getState() {
    return { halfLife: this.halfLife, maxAge: this.maxAge, minScore: this.minScore };
  }
}

module.exports = TrendDecayEngine;
