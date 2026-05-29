class SemanticTagInference {
  constructor(opts = {}) {
    this.tagRelations = new Map();
    this.tagVectors = new Map();
    this.minCooccurrence = opts.minTagCooccurrence || 2;
  }

  learn(tags, source) {
    const normalized = (tags || []).map(t => t.toLowerCase().trim()).filter(Boolean);
    for (let i = 0; i < normalized.length; i++) {
      const a = normalized[i];
      if (!this.tagRelations.has(a)) this.tagRelations.set(a, new Map());
      if (!this.tagVectors.has(a)) this.tagVectors.set(a, new Map());
      const rels = this.tagRelations.get(a);
      const vec = this.tagVectors.get(a);
      vec.set(source, (vec.get(source) || 0) + 1);
      for (let j = i + 1; j < normalized.length; j++) {
        const b = normalized[j];
        rels.set(b, (rels.get(b) || 0) + 1);
        if (!this.tagRelations.has(b)) this.tagRelations.set(b, new Map());
        this.tagRelations.get(b).set(a, (this.tagRelations.get(b).get(a) || 0) + 1);
      }
    }
  }

  infer(tags, limit = 10) {
    const normalized = (tags || []).map(t => t.toLowerCase().trim()).filter(Boolean);
    const scores = new Map();
    for (const tag of normalized) {
      const rels = this.tagRelations.get(tag);
      if (!rels) continue;
      for (const [related, count] of rels) {
        if (normalized.includes(related)) continue;
        if (count < this.minCooccurrence) continue;
        scores.set(related, (scores.get(related) || 0) + count);
      }
    }
    return [...scores.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([tag, score]) => ({ tag, score }));
  }

  getRelated(tag, limit = 10) {
    const rels = this.tagRelations.get(tag.toLowerCase().trim());
    if (!rels) return [];
    return [...rels.entries()]
      .filter(([, c]) => c >= this.minCooccurrence)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([related, count]) => ({ tag: related, cooccurrence: count }));
  }

  getProviderBias(tag) {
    const vec = this.tagVectors.get(tag.toLowerCase().trim());
    if (!vec || vec.size === 0) return {};
    const total = [...vec.values()].reduce((s, v) => s + v, 0);
    const bias = {};
    for (const [provider, count] of vec) bias[provider] = count / total;
    return bias;
  }

  suggestTags(tags, existingTags = [], limit = 5) {
    const inferred = this.infer(tags, limit * 3);
    const existing = new Set(existingTags.map(t => t.toLowerCase().trim()));
    return inferred.filter(i => !existing.has(i.tag)).slice(0, limit);
  }

  getState() {
    let totalRelations = 0;
    for (const rels of this.tagRelations.values()) totalRelations += rels.size;
    return { tags: this.tagRelations.size, relations: totalRelations };
  }
}

module.exports = SemanticTagInference;
