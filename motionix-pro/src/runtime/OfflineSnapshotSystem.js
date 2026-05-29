const fs = require('fs');
const path = require('path');

class OfflineSnapshotSystem {
  constructor(opts = {}) {
    this.basePath = opts.snapshotPath || './data/snapshots';
    this.maxSnapshots = opts.maxSnapshots || 10;
  }

  async initialize() {
    if (!fs.existsSync(this.basePath)) fs.mkdirSync(this.basePath, { recursive: true });
  }

  async create(data, label = '') {
    const id = `snap_${Date.now()}`;
    const snapshot = { id, label, createdAt: Date.now(), data };
    const filePath = path.join(this.basePath, `${id}.json`);
    fs.writeFileSync(filePath, JSON.stringify(snapshot));
    this._prune();
    return id;
  }

  async load(id) {
    const filePath = path.join(this.basePath, `${id}.json`);
    if (!fs.existsSync(filePath)) return null;
    try { return JSON.parse(fs.readFileSync(filePath, 'utf8')); } catch { return null; }
  }

  async loadLatest() {
    const snapshots = this.list();
    if (snapshots.length === 0) return null;
    return snapshots[0];
  }

  list() {
    if (!fs.existsSync(this.basePath)) return [];
    return fs.readdirSync(this.basePath).filter(f => f.endsWith('.json'))
      .map(f => { try { const d = JSON.parse(fs.readFileSync(path.join(this.basePath, f), 'utf8')); return { id: d.id, label: d.label, createdAt: d.createdAt, size: JSON.stringify(d.data).length }; } catch { return null; } })
      .filter(Boolean).sort((a, b) => b.createdAt - a.createdAt);
  }

  async delete(id) {
    try { fs.rmSync(path.join(this.basePath, `${id}.json`)); } catch {}
  }

  _prune() {
    const files = fs.readdirSync(this.basePath).filter(f => f.endsWith('.json')).sort();
    while (files.length > this.maxSnapshots) {
      const old = files.shift();
      try { fs.rmSync(path.join(this.basePath, old)); } catch {}
    }
  }

  getState() {
    return { path: this.basePath, maxSnapshots: this.maxSnapshots, current: this.list().length };
  }

  async destroy() {
    if (fs.existsSync(this.basePath)) {
      for (const f of fs.readdirSync(this.basePath).filter(f => f.endsWith('.json'))) {
        try { fs.rmSync(path.join(this.basePath, f)); } catch {}
      }
    }
  }
}

module.exports = OfflineSnapshotSystem;
