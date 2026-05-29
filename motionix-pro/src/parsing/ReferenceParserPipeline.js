const fs = require('fs');
const path = require('path');
const MetadataExtractionEngine = require('./MetadataExtractionEngine');
const ReferenceNormalizer = require('./ReferenceNormalizer');

class ReferenceParserPipeline {
  constructor(opts = {}) {
    this.metadata = new MetadataExtractionEngine(opts);
    this.normalizer = new ReferenceNormalizer(opts);
    this.batchSize = opts.parseBatchSize || 50;
    this.strict = opts.strict !== false;
  }

  async parse(raw, source) {
    const metadata = this.metadata.extract(raw, source);
    const base = this.metadata.toBase(raw, source);
    const normalized = this.normalizer.normalize(base, metadata);
    const validation = this.normalizer.validate(normalized);
    if (!validation.valid && this.strict) {
      throw new Error(`Parse validation failed: ${validation.errors.join(', ')}`);
    }
    return { valid: validation.valid, data: normalized, errors: validation.errors };
  }

  async parseBatch(rawItems) {
    const results = [];
    for (let i = 0; i < rawItems.length; i += this.batchSize) {
      const chunk = rawItems.slice(i, i + this.batchSize);
      const parsed = await Promise.allSettled(
        chunk.map(item => this.parse(item, item._source || 'unknown'))
      );
      for (const result of parsed) {
        if (result.status === 'fulfilled') results.push(result.value);
      }
      if (i + this.batchSize < rawItems.length) {
        await new Promise(r => setImmediate(r));
      }
    }
    return results;
  }

  async parseStream(readStream, source, onEntry) {
    let buffer = '';
    let lineCount = 0;
    let batch = [];
    for await (const chunk of readStream) {
      buffer += chunk.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        lineCount++;
        try {
          const raw = JSON.parse(line);
          raw._source = raw._source || source;
          const result = await this.parse(raw, source);
          batch.push(result);
          if (batch.length >= this.batchSize) {
            for (const entry of batch) {
              if (onEntry) onEntry(entry);
            }
            batch = [];
            await new Promise(r => setImmediate(r));
          }
        } catch {}
      }
    }
    for (const entry of batch) {
      if (onEntry) onEntry(entry);
    }
    return lineCount;
  }

  async parseFile(filePath, onEntry) {
    const source = path.basename(filePath, '.jsonl');
    const stream = fs.createReadStream(filePath, { encoding: 'utf8', highWaterMark: 65536 });
    return this.parseStream(stream, source, onEntry);
  }

  getStats() {
    return {
      metadata: this.metadata.getStats(),
      normalizer: this.normalizer.getStats()
    };
  }
}

module.exports = ReferenceParserPipeline;
