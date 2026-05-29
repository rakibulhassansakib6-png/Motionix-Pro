class MoodBoardGenerator {
  constructor(opts = {}) {
    this.moodBoards = new Map();
    this.maxBoards = opts.maxMoodBoards || 50;
  }

  async generate(theme, refs, opts = {}) {
    const key = theme.toLowerCase().trim();
    const limit = opts.limit || 20;
    const sorted = this._scoreRefs(refs, key);
    const board = {
      id: `board_${key}_${Date.now()}`,
      theme: key,
      createdAt: Date.now(),
      refCount: sorted.length,
      dominantTags: this._dominantTags(sorted.slice(0, limit)),
      dominantStyles: this._dominantStyles(sorted.slice(0, limit)),
      colorPalette: this._aggregateColors(sorted.slice(0, limit)),
      refs: sorted.slice(0, limit).map(r => r.id),
      diversity: this._diversityScore(sorted.slice(0, limit))
    };
    if (this.moodBoards.size >= this.maxBoards) {
      const oldest = [...this.moodBoards.entries()].sort((a, b) => a[1].createdAt - b[1].createdAt)[0];
      this.moodBoards.delete(oldest[0]);
    }
    this.moodBoards.set(board.id, board);
    return board;
  }

  getBoard(id) {
    return this.moodBoards.get(id) || null;
  }

  getBoardsByTheme(theme) {
    return [...this.moodBoards.values()].filter(b => b.theme === theme.toLowerCase().trim());
  }

  async generateFromTags(tags, refStore, opts = {}) {
    const refs = await refStore({ tags });
    return this.generate(tags.join(' '), refs, opts);
  }

  _scoreRefs(refs, theme) {
    return refs.map(r => {
      const relevance = (r.tags || []).filter(t => theme.includes(t.toLowerCase())).length;
      const engagement = r.stats?.likes || 0;
      return { ...r, _score: relevance * 2 + engagement * 0.01 };
    }).sort((a, b) => b._score - a._score);
  }

  _dominantTags(refs) {
    const freq = new Map();
    for (const r of refs) {
      for (const t of (r.tags || [])) freq.set(t, (freq.get(t) || 0) + 1);
    }
    return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([tag]) => tag);
  }

  _dominantStyles(refs) {
    const freq = new Map();
    for (const r of refs) {
      for (const s of (r.styles || [])) freq.set(s, (freq.get(s) || 0) + 1);
    }
    return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([style]) => style);
  }

  _aggregateColors(refs) {
    const freq = new Map();
    for (const r of refs) {
      for (const c of (r.colors || [])) {
        const hex = c.hex || c;
        freq.set(hex, (freq.get(hex) || 0) + 1);
      }
    }
    return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([hex, count]) => ({ hex, count }));
  }

  _diversityScore(refs) {
    const uniqueTags = new Set();
    const uniqueStyles = new Set();
    for (const r of refs) {
      for (const t of (r.tags || [])) uniqueTags.add(t);
      for (const s of (r.styles || [])) uniqueStyles.add(s);
    }
    return (uniqueTags.size + uniqueStyles.size * 2) / Math.max(1, refs.length);
  }

  getState() {
    return { boards: this.moodBoards.size, maxBoards: this.maxBoards };
  }

  async destroy() {
    this.moodBoards.clear();
  }
}

module.exports = MoodBoardGenerator;
