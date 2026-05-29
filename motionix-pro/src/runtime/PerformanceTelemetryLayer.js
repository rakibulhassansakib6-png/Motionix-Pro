const fs = require('fs');
const path = require('path');

class PerformanceTelemetryLayer {
  constructor(opts = {}) {
    this.basePath = opts.telemetryPath || './data/telemetry';
    this.metrics = [];
    this.maxMetrics = opts.maxTelemetryPoints || 10000;
    this._flushTimer = null;
  }

  async initialize() {
    if (!fs.existsSync(this.basePath)) fs.mkdirSync(this.basePath, { recursive: true });
    this._flushTimer = setInterval(() => this.flush(), 60000);
    this._flushTimer.unref();
  }

  record(name, value, tags = {}) {
    this.metrics.push({ name, value, tags, timestamp: Date.now() });
    if (this.metrics.length > this.maxMetrics) this.metrics.shift();
  }

  recordTiming(name, durationMs, tags = {}) {
    this.record(name, durationMs, { ...tags, unit: 'ms' });
  }

  recordMemory(tags = {}) {
    const usage = process.memoryUsage();
    this.record('memory.heapUsed', Math.round(usage.heapUsed / 1024 / 1024), { ...tags, unit: 'MB' });
    this.record('memory.heapTotal', Math.round(usage.heapTotal / 1024 / 1024), { ...tags, unit: 'MB' });
    this.record('memory.rss', Math.round(usage.rss / 1024 / 1024), { ...tags, unit: 'MB' });
  }

  getMetrics(name, limit = 100) {
    const filtered = name ? this.metrics.filter(m => m.name === name) : this.metrics;
    return filtered.slice(-limit);
  }

  getAverage(name, window = 60000) {
    const cutoff = Date.now() - window;
    const filtered = this.metrics.filter(m => m.name === name && m.timestamp > cutoff);
    if (filtered.length === 0) return 0;
    return filtered.reduce((s, m) => s + m.value, 0) / filtered.length;
  }

  getMax(name, window = 60000) {
    const cutoff = Date.now() - window;
    const filtered = this.metrics.filter(m => m.name === name && m.timestamp > cutoff);
    if (filtered.length === 0) return 0;
    return Math.max(...filtered.map(m => m.value));
  }

  flush() {
    if (this.metrics.length === 0) return;
    const filePath = path.join(this.basePath, `telemetry_${Date.now()}.jsonl`);
    const lines = this.metrics.map(m => JSON.stringify(m)).join('\n');
    fs.appendFileSync(filePath, lines + '\n');
    this.metrics = [];
  }

  getState() {
    return { buffer: this.metrics.length, path: this.basePath };
  }

  destroy() {
    if (this._flushTimer) clearInterval(this._flushTimer);
    this.flush();
    this.metrics = [];
  }
}

module.exports = PerformanceTelemetryLayer;
