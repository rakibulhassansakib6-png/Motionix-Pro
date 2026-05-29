const fs = require('fs');
const path = require('path');

class StyleEvolutionTracker {
  constructor(opts = {}) {
    this.basePath = opts.styleEvoPath || './data/style_evo';
    this.styleSeries = new Map();
    this.dirty = false;
  }

  async initialize() {
    if (!fs.existsSync(this.basePath)) fs.mkdirSync(this.basePath, { recursive: true });
    this._load();
  }

  record(style, timestamp = Date.now(), provider = 'unknown') {
    const key = typeof style === 'string' ? style.toLowerCase().trim() : '';
    if (!key) return;
    if (!this.styleSeries.has(key)) {
      this.styleSeries.set(key, { style: key, firstSeen: timestamp, lastSeen: timestamp, occurrences: 0, providers: new Set(), timeline: [] });
    }
    const entry = this.styleSeries.get(key);
    entry.occurrences++;
    entry.lastSeen = timestamp;
    entry.providers.add(provider);
    entry.timeline.push({ timestamp, provider });
    if (entry.timeline.length > 1000) entry.timeline = entry.timeline.slice(-500);
    this.dirty = true;
  }

  recordBatch(styles, timestamp, provider) {
    for (const s of styles) this.record(s, timestamp, provider);
  }

  getEvolution(style) {
    const entry = this.styleSeries.get(style.toLowerCase().trim());
    if (!entry) return null;
    const timeline = entry.timeline;
    if (timeline.length < 2) return { style, occurrences: entry.occurrences, direction: 'stable' };
    const half = Math.floor(timeline.length / 2);
    const firstHalf = timeline.slice(0, half).length;
    const secondHalf = timeline.slice(half).length;
    let direction = 'stable';
    if (secondHalf > firstHalf * 1.5) direction = 'rising';
    else if (secondHalf < firstHalf * 0.5) direction = 'declining';
    return { style: entry.style, occurrences: entry.occurrences, firstSeen: entry.firstSeen, lastSeen: entry.lastSeen, providers: [...entry.providers], direction, trend: secondHalf / Math.max(1, firstHalf) };
  }

  getRisingStyles(limit = 10) {
    return [...this.styleSeries.values()]
      .map(e => this.getEvolution(e.style))
      .filter(e => e && e.direction === 'rising')
      .sort((a, b) => b.trend - a.trend)
      .slice(0, limit);
  }

  getDecliningStyles(limit = 10) {
    return [...this.styleSeries.values()]
      .map(e => this.getEvolution(e.style))
      .filter(e => e && e.direction === 'declining')
      .sort((a, b) => a.trend - b.trend)
      .slice(0, limit);
  }

  getStableStyles(limit = 10) {
    return [...this.styleSeries.values()]
      .map(e => this.getEvolution(e.style))
      .filter(e => e && e.direction === 'stable')
      .sort((a, b) => b.occurrences - a.occurrences)
      .slice(0, limit);
  }

  getStyleProgression(style, interval = 86400000) {
    const entry = this.styleSeries.get(style.toLowerCase().trim());
    if (!entry) return [];
    const buckets = new Map();
    for (const t of entry.timeline) {
      const b = Math.floor(t.timestamp / interval) * interval;
      buckets.set(b, (buckets.get(b) || 0) + 1);
    }
    return [...buckets.entries()].sort((a, b) => a[0] - b[0]).map(([ts, count]) => ({ timestamp: ts, count }));
  }

  _flush() {
    const data = {};
    for (const [key, entry] of this.styleSeries) {
      data[key] = { ...entry, providers: [...entry.providers], timeline: entry.timeline.slice(-200) };
    }
    fs.writeFileSync(path.join(this.basePath, 'style_evo.json'), JSON.stringify(data));
    this.dirty = false;
  }

  _load() {
    const fp = path.join(this.basePath, 'style_evo.json');
    if (!fs.existsSync(fp)) return;
    try {
      const data = JSON.parse(fs.readFileSync(fp, 'utf8'));
      for (const [key, entry] of Object.entries(data)) {
        entry.providers = new Set(entry.providers || []);
        this.styleSeries.set(key, entry);
      }
    } catch {}
  }

  getState() {
    return {
      trackedStyles: this.styleSeries.size,
      rising: this.getRisingStyles(5).map(s => s.style),
      declining: this.getDecliningStyles(5).map(s => s.style)
    };
  }

  async destroy() {
    this._flush();
    this.styleSeries.clear();
  }
}

module.exports = StyleEvolutionTracker;
