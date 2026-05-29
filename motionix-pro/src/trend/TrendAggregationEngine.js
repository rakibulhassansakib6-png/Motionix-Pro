const fs = require('fs');
const path = require('path');
const TrendVelocityScoring = require('./TrendVelocityScoring');
const TrendDecayEngine = require('./TrendDecayEngine');

class TrendAggregationEngine {
  constructor(opts = {}) {
    this.basePath = opts.trendAggPath || './data/trend_agg';
    this.velocity = new TrendVelocityScoring(opts);
    this.decay = new TrendDecayEngine(opts);
    this.aggregates = new Map();
    this.providerAggs = new Map();
    this.dirty = false;
  }

  async initialize() {
    if (!fs.existsSync(this.basePath)) fs.mkdirSync(this.basePath, { recursive: true });
    this._load();
  }

  record(tags, source, engagement = {}, timestamp = Date.now()) {
    if (!Array.isArray(tags)) return;
    this.velocity.record(tags, source, engagement, timestamp);
    for (const tag of tags) {
      const key = tag.toLowerCase().trim();
      if (!key) continue;
      this._updateTagAgg(key, source, engagement, timestamp);
    }
    this._updateProviderAgg(source, tags, timestamp);
    this.dirty = true;
    if (this.dirty) this._maybeFlush();
  }

  _updateTagAgg(tag, source, engagement, timestamp) {
    if (!this.aggregates.has(tag)) {
      this.aggregates.set(tag, {
        tag, firstSeen: timestamp, lastSeen: timestamp, hits: 0,
        sources: new Set(), totalEngagement: 0, hourly: new Array(24).fill(0)
      });
    }
    const agg = this.aggregates.get(tag);
    agg.hits++;
    agg.lastSeen = timestamp;
    agg.sources.add(source);
    agg.totalEngagement += (engagement.score || engagement.likes || 0);
    const hour = new Date(timestamp).getUTCHours();
    agg.hourly[hour] = (agg.hourly[hour] || 0) + 1;
  }

  _updateProviderAgg(source, tags, timestamp) {
    if (!this.providerAggs.has(source)) {
      this.providerAggs.set(source, { source, firstSeen: timestamp, lastSeen: timestamp, totalTags: 0, tagFreq: new Map() });
    }
    const pa = this.providerAggs.get(source);
    pa.lastSeen = timestamp;
    pa.totalTags += tags.length;
    for (const tag of tags) {
      const k = tag.toLowerCase().trim();
      if (!k) continue;
      pa.tagFreq.set(k, (pa.tagFreq.get(k) || 0) + 1);
    }
  }

  getTopTags(limit = 30, opts = {}) {
    const now = Date.now();
    const window = opts.window || 86400000 * 7;
    const entries = [...this.aggregates.values()]
      .filter(a => (now - a.lastSeen) < window)
      .map(a => ({
        tag: a.tag, hits: a.hits, sources: a.sources.size,
        engagement: a.totalEngagement,
        velocity: this.velocity.getTagVelocity(a.tag),
        decayed: this.decay.compute(a.tag, a.hits, a.lastSeen, a.totalEngagement)
      }));
    const sortBy = opts.sortBy || 'decayed';
    entries.sort((a, b) => {
      if (sortBy === 'velocity') return (b.velocity?.score || 0) - (a.velocity?.score || 0);
      if (sortBy === 'hits') return b.hits - a.hits;
      return (b.decayed?.score || 0) - (a.decayed?.score || 0);
    });
    return entries.slice(0, limit);
  }

  getTagTrend(tag) {
    const agg = this.aggregates.get(tag.toLowerCase().trim());
    if (!agg) return null;
    return {
      tag: agg.tag, hits: agg.hits, sources: [...agg.sources],
      firstSeen: agg.firstSeen, lastSeen: agg.lastSeen,
      totalEngagement: agg.totalEngagement,
      velocity: this.velocity.getTagVelocity(agg.tag),
      decayedScore: this.decay.compute(agg.tag, agg.hits, agg.lastSeen, agg.totalEngagement)
    };
  }

  getProviderTrends(source, limit = 20) {
    const pa = this.providerAggs.get(source);
    if (!pa) return [];
    return [...pa.tagFreq.entries()]
      .map(([tag, count]) => ({ tag, count, agg: this.aggregates.get(tag) }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit)
      .map(t => ({
        tag: t.tag, providerCount: t.count,
        totalHits: t.agg?.hits || 0,
        velocity: this.velocity.getTagVelocity(t.tag)
      }));
  }

  count() {
    return this.aggregates.size;
  }

  _maybeFlush() {
    if (this.dirty && Math.random() < 0.1) this._flush();
  }

  _flush() {
    const data = { timestamp: Date.now(), aggregates: [], providers: [] };
    for (const [tag, agg] of this.aggregates) {
      data.aggregates.push({ ...agg, sources: [...agg.sources] });
    }
    for (const [, pa] of this.providerAggs) {
      data.providers.push({ ...pa, tagFreq: [...pa.tagFreq.entries()] });
    }
    fs.writeFileSync(path.join(this.basePath, 'agg_state.json'), JSON.stringify(data));
    this.dirty = false;
  }

  _load() {
    const fp = path.join(this.basePath, 'agg_state.json');
    if (!fs.existsSync(fp)) return;
    try {
      const data = JSON.parse(fs.readFileSync(fp, 'utf8'));
      for (const agg of (data.aggregates || [])) {
        agg.sources = new Set(agg.sources || []);
        this.aggregates.set(agg.tag, agg);
      }
      for (const pa of (data.providers || [])) {
        pa.tagFreq = new Map(pa.tagFreq || []);
        this.providerAggs.set(pa.source, pa);
      }
    } catch {}
  }

  getState() {
    return {
      tagCount: this.aggregates.size,
      providers: [...this.providerAggs.keys()],
      topTags: this.getTopTags(5)
    };
  }

  async destroy() {
    this._flush();
    this.aggregates.clear();
    this.providerAggs.clear();
  }
}

module.exports = TrendAggregationEngine;
