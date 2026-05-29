const TrendVelocityScoring = require('./TrendVelocityScoring');
const TrendDecayEngine = require('./TrendDecayEngine');

class EmergingStyleDetector {
  constructor(opts = {}) {
    this.velocity = new TrendVelocityScoring(opts);
    this.decay = new TrendDecayEngine(opts);
    this.emergingThreshold = opts.emergingThreshold || 3;
    this.emergingCandidates = new Map();
    this.detected = [];
  }

  record(tag, hits = 1, timestamp = Date.now()) {
    this.velocity.record([tag], 'unknown', { score: hits }, timestamp);
    const key = tag.toLowerCase().trim();
    if (!this.emergingCandidates.has(key)) this.emergingCandidates.set(key, { tag: key, firstSeen: timestamp, totalHits: 0, recentHits: 0, hourly: new Array(24).fill(0) });
    const entry = this.emergingCandidates.get(key);
    entry.totalHits += hits;
    entry.recentHits += hits;
    entry.lastSeen = timestamp;
    const hour = new Date(timestamp).getUTCHours();
    entry.hourly[hour] = (entry.hourly[hour] || 0) + hits;
  }

  detect(limit = 10) {
    const now = Date.now();
    const candidates = [...this.emergingCandidates.values()]
      .filter(e => (now - e.firstSeen) < 86400000 * 3)
      .map(e => {
        const vel = this.velocity.getTagVelocity(e.tag);
        const velScore = vel.score || 0;
        const acceleration = this.velocity.getAcceleration(e.tag);
        const burst = this._burstScore(e);
        const emergenceScore = velScore * 0.4 + acceleration * 0.3 + burst * 0.3;
        return { tag: e.tag, score: emergenceScore, velocity: velScore, acceleration, burst, totalHits: e.totalHits };
      });
    candidates.sort((a, b) => b.score - a.score);
    const emerging = candidates.filter(c => c.totalHits >= this.emergingThreshold && c.score > 0.1).slice(0, limit);
    this.detected = emerging.map(e => e.tag);
    return emerging;
  }

  isEmerging(tag) {
    return this.detected.includes(tag.toLowerCase().trim());
  }

  _burstScore(entry) {
    const total = entry.hourly.reduce((s, v) => s + v, 0);
    if (total === 0) return 0;
    const maxHour = Math.max(...entry.hourly);
    const avgHour = total / 24;
    return avgHour > 0 ? (maxHour / avgHour - 1) / 10 : 0;
  }

  getDetectedStyles() {
    return this.detected;
  }

  reset() {
    this.emergingCandidates.clear();
    this.detected = [];
    this.velocity.reset();
  }

  getState() {
    return { candidates: this.emergingCandidates.size, detected: this.detected.length, threshold: this.emergingThreshold, recent: this.detected.slice(0, 10) };
  }
}

module.exports = EmergingStyleDetector;
