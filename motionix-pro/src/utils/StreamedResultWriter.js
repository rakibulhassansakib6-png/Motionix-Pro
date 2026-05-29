const fs = require('fs');
const path = require('path');

class StreamedResultWriter {
  constructor(opts = {}) {
    this.basePath = opts.outputPath || './data/output';
    this.batchSize = opts.writeBatchSize || 50;
    this.buffers = new Map();
    this.writeQueue = [];
    this.totalWritten = 0;
    this.flushInterval = opts.flushInterval || 5000;
    this._flushTimer = null;
    this._writing = false;
  }

  async initialize() {
    if (!fs.existsSync(this.basePath)) {
      fs.mkdirSync(this.basePath, { recursive: true });
    }
    this._flushTimer = setInterval(() => this.flush(), this.flushInterval);
    this._flushTimer.unref();
  }

  async write(entry) {
    const source = entry.source || 'unknown';
    this.writeQueue.push(entry);
    this.totalWritten++;
    if (this.writeQueue.length >= this.batchSize) {
      await this.flush();
    }
  }

  async writeBatch(entries) {
    for (const entry of entries) {
      this.writeQueue.push(entry);
      this.totalWritten++;
    }
    if (this.writeQueue.length >= this.batchSize) {
      await this.flush();
    }
  }

  async flush() {
    if (this._writing || this.writeQueue.length === 0) return;
    this._writing = true;
    const batch = this.writeQueue.splice(0, this.writeQueue.length);
    const grouped = new Map();
    for (const entry of batch) {
      const source = entry.source || 'unknown';
      if (!grouped.has(source)) grouped.set(source, []);
      grouped.get(source).push(entry);
    }
    for (const [source, entries] of grouped) {
      const filePath = path.join(this.basePath, `${source}.jsonl`);
      if (!fs.existsSync(path.dirname(filePath))) {
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
      }
      const lines = entries.map(e => JSON.stringify(e) + '\n').join('');
      fs.appendFileSync(filePath, lines, 'utf8');
    }
    this._writing = false;
  }

  async streamToWriter(source, readStream) {
    const filePath = path.join(this.basePath, `${source}.jsonl`);
    if (!fs.existsSync(path.dirname(filePath))) {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
    }
    const writeStream = fs.createWriteStream(filePath, { flags: 'a' });
    return new Promise((resolve, reject) => {
      readStream.pipe(writeStream);
      readStream.on('end', () => { writeStream.end(); resolve(); });
      readStream.on('error', reject);
    });
  }

  count() {
    return this.totalWritten;
  }

  async consolidate() {
    await this.flush();
    const files = fs.readdirSync(this.basePath).filter(f => f.endsWith('.jsonl'));
    let totalLines = 0;
    for (const file of files) {
      const content = fs.readFileSync(path.join(this.basePath, file), 'utf8');
      totalLines += content.split('\n').filter(Boolean).length;
    }
    return { files: files.length, totalLines };
  }

  async destroy() {
    if (this._flushTimer) clearInterval(this._flushTimer);
    await this.flush();
    this.buffers.clear();
    this.writeQueue = [];
  }
}

module.exports = StreamedResultWriter;
