const fs = require('fs');
const path = require('path');

class TrendSignalCollector {
  constructor(opts = {}) {
    this.basePath = opts.trendPath || './data/trends';
    this.windowMs = opts.trendWindowMs || 604800000;
    this.signals = new Map();
    this.providerSignals = new Map();
    this._initialized = false;
  }

  async initialize() {
    if (!fs.existsSync(this.basePath)) fs.mkdirSync(this.basePath, { recursive: true });
    this._loadSignals();
    this._initialized = true;
  }

  record(tags, source, engagement = {}) {
    const now = Date.now();
    if (!Array.isArray(tags)) return;
    for (const tag of tags) {
      const key = tag.toLowerCase().trim();
      if (!key) continue;
      if (!this.signals.has(key)) {
        this.signals.set(key, { hits: 0, lastSeen: 0, totalEngagement: 0, firstSeen: now, sources: new Set() });
      }
      const signal = this.signals.get(key);
      signal.hits++;
      signal.lastSeen = now;
      signal.totalEngagement += (engagement.score || 0);
      signal.sources.add(source);
    }
    if (!this.providerSignals.has(source)) {
      this.providerSignals.set(source, { count: 0, lastActivity: 0, tags: new Map() });
    }
    const ps = this.providerSignals.get(source);
    ps.count++;
    ps.lastActivity = now;
    for (const tag of tags) {
      const t = tag.toLowerCase().trim();
      if (!t) continue;
      ps.tags.set(t, (ps.tags.get(t) || 0) + 1);
    }
    this._prune();
  }

  getSignal(tags, source) {
    if (!Array.isArray(tags) || tags.length === 0) return 0;
    const now = Date.now();
    let totalStrength = 0;
    for (const tag of tags) {
      const key = tag.toLowerCase().trim();
      const signal = this.signals.get(key);
      if (!signal) continue;
      const recency = 1 - Math.min(1, (now - signal.lastSeen) / this.windowMs);
      const frequency = Math.min(1, Math.log10(signal.hits + 1) / 5);
      const sourceRelevance = signal.sources.has(source) ? 1.2 : 1;
      totalStrength += recency * frequency * sourceRelevance;
    }
    return Math.min(1, totalStrength / tags.length);
  }

  getTopTrends(limit = 20) {
    const now = Date.now();
    const entries = [...this.signals.entries()]
      .filter(([, s]) => (now - s.lastSeen) < this.windowMs)
      .map(([tag, s]) => ({
        tag,
        hits: s.hits,
        recency: 1 - Math.min(1, (now - s.lastSeen) / this.windowMs),
        strength: Math.min(1, Math.log10(s.hits + 1) / 5) * (1 - Math.min(1, (now - s.lastSeen) / this.windowMs))
      }))
      .sort((a, b) => b.strength - a.strength)
      .slice(0, limit);
    return entries;
  }

  getTopTrendsBySource(source, limit = 10) {
    const ps = this.providerSignals.get(source);
    if (!ps) return [];
    return [...ps.tags.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([tag, count]) => ({ tag, count }));
  }

  _prune() {
    const cutoff = Date.now() - this.windowMs * 2;
    for (const [key, signal] of this.signals) {
      if (signal.lastSeen < cutoff) this.signals.delete(key);
    }
  }

  async snapshot() {
    if (!fs.existsSync(this.basePath)) fs.mkdirSync(this.basePath, { recursive: true });
    const data = {
      timestamp: Date.now(),
      signals: [...this.signals.entries()].map(([tag, s]) => ({
        tag, hits: s.hits, lastSeen: s.lastSeen,
        totalEngagement: s.totalEngagement, firstSeen: s.firstSeen,
        sources: [...s.sources]
      })),
      providers: [...this.providerSignals.entries()].map(([p, s]) => ({
        provider: p, count: s.count, lastActivity: s.lastActivity,
        tags: [...s.tags.entries()]
      }))
    };
    fs.writeFileSync(path.join(this.basePath, `trends_${Date.now()}.json`), JSON.stringify(data));
  }

  _loadSignals() {
    if (!fs.existsSync(this.basePath)) return;
    const files = fs.readdirSync(this.basePath).filter(f => f.startsWith('trends_')).sort().reverse();
    if (files.length === 0) return;
    try {
      const data = JSON.parse(fs.readFileSync(path.join(this.basePath, files[0]), 'utf8'));
      if (data.signals) {
        for (const s of data.signals) {
          this.signals.set(s.tag, { hits: s.hits, lastSeen: s.lastSeen, totalEngagement: s.totalEngagement, firstSeen: s.firstSeen, sources: new Set(s.sources || []) });
        }
      }
      if (data.providers) {
        for (const p of data.providers) {
          this.providerSignals.set(p.provider, { count: p.count, lastActivity: p.lastActivity, tags: new Map(p.tags || []) });
        }
      }
    } catch {}
  }

  getState() {
    return {
      totalTags: this.signals.size,
      providers: [...this.providerSignals.keys()],
      topTrends: this.getTopTrends(5)
    };
  }

  async destroy() {
    await this.snapshot();
    this.signals.clear();
    this.providerSignals.clear();
  }
}

module.exports = TrendSignalCollector;
