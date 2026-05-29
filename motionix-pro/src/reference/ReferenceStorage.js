const fs = require('fs');
const path = require('path');
const stream = require('stream');
const UnifiedReferenceSchema = require('./UnifiedReferenceSchema');

class ReferenceStorage {
  constructor(opts = {}) {
    this.basePath = opts.basePath || './data/references';
    this.batchSize = opts.batchSize || 100;
    this.index = new Map();
    this.writeQueue = [];
    this.writeTimer = null;
    this.flushInterval = opts.flushInterval || 5000;
  }

  async initialize() {
    if (!fs.existsSync(this.basePath)) {
      fs.mkdirSync(this.basePath, { recursive: true });
    }
    this._startFlushTimer();
  }

  async store(entry) {
    const normalized = typeof entry.source === 'string'
      ? entry
      : UnifiedReferenceSchema.normalize(entry, entry.source || 'unknown');
    const validation = UnifiedReferenceSchema.validate(normalized);
    if (!validation.valid) {
      throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
    }
    this.index.set(normalized.id, Date.now());
    this.writeQueue.push(normalized);
    if (this.writeQueue.length >= this.batchSize) {
      await this.flush();
    }
  }

  async storeBatch(entries) {
    for (const entry of entries) {
      const normalized = UnifiedReferenceSchema.normalize(entry, entry.source || 'unknown');
      if (UnifiedReferenceSchema.validate(normalized).valid) {
        this.index.set(normalized.id, Date.now());
        this.writeQueue.push(normalized);
      }
    }
    if (this.writeQueue.length >= this.batchSize) {
      await this.flush();
    }
  }

  async flush() {
    if (this.writeQueue.length === 0) return;
    const batch = this.writeQueue.splice(0, this.batchSize);
    const sourceMap = new Map();
    for (const entry of batch) {
      if (!sourceMap.has(entry.source)) sourceMap.set(entry.source, []);
      sourceMap.get(entry.source).push(entry);
    }
    for (const [source, entries] of sourceMap) {
      const filePath = path.join(this.basePath, `${source}.jsonl`);
      const lineStream = entries.map(e => JSON.stringify(e) + '\n').join('');
      fs.appendFileSync(filePath, lineStream, 'utf8');
    }
  }

  async findBySource(source) {
    const filePath = path.join(this.basePath, `${source}.jsonl`);
    if (!fs.existsSync(filePath)) return [];
    return this._streamRead(filePath);
  }

  async findById(id) {
    if (!this.index.has(id)) return null;
    const source = id.split(':')[0];
    const entries = await this.findBySource(source);
    return entries.find(e => e.id === id) || null;
  }

  async streamAll(onEntry) {
    const files = fs.readdirSync(this.basePath).filter(f => f.endsWith('.jsonl'));
    for (const file of files) {
      const entries = await this._streamRead(path.join(this.basePath, file));
      for (const entry of entries) {
        if (onEntry(entry) === false) return;
      }
    }
  }

  count() {
    return this.index.size;
  }

  async countBySource(source) {
    const entries = await this.findBySource(source);
    return entries.length;
  }

  async _streamRead(filePath) {
    const content = fs.readFileSync(filePath, 'utf8');
    return content.split('\n').filter(Boolean).map(line => JSON.parse(line));
  }

  _startFlushTimer() {
    if (this.writeTimer) clearInterval(this.writeTimer);
    this.writeTimer = setInterval(() => this.flush(), this.flushInterval);
    this.writeTimer.unref();
  }

  async destroy() {
    if (this.writeTimer) clearInterval(this.writeTimer);
    await this.flush();
    this.index.clear();
  }
}

module.exports = ReferenceStorage;
