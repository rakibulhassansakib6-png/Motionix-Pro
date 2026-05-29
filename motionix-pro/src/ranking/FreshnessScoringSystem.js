class FreshnessScoringSystem {
  constructor(opts = {}) {
    this.hoursHalfLife = opts.hoursHalfLife || 72;
    this.daysHalfLife = opts.daysHalfLife || 14;
    this.maxDays = opts.maxDays || 365;
    this.boostRecentHours = opts.boostRecentHours || 24;
    this.decayFunction = opts.decayFunction || 'exponential';
  }

  score(ref) {
    const publishedAt = this._getTimestamp(ref);
    if (!publishedAt) return 0.3;
    const now = Date.now();
    const ageMs = now - publishedAt;
    const ageHours = ageMs / 3600000;
    const ageDays = ageHours / 24;
    if (ageDays > this.maxDays) return 0.05;
    let score;
    switch (this.decayFunction) {
      case 'linear':
        score = 1 - (ageDays / this.maxDays);
        break;
      case 'step':
        score = ageDays < 1 ? 1 : ageDays < 7 ? 0.8 : ageDays < 30 ? 0.5 : ageDays < 90 ? 0.25 : 0.1;
        break;
      case 'exponential':
      default:
        score = Math.pow(0.5, ageHours / (this.hoursHalfLife * 24));
        break;
    }
    if (ageHours <= this.boostRecentHours) {
      const boost = 1 + (1 - ageHours / this.boostRecentHours) * 0.3;
      score *= boost;
    }
    return Math.max(0, Math.min(1, score));
  }

  scoreBatch(refs) {
    return refs.map(r => ({ ref: r, freshnessScore: this.score(r), freshnessAge: this._ageLabel(r) }));
  }

  _getTimestamp(ref) {
    if (ref.publishedAt) return new Date(ref.publishedAt).getTime();
    if (ref.fetchedAt) return new Date(ref.fetchedAt).getTime();
    if (ref.metadata?.publishedAt) return new Date(ref.metadata.publishedAt).getTime();
    if (ref.metadata?.updatedAt) return new Date(ref.metadata.updatedAt).getTime();
    return null;
  }

  _ageLabel(ref) {
    const ts = this._getTimestamp(ref);
    if (!ts) return 'unknown';
    const days = (Date.now() - ts) / 86400000;
    if (days < 1) return 'today';
    if (days < 7) return 'this_week';
    if (days < 30) return 'this_month';
    if (days < 90) return 'recent';
    return 'archived';
  }

  ageDistribution(refs) {
    const dist = { today: 0, this_week: 0, this_month: 0, recent: 0, archived: 0, unknown: 0 };
    for (const r of refs) {
      const label = this._ageLabel(r);
      dist[label] = (dist[label] || 0) + 1;
    }
    return dist;
  }

  getState() {
    return {
      hoursHalfLife: this.hoursHalfLife,
      daysHalfLife: this.daysHalfLife,
      maxDays: this.maxDays,
      decayFunction: this.decayFunction
    };
  }
}

module.exports = FreshnessScoringSystem;
