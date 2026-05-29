class UserPreferenceLearning {
  constructor(opts = {}) {
    this.preferences = new Map();
    this.maxHistory = opts.maxPreferenceHistory || 500;
  }

  recordAction(userId, action, metadata = {}) {
    if (!this.preferences.has(userId)) {
      this.preferences.set(userId, { actions: [], tagFreq: new Map(), sourceFreq: new Map(), styleFreq: new Map(), lastActive: 0 });
    }
    const profile = this.preferences.get(userId);
    profile.actions.push({ action, metadata, timestamp: Date.now() });
    profile.lastActive = Date.now();
    if (metadata.tags) for (const t of metadata.tags) profile.tagFreq.set(t, (profile.tagFreq.get(t) || 0) + 1);
    if (metadata.source) profile.sourceFreq.set(metadata.source, (profile.sourceFreq.get(metadata.source) || 0) + 1);
    if (metadata.styles) for (const s of metadata.styles) profile.styleFreq.set(s, (profile.styleFreq.get(s) || 0) + 1);
    if (profile.actions.length > this.maxHistory) profile.actions = profile.actions.slice(-this.maxHistory);
  }

  getPreferences(userId) {
    const profile = this.preferences.get(userId);
    if (!profile) return null;
    return {
      topTags: this._topKeys(profile.tagFreq, 10),
      topSources: this._topKeys(profile.sourceFreq, 5),
      topStyles: this._topKeys(profile.styleFreq, 5),
      totalActions: profile.actions.length,
      lastActive: profile.lastActive,
      recentActions: profile.actions.slice(-20)
    };
  }

  getRecommendedTags(userId, limit = 5) {
    const profile = this.preferences.get(userId);
    if (!profile) return [];
    return this._topKeys(profile.tagFreq, limit);
  }

  inferIntent(userId, currentContext = {}) {
    const profile = this.preferences.get(userId);
    if (!profile) return { focus: 'discovery', confidence: 0 };
    const recent = profile.actions.slice(-10);
    const searchCount = recent.filter(a => a.action === 'search').length;
    const saveCount = recent.filter(a => a.action === 'save' || a.action === 'collect').length;
    const viewCount = recent.filter(a => a.action === 'view').length;
    let focus = 'discovery';
    let confidence = 0.5;
    if (searchCount >= 3) { focus = 'research'; confidence = 0.7; }
    else if (saveCount >= 3) { focus = 'curation'; confidence = 0.8; }
    else if (viewCount >= 5) { focus = 'browsing'; confidence = 0.6; }
    return { focus, confidence, topTag: this._topKeys(profile.tagFreq, 1)[0] || null };
  }

  _topKeys(map, limit) {
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([k]) => k);
  }

  getState() {
    return { profiles: this.preferences.size };
  }

  destroy() {
    this.preferences.clear();
  }
}

module.exports = UserPreferenceLearning;
