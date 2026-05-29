export class SnapshotRecovery {
  constructor(plugin) {
    this.plugin = plugin
    this.snapshots = []
    this.maxDepth = 20
    this.autoCaptureInterval = null
    this.autoCaptureMs = 30000
    this.listeners = new Map()
  }

  async initialize() {
    this._startAutoCapture()
  }

  async capture(label) {
    const systemsState = {}
    for (const [name, system] of Object.entries(this.plugin.systems)) {
      if (typeof system.getState === 'function') {
        systemsState[name] = system.getState()
      } else {
        systemsState[name] = this._captureGenericSystem(system)
      }
    }

    const aeMeta = await this._captureAEMeta()
    const pipelineState = this._capturePipelineState()

    const snapshot = {
      id: `snap_${Date.now()}`,
      label: label || `auto_snapshot_${this.snapshots.length + 1}`,
      timestamp: Date.now(),
      systems: systemsState,
      ae: aeMeta,
      pipeline: pipelineState,
      size: 0
    }
    snapshot.size = this._estimateSize(snapshot)

    this.snapshots.push(snapshot)
    this._prune()
    return snapshot.id
  }

  async recover(snapshotId) {
    const idx = this.snapshots.findIndex(s => s.id === snapshotId)
    if (idx === -1) throw new Error(`Snapshot not found: ${snapshotId}`)

    const snapshot = this.snapshots[idx]
    const results = []

    for (const [name, state] of Object.entries(snapshot.systems)) {
      const system = this.plugin.getSystem(name)
      if (system && typeof system.restoreState === 'function') {
        await system.restoreState(state)
        results.push({ system: name, restored: true })
      } else if (system) {
        results.push({ system: name, restored: false, reason: 'no restoreState method' })
      }
    }

    return { snapshotId, restored: results.length, details: results, timestamp: snapshot.timestamp }
  }

  list() {
    return this.snapshots.map(s => ({
      id: s.id,
      label: s.label,
      timestamp: s.timestamp,
      age: Date.now() - s.timestamp,
      systemCount: Object.keys(s.systems).length,
      size: s.size
    }))
  }

  getLatest() {
    if (this.snapshots.length === 0) return null
    return this.snapshots[this.snapshots.length - 1]
  }

  async recoverLatest() {
    if (this.snapshots.length === 0) return null
    return await this.recover(this.snapshots[this.snapshots.length - 1].id)
  }

  prune(maxCount) {
    const target = maxCount || this.maxDepth
    while (this.snapshots.length > target) {
      this.snapshots.shift()
    }
    return this.snapshots.length
  }

  clear() {
    this.snapshots = []
  }

  async captureOnError(error) {
    return await this.capture(`crash_recovery_${Date.now()}`)
  }

  async mergeRecentSnapshots(count) {
    if (count < 2 || this.snapshots.length < count) return null
    const recent = this.snapshots.slice(-count)
    const mergedSystems = {}

    for (const snap of recent) {
      for (const [name, state] of Object.entries(snap.systems)) {
        mergedSystems[name] = state
      }
    }

    const merged = {
      id: `snap_merged_${Date.now()}`,
      label: `merged_${count}_snapshots`,
      timestamp: Date.now(),
      systems: mergedSystems,
      ae: recent[recent.length - 1].ae,
      pipeline: recent[recent.length - 1].pipeline,
      size: 0
    }
    merged.size = this._estimateSize(merged)
    this.snapshots.push(merged)
    this._prune()
    return merged.id
  }

  _captureGenericSystem(system) {
    const state = {}
    for (const key of Object.keys(system)) {
      const val = system[key]
      if (typeof val !== 'function' && typeof val !== 'symbol') {
        try {
          state[key] = JSON.parse(JSON.stringify(val))
        } catch {
          state[key] = String(val)
        }
      }
    }
    return state
  }

  async _captureAEMeta() {
    try {
      const script = `
        var comp = app.project.activeItem;
        if (!comp) return JSON.stringify({ active: false });
        JSON.stringify({
          active: true,
          name: comp.name,
          duration: comp.duration,
          frameRate: comp.frameRate,
          numLayers: comp.layers.length,
          width: comp.width,
          height: comp.height
        });
      `
      const raw = await this.plugin.ae.executeScript(script)
      return raw ? JSON.parse(raw) : { active: false }
    } catch {
      return { active: false, error: 'AE unavailable' }
    }
  }

  _capturePipelineState() {
    const perf = this.plugin.getSystem('performance')
    if (!perf) return {}
    return {
      activeStages: Array.from(perf.stages.keys()),
      config: perf.config
    }
  }

  _estimateSize(obj) {
    try {
      return JSON.stringify(obj).length
    } catch {
      return 0
    }
  }

  _startAutoCapture() {
    this.autoCaptureInterval = setInterval(() => {
      this.capture('auto_periodic')
    }, this.autoCaptureMs)
  }

  _stopAutoCapture() {
    if (this.autoCaptureInterval) {
      clearInterval(this.autoCaptureInterval)
      this.autoCaptureInterval = null
    }
  }

  _prune() {
    this.prune(this.maxDepth)
  }

  destroy() {
    this._stopAutoCapture()
    this.clear()
    this.listeners.clear()
  }
}