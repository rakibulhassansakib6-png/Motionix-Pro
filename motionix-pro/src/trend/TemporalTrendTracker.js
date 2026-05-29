const fs = require('fs');
const path = require('path');

class TemporalTrendTracker {
  constructor(opts = {}) {
    this.basePath = opts.temporalPath || './data/temporal';
    this.windowSize = opts.temporalWindow || 604800000;
    this.buckets = new Map();
    this.series = new Map();
    this.dirty = false;
  }

  async initialize() {
    if (!fs.existsSync(this.basePath)) fs.mkdirSync(this.basePath, { recursive: true });
    this._loadSeries();
  }

  record(tag, timestamp = Date.now()) {
    const key = tag.toLowerCase().trim();
    if (!key) return;
    const bucket = this._bucketKey(timestamp);
    if (!this.buckets.has(bucket)) this.buckets.set(bucket, { bucket, start: this._bucketStart(timestamp), tags: new Map() });
    const b = this.buckets.get(bucket);
    b.tags.set(key, (b.tags.get(key) || 0) + 1);
    this._appendToSeries(key, timestamp);
    this.dirty = true;
  }

  recordBatch(tags, timestamp = Date.now()) {
    for (const tag of tags) this.record(tag, timestamp);
  }

  getTimeSeries(tag, granularity = 'day', points = 30) {
    const key = tag.toLowerCase().trim();
    const series = this.series.get(key);
    if (!series) return [];
    const now = Date.now();
    const interval = this._granularityMs(granularity);
    const buckets = new Map();
    for (const ts of series) {
      if (now - ts > interval * points) continue;
      const b = Math.floor(ts / interval) * interval;
      buckets.set(b, (buckets.get(b) || 0) + 1);
    }
    return [...buckets.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([bucket, count]) => ({ timestamp: bucket, count, date: new Date(bucket).toISOString() }));
  }

  getTrendVelocity(tag, lookback = 604800000) {
    const series = this.series.get(tag.toLowerCase().trim());
    if (!series || series.length < 2) return 0;
    const now = Date.now();
    const recent = series.filter(t => now - t < lookback / 2).length;
    const older = series.filter(t => now - t >= lookback / 2 && now - t < lookback).length;
    if (older === 0) return recent > 0 ? 1 : 0;
    return (recent - older) / older;
  }

  compareTags(tagA, tagB) {
    const seriesA = this.series.get(tagA.toLowerCase().trim()) || [];
    const seriesB = this.series.get(tagB.toLowerCase().trim()) || [];
    const now = Date.now();
    const window = 86400000 * 7;
    const recentA = seriesA.filter(t => now - t < window).length;
    const recentB = seriesB.filter(t => now - t < window).length;
    return { tagA: recentA, tagB: recentB, ratio: recentB > 0 ? recentA / recentB : recentA };
  }

  getPeakTime(tag) {
    const series = this.series.get(tag.toLowerCase().trim());
    if (!series || series.length === 0) return null;
    const hourly = new Array(24).fill(0);
    for (const ts of series) {
      const h = new Date(ts).getUTCHours();
      hourly[h]++;
    }
    const peakHour = hourly.indexOf(Math.max(...hourly));
    return { hour: peakHour, distribution: hourly };
  }

  _appendToSeries(tag, timestamp) {
    if (!this.series.has(tag)) this.series.set(tag, []);
    const series = this.series.get(tag);
    series.push(timestamp);
    if (series.length > 5000) {
      const cutoff = Date.now() - this.windowSize * 4;
      this.series.set(tag, series.filter(t => t > cutoff));
    }
  }

  _bucketKey(timestamp) {
    const d = new Date(timestamp);
    return `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}`;
  }

  _bucketStart(timestamp) {
    const d = new Date(timestamp);
    d.setUTCHours(0, 0, 0, 0);
    return d.getTime();
  }

  _granularityMs(granularity) {
    const map = { hour: 3600000, day: 86400000, week: 604800000 };
    return map[granularity] || 86400000;
  }

  async snapshot() {
    if (!this.dirty) return;
    const data = {};
    for (const [tag, series] of this.series) {
      data[tag] = series.slice(-1000);
    }
    fs.writeFileSync(path.join(this.basePath, 'temporal_series.json'), JSON.stringify(data));
    this.dirty = false;
  }

  _loadSeries() {
    const fp = path.join(this.basePath, 'temporal_series.json');
    if (!fs.existsSync(fp)) return;
    try {
      const data = JSON.parse(fs.readFileSync(fp, 'utf8'));
      for (const [tag, series] of Object.entries(data)) {
        this.series.set(tag, series);
      }
    } catch {}
  }

  getState() {
    return { trackedTags: this.series.size, buckets: this.buckets.size };
  }

  async destroy() {
    await this.snapshot();
    this.series.clear();
    this.buckets.clear();
  }
}

module.exports = TemporalTrendTracker;
