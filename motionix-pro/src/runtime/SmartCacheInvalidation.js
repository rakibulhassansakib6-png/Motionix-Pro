class SmartCacheInvalidation {
  constructor(opts = {}) {
    this.registrations = new Map();
    this.dependencies = new Map();
    this.invalidationLog = [];
    this.maxLogSize = opts.maxInvalidationLog || 1000;
  }

  register(key, dependsOn = []) {
    this.registrations.set(key, { key, dependsOn, lastInvalidated: 0 });
    for (const dep of dependsOn) {
      if (!this.dependencies.has(dep)) this.dependencies.set(dep, new Set());
      this.dependencies.get(dep).add(key);
    }
  }

  invalidate(dependencyKey) {
    const affected = this.dependencies.get(dependencyKey);
    if (!affected) return [];
    const invalidated = [];
    for (const key of affected) {
      const entry = this.registrations.get(key);
      if (entry) {
        entry.lastInvalidated = Date.now();
        invalidated.push(key);
      }
    }
    this._log({ dependencyKey, invalidated, time: Date.now() });
    return invalidated;
  }

  invalidateAll() {
    const all = [...this.registrations.keys()];
    for (const [, entry] of this.registrations) entry.lastInvalidated = Date.now();
    this._log({ dependencyKey: '*', invalidated: all, time: Date.now() });
    return all;
  }

  isStale(key, maxAgeMs = 60000) {
    const entry = this.registrations.get(key);
    if (!entry) return true;
    return Date.now() - entry.lastInvalidated > maxAgeMs;
  }

  getStaleKeys(maxAgeMs = 60000) {
    const stale = [];
    for (const [key, entry] of this.registrations) {
      if (Date.now() - entry.lastInvalidated > maxAgeMs) stale.push(key);
    }
    return stale;
  }

  getDependents(key) {
    return [...(this.dependencies.get(key) || [])];
  }

  getInvalidationCount(key) {
    const entry = this.registrations.get(key);
    return entry ? entry.lastInvalidated > 0 ? 1 : 0 : 0;
  }

  _log(entry) {
    this.invalidationLog.push(entry);
    if (this.invalidationLog.length > this.maxLogSize) this.invalidationLog.shift();
  }

  getState() {
    return { registrations: this.registrations.size, dependencies: this.dependencies.size, logSize: this.invalidationLog.length };
  }

  destroy() {
    this.registrations.clear();
    this.dependencies.clear();
    this.invalidationLog = [];
  }
}

module.exports = SmartCacheInvalidation;
