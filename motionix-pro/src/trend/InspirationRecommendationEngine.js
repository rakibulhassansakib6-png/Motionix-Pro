const ContentSimilarityPreprocessor = require('../reference/ContentSimilarityPreprocessor');
const FreshnessScoringSystem = require('../ranking/FreshnessScoringSystem');
const TrendVelocityScoring = require('./TrendVelocityScoring');

class InspirationRecommendationEngine {
  constructor(opts = {}) {
    this.similarity = new ContentSimilarityPreprocessor(opts);
    this.freshness = new FreshnessScoringSystem(opts);
    this.trendVelocity = new TrendVelocityScoring(opts);
    this.weights = { similarity: opts.recSimilarityWeight || 0.4, freshness: opts.recFreshnessWeight || 0.2, trend: opts.recTrendWeight || 0.2, diversity: opts.recDiversityWeight || 0.2 };
  }

  recommend(targetRef, candidates, limit = 10) {
    const processed = [];
    const targetPreprocessed = this.similarity.preprocess(targetRef);
    for (const candidate of candidates) {
      if (candidate.id === targetRef.id) continue;
      const preprocessed = this.similarity.preprocess(candidate);
      const sim = this.similarity.similarity(targetPreprocessed, preprocessed);
      const fresh = this.freshness.score(candidate);
      const trend = this.trendVelocity.getTagVelocity((candidate.tags || [])[0] || '')?.score || 0;
      const diversity = this._diversityScore(targetRef, candidate);
      const score = (sim * this.weights.similarity + fresh * this.weights.freshness + trend * this.weights.trend + diversity * this.weights.diversity);
      processed.push({ ref: candidate, score, components: { similarity: sim, freshness: fresh, trend, diversity } });
    }
    processed.sort((a, b) => b.score - a.score);
    const deduped = this._deduplicateBySource(processed);
    return deduped.slice(0, limit);
  }

  recommendByTags(tags, candidates, limit = 10) {
    const target = { id: 'query', title: tags.join(' '), tags, description: '' };
    return this.recommend(target, candidates, limit);
  }

  _diversityScore(target, candidate) {
    const targetTags = new Set((target.tags || []).map(t => t.toLowerCase()));
    const candidateTags = new Set((candidate.tags || []).map(t => t.toLowerCase()));
    const shared = [...targetTags].filter(t => candidateTags.has(t)).length;
    const total = new Set([...targetTags, ...candidateTags]).size;
    return total > 0 ? 1 - shared / total : 0;
  }

  _deduplicateBySource(results) {
    const seen = new Set();
    return results.filter(r => {
      const key = r.ref.source || 'unknown';
      if (seen.has(key) && seen.size >= 2) return false;
      seen.add(key);
      return true;
    });
  }

  setWeights(weights) {
    Object.assign(this.weights, weights);
  }

  getState() {
    return { weights: this.weights };
  }
}

module.exports = InspirationRecommendationEngine;
