const fs = require('fs');
const path = require('path');

class ReferenceCollectionManager {
  constructor(opts = {}) {
    this.basePath = opts.collectionsPath || './data/collections';
    this.collections = new Map();
  }

  async initialize() {
    if (!fs.existsSync(this.basePath)) fs.mkdirSync(this.basePath, { recursive: true });
    this._load();
  }

  async create(name, metadata = {}) {
    const id = `col_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const collection = { id, name, refs: [], createdAt: Date.now(), updatedAt: Date.now(), refCount: 0, ...metadata };
    this.collections.set(id, collection);
    await this._save(id);
    return collection;
  }

  async addRef(collectionId, ref) {
    const col = this.collections.get(collectionId);
    if (!col) return false;
    if (col.refs.some(r => r.id === ref.id)) return false;
    col.refs.push(ref);
    col.refCount = col.refs.length;
    col.updatedAt = Date.now();
    if (col.refs.length > 500) col.refs = col.refs.slice(-500);
    await this._save(collectionId);
    return true;
  }

  async removeRef(collectionId, refId) {
    const col = this.collections.get(collectionId);
    if (!col) return false;
    const before = col.refs.length;
    col.refs = col.refs.filter(r => r.id !== refId);
    col.refCount = col.refs.length;
    col.updatedAt = Date.now();
    if (col.refs.length !== before) { await this._save(collectionId); return true; }
    return false;
  }

  async delete(collectionId) {
    this.collections.delete(collectionId);
    const fp = path.join(this.basePath, `${collectionId}.json`);
    try { fs.rmSync(fp); } catch {}
  }

  get(collectionId) {
    return this.collections.get(collectionId) || null;
  }

  list() {
    return [...this.collections.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  }

  searchRefs(collectionId, query) {
    const col = this.collections.get(collectionId);
    if (!col) return [];
    const q = query.toLowerCase();
    return col.refs.filter(r =>
      (r.title || '').toLowerCase().includes(q) ||
      (r.tags || []).some(t => t.toLowerCase().includes(q))
    );
  }

  _save(id) {
    const col = this.collections.get(id);
    if (!col) return;
    const data = { ...col, refs: col.refs.slice(0, 500) };
    fs.writeFileSync(path.join(this.basePath, `${id}.json`), JSON.stringify(data));
  }

  _load() {
    if (!fs.existsSync(this.basePath)) return;
    const files = fs.readdirSync(this.basePath).filter(f => f.endsWith('.json'));
    for (const file of files) {
      try {
        const data = JSON.parse(fs.readFileSync(path.join(this.basePath, file), 'utf8'));
        this.collections.set(data.id, data);
      } catch {}
    }
  }

  getState() {
    return { collections: this.collections.size };
  }

  destroy() {
    this.collections.clear();
  }
}

module.exports = ReferenceCollectionManager;
