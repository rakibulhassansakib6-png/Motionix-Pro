const fs = require('fs');
const path = require('path');

class LocalSearchAccelerationLayer {
  constructor(opts = {}) {
    this.basePath = opts.localSearchPath || './data/local_search';
    this.index = new Map();
    this.ready = false;
  }

  async initialize() {
    if (!fs.existsSync(this.basePath)) fs.mkdirSync(this.basePath, { recursive: true });
    this._load();
    this.ready = true;
  }

  indexRef(ref) {
    const id = ref.id;
    const text = [
      ref.title || '', ref.description || '',
      ...(ref.tags || []), ...(ref.styles || []),
      ref.author?.name || '', ref.source || ''
    ].join(' ').toLowerCase();
    const tokens = [...new Set(text.split(/\W+/).filter(t => t.length > 1))];
    this.index.set(id, { id, tokens, source: ref.source, tags: ref.tags, styles: ref.styles });
  }

  indexBatch(refs) {
    for (const r of refs) this.indexRef(r);
  }

  search(query, limit = 30) {
    const qTokens = query.toLowerCase().split(/\W+/).filter(t => t.length > 1);
    if (qTokens.length === 0) return [];
    const scores = new Map();
    for (const [, entry] of this.index) {
      let score = 0;
      for (const qt of qTokens) {
        if (entry.tokens.some(t => t.startsWith(qt))) score += 2;
        else if (entry.tokens.some(t => t.includes(qt))) score += 1;
        if ((entry.tags || []).some(t => t.toLowerCase().includes(qt))) score += 3;
        if ((entry.styles || []).some(s => s.toLowerCase().includes(qt))) score += 2;
      }
      if (score > 0) scores.set(entry.id, score);
    }
    return [...scores.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([id]) => id);
  }

  filterBySource(source) {
    return [...this.index.values()].filter(e => e.source === source).map(e => e.id);
  }

  filterByTag(tag) {
    const t = tag.toLowerCase();
    return [...this.index.values()].filter(e => (e.tags || []).some(tg => tg.toLowerCase() === t)).map(e => e.id);
  }

  count() {
    return this.index.size;
  }

  async persist() {
    const data = {};
    for (const [id, entry] of this.index) data[id] = entry;
    fs.writeFileSync(path.join(this.basePath, 'search_index.json'), JSON.stringify(data));
  }

  _load() {
    const fp = path.join(this.basePath, 'search_index.json');
    if (!fs.existsSync(fp)) return;
    try {
      const data = JSON.parse(fs.readFileSync(fp, 'utf8'));
      for (const [id, entry] of Object.entries(data)) this.index.set(id, entry);
    } catch {}
  }

  getState() {
    return { entries: this.index.size, ready: this.ready };
  }

  destroy() {
    this.index.clear();
    this.ready = false;
  }
}

module.exports = LocalSearchAccelerationLayer;
