const FreshnessScoringSystem = require('./FreshnessScoringSystem');
const TrendSignalCollector = require('./TrendSignalCollector');

class ReferenceRankingEngine {
  constructor(opts = {}) {
    this.freshness = new FreshnessScoringSystem(opts);
    this.trends = new TrendSignalCollector(opts);
    this.weights = {
      engagement: opts.engagementWeight || 0.35,
      freshness: opts.freshnessWeight || 0.30,
      trend: opts.trendWeight || 0.20,
      completeness: opts.completenessWeight || 0.10,
      sourceTrust: opts.sourceTrustWeight || 0.05
    };
    this.sourceTrust = {
      pinterest: opts.pinterestTrust || 0.9,
      behance: opts.behanceTrust || 0.85,
      dribbble: opts.dribbbleTrust || 0.85
    };
    this.rankCache = new Map();
    this.maxCacheSize = opts.rankCacheSize || 10000;
  }

  rank(ref, context = {}) {
    const engagementScore = this._engagementScore(ref);
    const freshnessScore = this.freshness.score(ref);
    const trendSignal = this.trends.getSignal(ref.tags || [], ref.source);
    const completeness = this._completenessScore(ref);
    const trustScore = this.sourceTrust[ref.source] || 0.7;

    const total = (
      engagementScore * this.weights.engagement +
      freshnessScore * this.weights.freshness +
      trendSignal * this.weights.trend +
      completeness * this.weights.completeness +
      trustScore * this.weights.sourceTrust
    );

    const result = {
      id: ref.id,
      source: ref.source,
      score: Math.round(total * 1000) / 1000,
      components: {
        engagement: engagementScore,
        freshness: freshnessScore,
        trend: trendSignal,
        completeness,
        trust: trustScore
      },
      weights: this.weights
    };

    if (this.rankCache.size < this.maxCacheSize) {
      this.rankCache.set(ref.id, result);
    }
    return result;
  }

  rankBatch(refs, context = {}) {
    const ranked = refs.map(r => ({ ref: r, ...this.rank(r, context) }));
    ranked.sort((a, b) => b.score - a.score);
    return ranked.map(r => ({ ref: r.ref, rank: r }));
  }

  _engagementScore(ref) {
    const stats = ref.stats || {};
    const likes = stats.likes || 0;
    const comments = stats.comments || 0;
    const views = stats.views || 0;
    const normalizedLikes = Math.min(1, Math.log10(likes + 1) / 5);
    const normalizedComments = Math.min(1, Math.log10(comments + 1) / 4);
    const normalizedViews = Math.min(1, Math.log10(views + 1) / 7);
    return normalizedLikes * 0.5 + normalizedComments * 0.35 + normalizedViews * 0.15;
  }

  _completenessScore(ref) {
    let score = 0;
    let total = 0;
    if (ref.title) { score += 1; total++; }
    if (ref.description && ref.description.length > 20) { score += 1; total++; }
    if (ref.tags?.length >= 3) { score += 1; total++; }
    if (ref.author) { score += 1; total++; }
    if (ref.images?.length > 0) { score += 2; total += 2; }
    if (ref.styles?.length > 0) { score += 1; total++; }
    if (ref.colors?.length > 0) { score += 1; total++; }
    return total === 0 ? 0 : score / total;
  }

  setWeights(weights) {
    Object.assign(this.weights, weights);
  }

  getSourceTrust(source) {
    return this.sourceTrust[source] || 0.7;
  }

  getState() {
    return {
      weights: this.weights,
      sourceTrust: this.sourceTrust,
      cacheSize: this.rankCache.size
    };
  }

  clearCache() {
    this.rankCache.clear();
  }
}

module.exports = ReferenceRankingEngine;
