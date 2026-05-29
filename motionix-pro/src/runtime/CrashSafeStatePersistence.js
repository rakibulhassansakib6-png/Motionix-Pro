const fs = require('fs');
const path = require('path');

class CrashSafeStatePersistence {
  constructor(opts = {}) {
    this.basePath = opts.crashSafePath || './data/crash_safe';
    this.transactionLog = [];
    this.walFile = path.join(this.basePath, 'wal.log');
  }

  async initialize() {
    if (!fs.existsSync(this.basePath)) fs.mkdirSync(this.basePath, { recursive: true });
    await this.replayWAL();
  }

  async checkpoint(id, data) {
    this._appendWAL({ type: 'checkpoint', id, data });
    const filePath = path.join(this.basePath, `${id}.ckpt`);
    const tmpPath = filePath + '.tmp';
    fs.writeFileSync(tmpPath, JSON.stringify(data));
    fs.renameSync(tmpPath, filePath);
    this._appendWAL({ type: 'checkpoint_committed', id });
  }

  async persist(key, data) {
    this._appendWAL({ type: 'persist', key });
    const filePath = path.join(this.basePath, `${key}.state`);
    fs.writeFileSync(filePath, JSON.stringify(data));
  }

  async load(key) {
    const filePath = path.join(this.basePath, `${key}.state`);
    if (!fs.existsSync(filePath)) return null;
    try { return JSON.parse(fs.readFileSync(filePath, 'utf8')); } catch { return null; }
  }

  async loadCheckpoint(id) {
    const filePath = path.join(this.basePath, `${id}.ckpt`);
    if (!fs.existsSync(filePath)) return null;
    try { return JSON.parse(fs.readFileSync(filePath, 'utf8')); } catch { return null; }
  }

  async replayWAL() {
    if (!fs.existsSync(this.walFile)) return;
    const content = fs.readFileSync(this.walFile, 'utf8');
    const pending = content.split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(e => e.type === 'checkpoint');
    for (const entry of pending) {
      const ckpt = await this.loadCheckpoint(entry.id);
      if (!ckpt) {
        if (entry.data) await this.checkpoint(entry.id, entry.data);
      }
    }
    try { fs.rmSync(this.walFile); } catch {}
  }

  async deleteState(key) {
    try { fs.rmSync(path.join(this.basePath, `${key}.state`)); } catch {}
  }

  _appendWAL(entry) {
    this.transactionLog.push(entry);
    fs.appendFileSync(this.walFile, JSON.stringify(entry) + '\n');
  }

  getState() {
    return { path: this.basePath, walEntries: this.transactionLog.length };
  }

  async destroy() {
    if (fs.existsSync(this.basePath)) {
      for (const f of fs.readdirSync(this.basePath)) try { fs.rmSync(path.join(this.basePath, f)); } catch {}
    }
    this.transactionLog = [];
  }
}

module.exports = CrashSafeStatePersistence;
