class WorkspaceMemoryLayer {
  constructor(opts = {}) {
    this.maxItems = opts.maxMemoryItems || 5000;
    this.data = new Map();
    this.accessOrder = [];
    this.hydrated = false;
  }

  async hydrate(loadFn) {
    if (this.hydrated) return;
    const items = await loadFn();
    for (const item of items) this.data.set(item.id, item);
    this.accessOrder = [...this.data.keys()];
    this.hydrated = true;
  }

  get(id) {
    const item = this.data.get(id);
    if (item) this._touch(id);
    return item || null;
  }

  set(id, value) {
    if (this.data.size >= this.maxItems) this._evict();
    this.data.set(id, value);
    this._touch(id);
  }

  delete(id) {
    this.data.delete(id);
    this.accessOrder = this.accessOrder.filter(k => k !== id);
  }

  has(id) {
    return this.data.has(id);
  }

  find(predicate) {
    const results = [];
    for (const item of this.data.values()) {
      if (predicate(item)) results.push(item);
      if (results.length >= 100) break;
    }
    return results;
  }

  keys() {
    return [...this.data.keys()];
  }

  count() {
    return this.data.size;
  }

  async dehydrate(saveFn) {
    const items = [...this.data.values()];
    await saveFn(items);
  }

  clear() {
    this.data.clear();
    this.accessOrder = [];
    this.hydrated = false;
  }

  _touch(id) {
    this.accessOrder = this.accessOrder.filter(k => k !== id);
    this.accessOrder.push(id);
  }

  _evict() {
    const toRemove = Math.ceil(this.maxItems * 0.2);
    for (let i = 0; i < toRemove; i++) {
      const key = this.accessOrder.shift();
      if (key) this.data.delete(key);
    }
  }

  getState() {
    return { count: this.data.size, maxItems: this.maxItems, hydrated: this.hydrated };
  }

  destroy() {
    this.clear();
  }
}

module.exports = WorkspaceMemoryLayer;
