const fs = require('fs');
const path = require('path');

class IncrementalVectorIndex {
  constructor(opts = {}) {
    this.basePath = opts.vectorIndexPath || './data/vector_index';
    this.dimension = opts.embeddingDimension || 128;
    this.maxVectors = opts.maxVectors || 500000;
    this.vectors = [];
    this.metadata = [];
    this.batchWrites = [];
    this.dirty = false;
    this._flushTimer = null;
  }

  async initialize() {
    if (!fs.existsSync(this.basePath)) fs.mkdirSync(this.basePath, { recursive: true });
    this._load();
    this._flushTimer = setInterval(() => this._flushBatch(), 15000);
    this._flushTimer.unref();
  }

  async insert(id, vector, meta = {}) {
    if (this.vectors.length >= this.maxVectors) return false;
    this.vectors.push(vector);
    const entry = { id, ...meta, index: this.vectors.length - 1 };
    this.metadata.push(entry);
    this.batchWrites.push(JSON.stringify({ id, vector, meta, index: this.vectors.length - 1 }) + '\n');
    this.dirty = true;
    if (this.batchWrites.length >= 50) this._flushBatch();
    return true;
  }

  async insertBatch(entries) {
    let count = 0;
    for (const e of entries) {
      if (await this.insert(e.id, e.vector, e.meta || {})) count++;
    }
    return count;
  }

  search(queryVector, k = 10) {
    if (this.vectors.length === 0) return [];
    const results = [];
    for (let i = 0; i < this.vectors.length; i++) {
      const sim = this._cosineSimilarity(queryVector, this.vectors[i]);
      results.push({ index: i, similarity: sim, metadata: this.metadata[i] || { id: `vec_${i}` } });
    }
    results.sort((a, b) => b.similarity - a.similarity);
    return results.slice(0, k);
  }

  searchWithFilter(queryVector, filterFn, k = 10) {
    const results = [];
    for (let i = 0; i < this.vectors.length; i++) {
      const meta = this.metadata[i] || {};
      if (!filterFn(meta)) continue;
      const sim = this._cosineSimilarity(queryVector, this.vectors[i]);
      results.push({ index: i, similarity: sim, metadata: meta });
    }
    results.sort((a, b) => b.similarity - a.similarity);
    return results.slice(0, k);
  }

  count() {
    return this.vectors.length;
  }

  getVector(id) {
    const meta = this.metadata.find(m => m.id === id);
    if (!meta || meta.index === undefined) return null;
    return this.vectors[meta.index] || null;
  }

  _cosineSimilarity(a, b) {
    let dot = 0, magA = 0, magB = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      magA += a[i] * a[i];
      magB += b[i] * b[i];
    }
    const mag = Math.sqrt(magA) * Math.sqrt(magB);
    return mag === 0 ? 0 : dot / mag;
  }

  _flushBatch() {
    if (this.batchWrites.length === 0) return;
    const filePath = path.join(this.basePath, `vectors_${Date.now()}.log`);
    fs.appendFileSync(filePath, this.batchWrites.join(''));
    this.batchWrites = [];
    this.dirty = false;
  }

  async consolidate() {
    this._flushBatch();
    const indexPath = path.join(this.basePath, 'index.json');
    const data = {
      dimension: this.dimension,
      count: this.vectors.length,
      maxVectors: this.maxVectors,
      updatedAt: Date.now()
    };
    fs.writeFileSync(indexPath, JSON.stringify(data));
    const vectorsPath = path.join(this.basePath, 'vectors.bin');
    const buffer = Buffer.alloc(this.vectors.length * this.dimension * 8);
    for (let i = 0; i < this.vectors.length; i++) {
      const offset = i * this.dimension * 8;
      for (let j = 0; j < this.dimension; j++) {
        buffer.writeDoubleLE(this.vectors[i][j] || 0, offset + j * 8);
      }
    }
    fs.writeFileSync(vectorsPath, buffer);
  }

  _load() {
    const indexPath = path.join(this.basePath, 'index.json');
    const vectorsPath = path.join(this.basePath, 'vectors.bin');
    if (!fs.existsSync(indexPath) || !fs.existsSync(vectorsPath)) return;
    try {
      const index = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
      this.dimension = index.dimension || this.dimension;
      const buffer = fs.readFileSync(vectorsPath);
      const count = index.count || 0;
      this.vectors = [];
      for (let i = 0; i < count; i++) {
        const vec = [];
        const offset = i * this.dimension * 8;
        for (let j = 0; j < this.dimension; j++) {
          vec.push(buffer.readDoubleLE(offset + j * 8));
        }
        this.vectors.push(vec);
      }
    } catch {}
    const logFiles = fs.readdirSync(this.basePath).filter(f => f.startsWith('vectors_') && f.endsWith('.log')).sort();
    for (const file of logFiles) {
      try {
        const content = fs.readFileSync(path.join(this.basePath, file), 'utf8');
        for (const line of content.split('\n').filter(Boolean)) {
          const entry = JSON.parse(line);
          if (this.vectors.length < this.maxVectors) {
            this.vectors.push(entry.vector);
            this.metadata.push({ id: entry.id, ...entry.meta, index: this.vectors.length - 1 });
          }
        }
      } catch {}
    }
  }

  getState() {
    return {
      count: this.vectors.length,
      dimension: this.dimension,
      maxVectors: this.maxVectors,
      batchQueue: this.batchWrites.length
    };
  }

  async destroy() {
    if (this._flushTimer) clearInterval(this._flushTimer);
    this._flushBatch();
    this.vectors = [];
    this.metadata = [];
  }
}

module.exports = IncrementalVectorIndex;
