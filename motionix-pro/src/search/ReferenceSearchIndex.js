const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

class ReferenceSearchIndex {
  constructor(opts = {}) {
    this.basePath = opts.searchIndexPath || './data/search_index';
    this.tagIndex = new Map();
    this.styleIndex = new Map();
    this.sourceIndex = new Map();
    this.authorIndex = new Map();
    this.allIds = new Set();
    this.maxIndexSize = opts.maxIndexSize || 200000;
    this.batchWrites = [];
  }

  async initialize() {
    if (!fs.existsSync(this.basePath)) fs.mkdirSync(this.basePath, { recursive: true });
    this._loadIndex('tags', this.tagIndex);
    this._loadIndex('styles', this.styleIndex);
    this._loadIndex('sources', this.sourceIndex);
    this._loadIndex('authors', this.authorIndex);
    this._loadIdSet();
  }

  index(ref) {
    if (this.allIds.has(ref.id)) return false;
    if (this.allIds.size >= this.maxIndexSize) return false;
    this.allIds.add(ref.id);
    this._indexTags(ref);
    this._indexStyles(ref);
    this._indexSource(ref);
    this._indexAuthor(ref);
    const line = this._toIndexLine(ref);
    this.batchWrites.push(line);
    if (this.batchWrites.length >= 100) this._flushBatch();
    return true;
  }

  indexBatch(refs) {
    let indexed = 0;
    for (const ref of refs) {
      if (this.index(ref)) indexed++;
    }
    return indexed;
  }

  searchByTag(tag, limit = 50) {
    const ids = this.tagIndex.get(tag.toLowerCase().trim());
    if (!ids) return [];
    return [...ids].slice(0, limit);
  }

  searchByTags(tags, limit = 50) {
    const matches = new Map();
    for (const tag of tags) {
      const ids = this.tagIndex.get(tag.toLowerCase().trim());
      if (!ids) continue;
      for (const id of ids) {
        matches.set(id, (matches.get(id) || 0) + 1);
      }
    }
    return [...matches.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([id]) => id);
  }

  searchByStyle(style, limit = 50) {
    const ids = this.styleIndex.get(style.toLowerCase().trim());
    if (!ids) return [];
    return [...ids].slice(0, limit);
  }

  searchBySource(source, limit = 200) {
    const ids = this.sourceIndex.get(source.toLowerCase().trim());
    if (!ids) return [];
    return [...ids].slice(0, limit);
  }

  searchByAuthor(authorName, limit = 50) {
    const ids = this.authorIndex.get(authorName.toLowerCase().trim());
    if (!ids) return [];
    return [...ids].slice(0, limit);
  }

  search(query, limit = 50) {
    const results = new Map();
    if (query.tags) {
      const byTags = this.searchByTags(
        Array.isArray(query.tags) ? query.tags : [query.tags],
        limit
      );
      for (const id of byTags) results.set(id, (results.get(id) || 0) + 3);
    }
    if (query.source) {
      const bySource = this.searchBySource(query.source, limit);
      for (const id of bySource) results.set(id, (results.get(id) || 0) + 2);
    }
    if (query.style) {
      const byStyle = this.searchByStyle(query.style, limit);
      for (const id of byStyle) results.set(id, (results.get(id) || 0) + 2);
    }
    if (query.author) {
      const byAuthor = this.searchByAuthor(query.author, limit);
      for (const id of byAuthor) results.set(id, (results.get(id) || 0) + 1);
    }
    return [...results.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([id]) => id);
  }

  count() {
    return this.allIds.size;
  }

  tagCount(tag) {
    const ids = this.tagIndex.get(tag.toLowerCase().trim());
    return ids ? ids.size : 0;
  }

  async consolidate() {
    this._flushBatch();
    this._writeIndex('tags', this.tagIndex);
    this._writeIndex('styles', this.styleIndex);
    this._writeIndex('sources', this.sourceIndex);
    this._writeIndex('authors', this.authorIndex);
    this._writeIdSet();
  }

  _indexTags(ref) {
    for (const tag of (ref.tags || [])) {
      const key = tag.toLowerCase().trim();
      if (!key) continue;
      if (!this.tagIndex.has(key)) this.tagIndex.set(key, new Set());
      this.tagIndex.get(key).add(ref.id);
    }
  }

  _indexStyles(ref) {
    for (const style of (ref.styles || [])) {
      const key = style.toLowerCase().trim();
      if (!key) continue;
      if (!this.styleIndex.has(key)) this.styleIndex.set(key, new Set());
      this.styleIndex.get(key).add(ref.id);
    }
  }

  _indexSource(ref) {
    const key = (ref.source || 'unknown').toLowerCase().trim();
    if (!this.sourceIndex.has(key)) this.sourceIndex.set(key, new Set());
    this.sourceIndex.get(key).add(ref.id);
  }

  _indexAuthor(ref) {
    const name = ref.author?.name;
    if (!name) return;
    const key = name.toLowerCase().trim();
    if (!this.authorIndex.has(key)) this.authorIndex.set(key, new Set());
    this.authorIndex.get(key).add(ref.id);
  }

  _toIndexLine(ref) {
    return JSON.stringify({
      id: ref.id, source: ref.source, tags: ref.tags, styles: ref.styles,
      author: ref.author?.name, fetchedAt: ref.fetchedAt
    }) + '\n';
  }

  _flushBatch() {
    if (this.batchWrites.length === 0) return;
    const filePath = path.join(this.basePath, `index_${Date.now()}.log`);
    fs.appendFileSync(filePath, this.batchWrites.join(''));
    this.batchWrites = [];
  }

  _loadIndex(name, map) {
    const filePath = path.join(this.basePath, `${name}.idx`);
    if (!fs.existsSync(filePath)) return;
    try {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      for (const [key, ids] of Object.entries(data)) {
        map.set(key, new Set(ids));
      }
    } catch {}
  }

  _writeIndex(name, map) {
    const data = {};
    for (const [key, ids] of map) {
      data[key] = [...ids];
    }
    fs.writeFileSync(path.join(this.basePath, `${name}.idx`), JSON.stringify(data));
  }

  _loadIdSet() {
    const filePath = path.join(this.basePath, 'ids.idx');
    if (!fs.existsSync(filePath)) return;
    try {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      this.allIds = new Set(data);
    } catch {}
  }

  _writeIdSet() {
    fs.writeFileSync(path.join(this.basePath, 'ids.idx'), JSON.stringify([...this.allIds]));
  }

  getState() {
    return {
      totalIndexed: this.allIds.size,
      tagEntries: this.tagIndex.size,
      styleEntries: this.styleIndex.size,
      sourceEntries: this.sourceIndex.size,
      authorEntries: this.authorIndex.size,
      maxIndexSize: this.maxIndexSize
    };
  }

  async destroy() {
    this._flushBatch();
    this.tagIndex.clear();
    this.styleIndex.clear();
    this.sourceIndex.clear();
    this.authorIndex.clear();
    this.allIds.clear();
  }
}

module.exports = ReferenceSearchIndex;
