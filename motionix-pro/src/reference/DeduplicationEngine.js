const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

class DeduplicationEngine {
  constructor(opts = {}) {
    this.basePath = opts.dedupPath || './data/dedup';
    this.seen = new Set();
    this.index = new Map();
    this.batchWrites = [];
    this.flushInterval = opts.flushInterval || 10000;
    this._flushTimer = null;
    this._dirty = false;
  }

  async initialize() {
    if (!fs.existsSync(this.basePath)) {
      fs.mkdirSync(this.basePath, { recursive: true });
    }
    this._loadIndex();
    this._startFlush();
  }

  fingerprint(raw, source) {
    const id = raw.id || raw.externalId || '';
    const url = raw.url || raw.permalink || '';
    const title = (raw.title || '').slice(0, 100);
    const combined = `${source}:${id}:${url}:${title}`;
    return crypto.createHash('md5').update(combined).digest('hex');
  }

  async isDuplicate(fingerprint) {
    if (this.seen.has(fingerprint)) return true;
    if (this._checkIndex(fingerprint)) return true;
    return false;
  }

  markProcessed(fingerprint, referenceId) {
    this.seen.add(fingerprint);
    this.index.set(fingerprint, { id: referenceId, time: Date.now() });
    this.batchWrites.push(`${fingerprint},${referenceId},${Date.now()}\n`);
    this._dirty = true;
    if (this.batchWrites.length >= 500) this._flushWrites();
  }

  markBatchProcessed(entries) {
    for (const { fingerprint, referenceId } of entries) {
      this.seen.add(fingerprint);
      this.index.set(fingerprint, { id: referenceId, time: Date.now() });
      this.batchWrites.push(`${fingerprint},${referenceId},${Date.now()}\n`);
    }
    this._dirty = true;
    if (this.batchWrites.length >= 500) this._flushWrites();
  }

  async isProcessed(referenceId) {
    for (const [, entry] of this.index) {
      if (entry.id === referenceId) return true;
    }
    return false;
  }

  count() {
    return this.index.size;
  }

  _checkIndex(fp) {
    return this.index.has(fp);
  }

  _flushWrites() {
    if (this.batchWrites.length === 0) return;
    const filePath = path.join(this.basePath, `dedup_${Date.now()}.log`);
    const data = this.batchWrites.splice(0, this.batchWrites.length).join('');
    fs.appendFileSync(filePath, data, 'utf8');
  }

  _loadIndex() {
    if (!fs.existsSync(this.basePath)) return;
    const files = fs.readdirSync(this.basePath).filter(f => f.endsWith('.log')).sort();
    for (const file of files.slice(-5)) {
      const content = fs.readFileSync(path.join(this.basePath, file), 'utf8');
      for (const line of content.split('\n').filter(Boolean)) {
        const parts = line.split(',');
        if (parts.length >= 2) {
          this.index.set(parts[0], { id: parts[1], time: parseInt(parts[2]) || 0 });
        }
      }
    }
  }

  async consolidate() {
    this._flushWrites();
    const consolidated = path.join(this.basePath, 'dedup_index.csv');
    let lineCount = 0;
    const stream = fs.createWriteStream(consolidated, { flags: 'w' });
    for (const [fp, meta] of this.index) {
      stream.write(`${fp},${meta.id},${meta.time}\n`);
      lineCount++;
      if (lineCount % 10000 === 0) await new Promise(r => setImmediate(r));
    }
    stream.end();
    await new Promise(r => stream.on('finish', r));
    const oldFiles = fs.readdirSync(this.basePath).filter(f => f.endsWith('.log'));
    for (const f of oldFiles) fs.rmSync(path.join(this.basePath, f));
  }

  _startFlush() {
    this._flushTimer = setInterval(() => {
      if (this._dirty) this._flushWrites();
      this._dirty = false;
    }, this.flushInterval);
    this._flushTimer.unref();
  }

  async destroy() {
    if (this._flushTimer) clearInterval(this._flushTimer);
    this._flushWrites();
    this.seen.clear();
    this.index.clear();
  }
}

module.exports = DeduplicationEngine;
