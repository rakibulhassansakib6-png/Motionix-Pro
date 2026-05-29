export class WorkflowMemoryEngine {
  constructor(plugin) {
    this.plugin = plugin
    this._store = new Map()
    this._maxEntries = 50
  }

  async initialize() { return this }

  store(key, data) {
    if (this._store.size >= this._maxEntries) {
      const oldest = this._store.keys().next().value
      this._store.delete(oldest)
    }
    this._store.set(key, { data, timestamp: Date.now() })
  }

  retrieve(key) {
    const entry = this._store.get(key)
    return entry ? entry.data : null
  }

  findRecent(pattern) {
    const results = []
    for (const [key, entry] of this._store) {
      if (key.includes(pattern)) results.push({ key, ...entry.data })
       }
    return results.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)).slice(0, 10)
  }

  trackPattern(sessionId, type, metadata) {
    const patternKey = `pattern_${type}`
    const existing = this.retrieve(patternKey) || { type, occurrences: 0, samples: [] }
    existing.occurrences++
    existing.samples.push({ sessionId, metadata, timestamp: Date.now() })
    if (existing.samples.length > 10) existing.samples = existing.samples.slice(-10)
    this.store(patternKey, existing)
  }

  getStats() {
    return { entries: this._store.size, maxEntries: this._maxEntries, keys: [...this._store.keys()] }
  }

  clear() { this._store.clear() }

  destroy() { this._store.clear() }
}