const InspirationRecommendationEngine = require('./InspirationRecommendationEngine');
const PersonalizedReferenceRanking = require('./PersonalizedReferenceRanking');
const TrendAggregationEngine = require('./TrendAggregationEngine');

class CreativeDiscoveryFeed {
  constructor(opts = {}) {
    this.recEngine = new InspirationRecommendationEngine(opts);
    this.personalRanking = new PersonalizedReferenceRanking(opts);
    this.trends = new TrendAggregationEngine(opts);
    this.feedCache = new Map();
    this.maxCacheSize = opts.feedCacheSize || 100;
  }

  async generateFeed(userId, refs, opts = {}) {
    const limit = opts.limit || 30;
    const strategy = opts.strategy || 'balanced';
    let results;
    if (opts.personalized && userId) {
      const profile = this.personalRanking.getProfile(userId);
      if (profile) {
        const topTags = profile.topTags;
        const tagRefs = refs.filter(r => (r.tags || []).some(t => topTags.includes(t)));
        const remaining = refs.filter(r => !tagRefs.includes(r));
        const personalized = this.personalRanking.rank(userId, tagRefs, Math.floor(limit * 0.6));
        const discovery = this.recEngine.recommendByTags(topTags.slice(0, 3), remaining, Math.ceil(limit * 0.4));
        results = this._interleave(personalized, discovery, limit);
      } else {
        results = this._trendBasedFeed(refs, limit);
      }
    } else {
      results = this._trendBasedFeed(refs, limit);
    }
    const feed = { id: `feed_${userId || 'anonymous'}_${Date.now()}`, items: results.slice(0, limit), strategy, generatedAt: Date.now() };
    if (this.feedCache.size >= this.maxCacheSize) {
      const oldest = this.feedCache.keys().next().value;
      this.feedCache.delete(oldest);
    }
    this.feedCache.set(feed.id, feed);
    return feed;
  }

  refreshFeed(feedId, refs) {
    const cached = this.feedCache.get(feedId);
    if (!cached) return null;
    const existingIds = new Set(cached.items.map(i => i.ref?.id || i.id));
    const fresh = refs.filter(r => !existingIds.has(r.id)).slice(0, 10);
    cached.items = [...fresh, ...cached.items].slice(0, cached.items.length);
    cached.generatedAt = Date.now();
    return cached;
  }

  _trendBasedFeed(refs, limit) {
    const top = this.trends.getTopTags(10, { sortBy: 'velocity' });
    const trendTags = new Set(top.map(t => t.tag));
    const trendRefs = refs.filter(r => (r.tags || []).some(t => trendTags.has(t)));
    const otherRefs = refs.filter(r => !trendRefs.includes(r));
    const fromTrends = trendRefs.sort((a, b) => (b.stats?.likes || 0) - (a.stats?.likes || 0)).slice(0, Math.floor(limit * 0.7));
    const fromOthers = otherRefs.sort((a, b) => (b.stats?.likes || 0) - (a.stats?.likes || 0)).slice(0, Math.ceil(limit * 0.3));
    return [...fromTrends, ...fromOthers].slice(0, limit).map(r => ({ ref: r, score: (r.stats?.likes || 0) / 100 }));
  }

  _interleave(personalized, discovery, limit) {
    const result = [];
    let pi = 0, di = 0;
    while (result.length < limit && (pi < personalized.length || di < discovery.length)) {
      if (pi < personalized.length && result.length % 3 !== 2) result.push(personalized[pi++]);
      else if (di < discovery.length) result.push(discovery[di++]);
      else if (pi < personalized.length) result.push(personalized[pi++]);
      else if (di < discovery.length) result.push(discovery[di++]);
      else break;
    }
    return result;
  }

  getFeed(feedId) {
    return this.feedCache.get(feedId) || null;
  }

  getState() {
    return { cachedFeeds: this.feedCache.size };
  }

  async destroy() {
    this.feedCache.clear();
  }
}

module.exports = CreativeDiscoveryFeed;
