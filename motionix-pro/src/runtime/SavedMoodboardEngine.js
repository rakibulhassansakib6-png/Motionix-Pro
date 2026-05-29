const fs = require('fs');
const path = require('path');

class SavedMoodboardEngine {
  constructor(opts = {}) {
    this.basePath = opts.moodboardPath || './data/moodboards';
    this.boards = new Map();
  }

  async initialize() {
    if (!fs.existsSync(this.basePath)) fs.mkdirSync(this.basePath, { recursive: true });
    this._load();
  }

  async create(name, refs = [], metadata = {}) {
    const id = `mb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const board = {
      id, name, refs: refs.map(r => ({ id: r.id, url: r.url, title: r.title, images: (r.images || []).slice(0, 3) })),
      layout: metadata.layout || 'grid', createdAt: Date.now(), updatedAt: Date.now(),
      refCount: refs.length, tags: metadata.tags || [], ...metadata
    };
    this.boards.set(id, board);
    await this._save(id);
    return board;
  }

  async addRef(boardId, ref) {
    const board = this.boards.get(boardId);
    if (!board) return false;
    if (board.refs.some(r => r.id === ref.id)) return false;
    board.refs.push({ id: ref.id, url: ref.url, title: ref.title, images: (ref.images || []).slice(0, 3) });
    board.refCount = board.refs.length;
    board.updatedAt = Date.now();
    await this._save(boardId);
    return true;
  }

  async removeRef(boardId, refId) {
    const board = this.boards.get(boardId);
    if (!board) return false;
    board.refs = board.refs.filter(r => r.id !== refId);
    board.refCount = board.refs.length;
    board.updatedAt = Date.now();
    await this._save(boardId);
    return true;
  }

  async updateLayout(boardId, layout) {
    const board = this.boards.get(boardId);
    if (!board) return;
    board.layout = layout;
    board.updatedAt = Date.now();
    await this._save(boardId);
  }

  async delete(boardId) {
    this.boards.delete(boardId);
    try { fs.rmSync(path.join(this.basePath, `${boardId}.json`)); } catch {}
  }

  get(boardId) {
    return this.boards.get(boardId) || null;
  }

  list() {
    return [...this.boards.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  }

  getPreview(boardId) {
    const board = this.boards.get(boardId);
    if (!board) return null;
    return { id: board.id, name: board.name, refCount: board.refCount, tags: board.tags, layout: board.layout, previewImages: board.refs.slice(0, 6).map(r => r.images?.[0]?.url).filter(Boolean) };
  }

  _save(id) {
    const board = this.boards.get(id);
    if (!board) return;
    const data = { ...board, refs: board.refs.slice(0, 200) };
    fs.writeFileSync(path.join(this.basePath, `${id}.json`), JSON.stringify(data));
  }

  _load() {
    if (!fs.existsSync(this.basePath)) return;
    for (const file of fs.readdirSync(this.basePath).filter(f => f.endsWith('.json'))) {
      try { const d = JSON.parse(fs.readFileSync(path.join(this.basePath, file), 'utf8')); this.boards.set(d.id, d); } catch {}
    }
  }

  getState() {
    return { boards: this.boards.size };
  }

  destroy() { this.boards.clear(); }
}

module.exports = SavedMoodboardEngine;
