const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');

class DiskCleanupScheduler extends EventEmitter {
  constructor(opts = {}) {
    super();
    this.targets = [];
    this.cleanupInterval = opts.cleanupInterval || 3600000;
    this.maxDiskUsageMB = opts.maxDiskUsageMB || 2048;
    this._timer = null;
  }

  registerTarget(dir, policy = {}) {
    const target = { dir, maxAge: policy.maxAge || 86400000 * 7, maxFiles: policy.maxFiles || 1000, extensions: policy.extensions || ['.json', '.log', '.tmp'], recursive: policy.recursive !== false };
    this.targets.push(target);
  }

  start() {
    if (this._timer) return;
    this._timer = setInterval(() => this.cleanup(), this.cleanupInterval);
    this._timer.unref();
    setImmediate(() => this.cleanup());
  }

  stop() {
    if (this._timer) { clearInterval(this._timer); this._timer = null; }
  }

  async cleanup() {
    let totalCleaned = 0;
    for (const target of this.targets) {
      const cleaned = this._cleanupTarget(target);
      totalCleaned += cleaned;
    }
    if (totalCleaned > 0) this.emit('cleanup:done', { filesRemoved: totalCleaned, time: Date.now() });
    return totalCleaned;
  }

  _cleanupTarget(target) {
    if (!fs.existsSync(target.dir)) return 0;
    let removed = 0;
    const files = this._walkDir(target.dir, target.recursive).filter(f => target.extensions.some(ext => f.endsWith(ext)));
    const cutoff = Date.now() - target.maxAge;
    const sorted = files.map(f => ({ path: f, mtime: fs.statSync(f).mtimeMs })).sort((a, b) => a.mtime - b.mtime);
    while (sorted.length > target.maxFiles) {
      const old = sorted.shift();
      try { fs.rmSync(old.path); removed++; } catch {}
    }
    for (const file of sorted) {
      if (file.mtime < cutoff) {
        try { fs.rmSync(file.path); removed++; } catch {}
      }
    }
    return removed;
  }

  _walkDir(dir, recursive) {
    const files = [];
    if (!fs.existsSync(dir)) return files;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory() && recursive) files.push(...this._walkDir(full, recursive));
      else if (entry.isFile()) files.push(full);
    }
    return files;
  }

  getState() {
    return { targets: this.targets.length, interval: this.cleanupInterval, running: !!this._timer };
  }

  destroy() {
    this.stop();
    this.targets = [];
    this.removeAllListeners();
  }
}

module.exports = DiskCleanupScheduler;
