class DesignPatternMiner {
  constructor(opts = {}) {
    this.patterns = new Map();
    this.minSupport = opts.minPatternSupport || 3;
    this.maxPatterns = opts.maxPatterns || 200;
  }

  mine(tags, styles, colors) {
    const tagCombos = this._combinations(tags, 2);
    for (const combo of tagCombos) {
      const key = combo.sort().join('+');
      if (!this.patterns.has(key)) this.patterns.set(key, { pattern: combo, tags: combo, count: 0, tagFreq: new Map() });
      const entry = this.patterns.get(key);
      entry.count++;
      for (const t of tags) entry.tagFreq.set(t, (entry.tagFreq.get(t) || 0) + 1);
    }
    if (styles && styles.length >= 2) {
      const sk = [...styles].sort().join('+');
      if (!this.patterns.has(sk)) this.patterns.set(sk, { pattern: styles, tags: styles, count: 0, tagFreq: new Map(), type: 'style' });
      this.patterns.get(sk).count++;
    }
    if (colors && colors.length >= 2) {
      const colorHexes = colors.slice(0, 5).map(c => c.hex || c).sort().join('+');
      if (colorHexes) {
        if (!this.patterns.has(colorHexes)) this.patterns.set(colorHexes, { pattern: colors.slice(0, 5), tags: colors.slice(0, 5), count: 0, tagFreq: new Map(), type: 'color' });
        this.patterns.get(colorHexes).count++;
      }
    }
    this._prune();
  }

  getTopPatterns(limit = 20) {
    return [...this.patterns.values()]
      .filter(p => p.count >= this.minSupport)
      .sort((a, b) => b.count - a.count)
      .slice(0, limit)
      .map(p => ({
        tags: p.tags, count: p.count, confidence: p.count / Math.max(1, p.count + this.patterns.size),
        type: p.type || 'tag'
      }));
  }

  getRelatedTags(tag, limit = 10) {
    const related = new Map();
    for (const [, entry] of this.patterns) {
      if (entry.tags.includes(tag)) {
        for (const t of entry.tags) {
          if (t !== tag) related.set(t, (related.get(t) || 0) + entry.count);
        }
      }
    }
    return [...related.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([tag]) => tag);
  }

  findPatternsByTags(tags) {
    const results = [];
    for (const [key, entry] of this.patterns) {
      if (entry.tags.some(t => tags.includes(t))) {
        results.push({ ...entry, key });
      }
    }
    return results.sort((a, b) => b.count - a.count).slice(0, 20);
  }

  _combinations(arr, k) {
    if (k < 1 || arr.length < k) return [];
    const result = [];
    const combine = (start, current) => {
      if (current.length === k) { result.push([...current]); return; }
      for (let i = start; i < arr.length; i++) {
        current.push(arr[i]);
        combine(i + 1, current);
        current.pop();
      }
    };
    combine(0, []);
    return result;
  }

  _prune() {
    if (this.patterns.size <= this.maxPatterns) return;
    const sorted = [...this.patterns.entries()].sort((a, b) => a[1].count - b[1].count);
    const toRemove = this.patterns.size - this.maxPatterns;
    for (let i = 0; i < toRemove; i++) this.patterns.delete(sorted[i][0]);
  }

  getState() {
    return { patterns: this.patterns.size, minSupport: this.minSupport, maxPatterns: this.maxPatterns };
  }
}

module.exports = DesignPatternMiner;
