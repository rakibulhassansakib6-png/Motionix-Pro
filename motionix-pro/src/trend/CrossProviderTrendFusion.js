class CrossProviderTrendFusion {
  constructor(opts = {}) {
    this.providerWeights = opts.providerWeights || { pinterest: 0.35, behance: 0.35, dribbble: 0.30 };
    this.fusedTrends = new Map();
  }

  fuse(tag, providerData = {}) {
    const key = tag.toLowerCase().trim();
    if (!this.fusedTrends.has(key)) {
      this.fusedTrends.set(key, { tag: key, providers: {}, totalScore: 0, firstSeen: Date.now() });
    }
    const entry = this.fusedTrends.get(key);
    for (const [provider, data] of Object.entries(providerData)) {
      if (!entry.providers[provider]) entry.providers[provider] = { hits: 0, score: 0, lastSeen: 0 };
      const pd = entry.providers[provider];
      pd.hits += data.hits || 1;
      pd.score += data.score || data.likes || 0;
      pd.lastSeen = Date.now();
    }
    entry.totalScore = this._computeFusedScore(entry);
    return entry;
  }

  getFusedTrends(limit = 20, minSources = 1) {
    return [...this.fusedTrends.values()]
      .filter(t => Object.keys(t.providers).length >= minSources)
      .sort((a, b) => b.totalScore - a.totalScore)
      .slice(0, limit)
      .map(t => ({
        tag: t.tag, totalScore: t.totalScore,
        sources: Object.keys(t.providers).length,
        providerBreakdown: t.providers
      }));
  }

  getProviderContribution(tag) {
    const entry = this.fusedTrends.get(tag.toLowerCase().trim());
    if (!entry) return {};
    const contributions = {};
    for (const [provider, data] of Object.entries(entry.providers)) {
      contributions[provider] = data.hits;
    }
    return contributions;
  }

  _computeFusedScore(entry) {
    let score = 0;
    for (const [provider, data] of Object.entries(entry.providers)) {
      const weight = this.providerWeights[provider] || 0.25;
      score += (data.hits * 2 + Math.log10(data.score + 1) * 10) * weight;
    }
    const sourceDiversity = Object.keys(entry.providers).length / 3;
    score *= 1 + sourceDiversity * 0.3;
    return Math.round(score * 100) / 100;
  }

  getState() {
    return {
      fusedTags: this.fusedTrends.size,
      providerWeights: this.providerWeights,
      topFused: this.getFusedTrends(5)
    };
  }

  async destroy() {
    this.fusedTrends.clear();
  }
}

module.exports = CrossProviderTrendFusion;
