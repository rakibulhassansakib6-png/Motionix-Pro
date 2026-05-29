class PersonalizedReferenceRanking {
  constructor(opts = {}) {
    this.userProfiles = new Map();
    this.maxProfileSize = opts.maxProfileSize || 200;
  }

  updateProfile(userId, ref) {
    if (!this.userProfiles.has(userId)) this.userProfiles.set(userId, { tags: new Map(), styles: new Map(), sources: new Map(), totalInteractions: 0, lastActive: Date.now() });
    const profile = this.userProfiles.get(userId);
    for (const tag of (ref.tags || [])) profile.tags.set(tag, (profile.tags.get(tag) || 0) + 1);
    for (const style of (ref.styles || [])) profile.styles.set(style, (profile.styles.get(style) || 0) + 1);
    if (ref.source) profile.sources.set(ref.source, (profile.sources.get(ref.source) || 0) + 1);
    profile.totalInteractions++;
    profile.lastActive = Date.now();
    this._pruneProfile(profile);
  }

  rank(userId, candidates, limit = 20) {
    const profile = this.userProfiles.get(userId);
    if (!profile) return candidates.slice(0, limit).map(c => ({ ref: c, score: 0.5, personalized: false }));
    const scored = candidates.map(c => {
      const tagScore = this._matchScore(profile.tags, c.tags || []);
      const styleScore = this._matchScore(profile.styles, c.styles || []);
      const sourceScore = c.source && profile.sources.has(c.source) ? 0.5 : 0;
      const novelty = this._noveltyScore(profile, c);
      const score = tagScore * 0.4 + styleScore * 0.3 + sourceScore * 0.1 + novelty * 0.2;
      return { ref: c, score, personalized: true, components: { tagScore, styleScore, sourceScore, novelty } };
    });
    return scored.sort((a, b) => b.score - a.score).slice(0, limit);
  }

  getProfile(userId) {
    const profile = this.userProfiles.get(userId);
    if (!profile) return null;
    return {
      topTags: this._topEntries(profile.tags, 10),
      topStyles: this._topEntries(profile.styles, 5),
      topSources: this._topEntries(profile.sources, 3),
      totalInteractions: profile.totalInteractions
    };
  }

  _matchScore(profileMap, items) {
    if (profileMap.size === 0 || items.length === 0) return 0;
    let score = 0;
    for (const item of items) {
      const normalized = item.toLowerCase().trim();
      if (profileMap.has(normalized)) score += Math.min(1, profileMap.get(normalized) / 10);
    }
    return Math.min(1, score / items.length);
  }

  _noveltyScore(profile, ref) {
    const knownTags = (ref.tags || []).filter(t => profile.tags.has(t)).length;
    const totalTags = ref.tags?.length || 1;
    return 1 - Math.min(1, knownTags / totalTags);
  }

  _pruneProfile(profile) {
    if (profile.tags.size > this.maxProfileSize) this._trimMap(profile.tags, 100);
    if (profile.styles.size > 50) this._trimMap(profile.styles, 30);
  }

  _trimMap(map, maxSize) {
    const sorted = [...map.entries()].sort((a, b) => b[1] - a[1]);
    map.clear();
    for (const [key, val] of sorted.slice(0, maxSize)) map.set(key, val);
  }

  _topEntries(map, limit) {
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([key]) => key);
  }

  getState() {
    return { profiles: this.userProfiles.size };
  }
}

module.exports = PersonalizedReferenceRanking;
