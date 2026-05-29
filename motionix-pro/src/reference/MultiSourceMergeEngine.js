const fs = require('fs');
const path = require('path');
const ReferenceFingerprintSystem = require('./ReferenceFingerprintSystem');

class MultiSourceMergeEngine {
  constructor(opts = {}) {
    this.fingerprint = new ReferenceFingerprintSystem(opts);
    this.mergeStrategy = opts.mergeStrategy || 'prefer_complete';
    this.basePath = opts.mergePath || './data/merged';
    this.merged = new Map();
    this.batchWrites = [];
  }

  async initialize() {
    if (!fs.existsSync(this.basePath)) fs.mkdirSync(this.basePath, { recursive: true });
    this._loadMerged();
  }

  async merge(refs) {
    const grouped = new Map();
    for (const ref of refs) {
      const fp = this.fingerprint.compute(ref);
      if (!grouped.has(fp)) grouped.set(fp, []);
      grouped.get(fp).push(ref);
    }
    const results = [];
    for (const [fp, group] of grouped) {
      const existing = this.merged.get(fp);
      const merged = existing ? this._mergeExisting(existing, group) : this._mergeGroup(group);
      this.merged.set(fp, merged);
      results.push(merged);
    }
    this._flushBatch(results);
    return results;
  }

  async mergeStream(readStream, onMerge) {
    let buffer = '';
    let batch = [];
    for await (const chunk of readStream) {
      buffer += chunk.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const ref = JSON.parse(line);
          batch.push(ref);
          if (batch.length >= 50) {
            const merged = await this.merge(batch);
            if (onMerge) merged.forEach(m => onMerge(m));
            batch = [];
          }
        } catch {}
      }
    }
    if (batch.length > 0) {
      const merged = await this.merge(batch);
      if (onMerge) merged.forEach(m => onMerge(m));
    }
  }

  _mergeExisting(existing, newRefs) {
    const merged = { ...existing };
    for (const ref of newRefs) {
      for (const key of Object.keys(ref)) {
        if (!merged[key] && ref[key]) {
          merged[key] = ref[key];
        } else if (key === 'tags' && Array.isArray(ref.tags)) {
          merged.tags = [...new Set([...(merged.tags || []), ...ref.tags])];
        } else if (key === 'styles' && Array.isArray(ref.styles)) {
          merged.styles = [...new Set([...(merged.styles || []), ...ref.styles])];
        } else if (key === 'images' && Array.isArray(ref.images)) {
          merged.images = this._mergeImages(merged.images || [], ref.images);
        } else if (key === 'stats' && typeof ref.stats === 'object') {
          merged.stats = this._mergeStats(merged.stats || {}, ref.stats);
        }
      }
    }
    return merged;
  }

  _mergeGroup(refs) {
    if (refs.length === 1) return refs[0];
    const best = refs.reduce((a, b) => this._completeness(a) >= this._completeness(b) ? a : b);
    return this._mergeExisting(best, refs.filter(r => r !== best));
  }

  _completeness(ref) {
    let score = 0;
    if (ref.title) score += 3;
    if (ref.description) score += 2;
    if (ref.images?.length > 0) score += 3;
    if (ref.tags?.length > 0) score += 2;
    if (ref.author) score += 1;
    if (ref.stats?.likes > 0) score += 1;
    return score;
  }

  _mergeImages(a, b) {
    const seen = new Set(a.map(i => i.url));
    const merged = [...a];
    for (const img of b) {
      if (!seen.has(img.url)) {
        merged.push(img);
        seen.add(img.url);
      }
    }
    return merged.slice(0, 20);
  }

  _mergeStats(a, b) {
    return {
      likes: Math.max(a.likes || 0, b.likes || 0),
      comments: Math.max(a.comments || 0, b.comments || 0),
      views: Math.max(a.views || 0, b.views || 0),
      shares: Math.max(a.shares || 0, b.shares || 0),
      saves: Math.max(a.saves || 0, b.saves || 0)
    };
  }

  _flushBatch(results) {
    const filePath = path.join(this.basePath, 'merged_index.jsonl');
    const lines = results.map(r => JSON.stringify({ fp: this.fingerprint.compute(r), ref: r }) + '\n').join('');
    fs.appendFileSync(filePath, lines);
  }

  _loadMerged() {
    const filePath = path.join(this.basePath, 'merged_index.jsonl');
    if (!fs.existsSync(filePath)) return;
    const content = fs.readFileSync(filePath, 'utf8');
    for (const line of content.split('\n').filter(Boolean)) {
      try {
        const { fp, ref } = JSON.parse(line);
        this.merged.set(fp, ref);
      } catch {}
    }
  }

  count() {
    return this.merged.size;
  }

  async destroy() {
    this.merged.clear();
  }
}

module.exports = MultiSourceMergeEngine;
