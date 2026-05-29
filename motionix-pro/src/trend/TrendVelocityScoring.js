class TrendVelocityScoring {
  constructor(opts = {}) {
    this.velocityWindow = opts.velocityWindow || 604800000;
    this.tagTimestamps = new Map();
    this.tagEngagement = new Map();
  }

  record(tags, source, engagement = {}, timestamp = Date.now()) {
    if (!Array.isArray(tags)) return;
    for (const tag of tags) {
      const key = tag.toLowerCase().trim();
      if (!key) continue;
      if (!this.tagTimestamps.has(key)) this.tagTimestamps.set(key, []);
      const ts = this.tagTimestamps.get(key);
      ts.push(timestamp);
      const maxPoints = 5000;
      if (ts.length > maxPoints) {
        const cutoff = Date.now() - this.velocityWindow * 4;
        this.tagTimestamps.set(key, ts.filter(t => t > cutoff));
      }
      if (!this.tagEngagement.has(key)) this.tagEngagement.set(key, []);
      const eng = this.tagEngagement.get(key);
      eng.push({ timestamp, score: engagement.score || engagement.likes || 1 });
      if (eng.length > maxPoints) this.tagEngagement.set(key, eng.slice(-maxPoints));
    }
  }

  getTagVelocity(tag) {
    const key = tag.toLowerCase().trim();
    const timestamps = this.tagTimestamps.get(key);
    if (!timestamps || timestamps.length < 2) return { tag: key, score: 0, direction: 'stable', sampleSize: timestamps?.length || 0 };
    const now = Date.now();
    const half = this.velocityWindow / 2;
    const recentCount = timestamps.filter(t => now - t < half).length;
    const olderCount = timestamps.filter(t => now - t >= half && now - t < this.velocityWindow).length;
    let direction = 'stable';
    let score = 0;
    if (olderCount > 0) {
      const ratio = recentCount / olderCount;
      if (ratio > 1.5) { direction = 'rising'; score = Math.min(1, (ratio - 1) / 2); }
      else if (ratio < 0.5) { direction = 'declining'; score = Math.min(0, (ratio - 1) / 2); }
      else score = ratio - 1;
    } else if (recentCount > 0) {
      direction = 'rising';
      score = Math.min(1, recentCount / 20);
    }
    return { tag: key, score: Math.round(score * 1000) / 1000, direction, sampleSize: timestamps.length, recentCount, olderCount };
  }

  getTopRising(limit = 20) {
    const all = [...this.tagTimestamps.keys()].map(t => this.getTagVelocity(t));
    return all.filter(t => t.direction === 'rising').sort((a, b) => b.score - a.score).slice(0, limit);
  }

  getTopDeclining(limit = 10) {
    const all = [...this.tagTimestamps.keys()].map(t => this.getTagVelocity(t));
    return all.filter(t => t.direction === 'declining').sort((a, b) => a.score - b.score).slice(0, limit);
  }

  getAcceleration(tag) {
    const key = tag.toLowerCase().trim();
    const timestamps = this.tagTimestamps.get(key);
    if (!timestamps || timestamps.length < 5) return 0;
    const now = Date.now();
    const q1 = timestamps.filter(t => now - t < this.velocityWindow * 0.25).length;
    const q2 = timestamps.filter(t => now - t >= this.velocityWindow * 0.25 && now - t < this.velocityWindow * 0.5).length;
    const q3 = timestamps.filter(t => now - t >= this.velocityWindow * 0.5 && now - t < this.velocityWindow * 0.75).length;
    const q4 = timestamps.filter(t => now - t >= this.velocityWindow * 0.75 && now - t < this.velocityWindow).length;
    const recentSlope = q1 - q2;
    const oldSlope = q3 - q4;
    return recentSlope - oldSlope;
  }

  reset() {
    this.tagTimestamps.clear();
    this.tagEngagement.clear();
  }

  getState() {
    return { trackedTags: this.tagTimestamps.size, window: this.velocityWindow };
  }
}

module.exports = TrendVelocityScoring;
