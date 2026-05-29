class CompositionStateTracker {
  constructor(aePluginBridge) {
    this.aePluginBridge = aePluginBridge
    this.state = {
      active: false,
      compName: null,
      compWidth: null,
      compHeight: null,
      compDuration: null,
      frameRate: null,
      layerCount: 0,
      selectedLayerCount: 0,
      selectedLayerIndices: [],
      currentTime: 0,
      layers: [],
      markers: [],
      hasVideo: false,
      hasAudio: false,
      lastUpdated: null
    }
    this.history = []
    this.maxHistory = 100
    this.changeCount = 0
  }

  async refresh() {
    if (!this.aePluginBridge || !this.aePluginBridge.connected) return this.state
    const script = `
try {
  var comp = app.project.activeItem;
  if (!comp || !(comp instanceof CompItem)) {
    JSON.stringify({ active: false, error: "No active comp" });
  } else {
    var layers = [];
    for (var i = 1; i <= comp.numLayers; i++) {
      var l = comp.layer(i);
      layers.push({
        index: i, name: l.name, enabled: l.enabled, locked: l.locked,
        shy: l.shy, solo: l.solo, hasVideo: l.hasVideo, hasAudio: l.hasAudio,
        inPoint: l.inPoint, outPoint: l.outPoint, startTime: l.startTime,
        opacity: l.opacity, stretch: l.stretch, label: l.label || 0,
        nullLayer: l.nullLayer || false, adjustmentLayer: l.adjustmentLayer || false,
        guideLayer: l.guideLayer || false
      });
    }
    JSON.stringify({
      active: true, compName: comp.name, compWidth: comp.width, compHeight: comp.height,
      compDuration: comp.duration, frameRate: comp.frameRate, layerCount: comp.numLayers,
      selectedLayerCount: comp.selectedLayers ? comp.selectedLayers.length : 0,
      selectedLayerIndices: comp.selectedLayers ? (function(){ var arr=[]; for(var i=1;i<=comp.selectedLayers.length;i++) arr.push(comp.selectedLayers[i].index); return arr; })() : [],
      currentTime: comp.time, layers: layers,
      hasVideo: true, hasAudio: false,
      markers: (function(){ var arr=[]; try{for(var i=1;i<=comp.markerProperty.numKeys;i++) arr.push({time:comp.markerProperty.keyTime(i),label:comp.markerProperty.keyValue(i).label||'',duration:comp.markerProperty.keyValue(i).duration||0});}catch(e){} return arr; })()
    });
  }
} catch (e) {
  JSON.stringify({ active: false, error: e.toString() });
}`
    try {
      const result = await this.aePluginBridge.execute(script, 5000, 1)
      if (result && result.success && result.data) {
        const newState = typeof result.data === 'string' ? JSON.parse(result.data) : result.data
        this._updateState(newState)
      }
    } catch {}
    return this.state
  }

  _updateState(newState) {
    const prevState = { ...this.state }
    this.state = { ...newState, lastUpdated: Date.now() }
    this.changeCount++
    this.history.push({ state: { ...this.state }, timestamp: Date.now() })
    if (this.history.length > this.maxHistory) this.history.shift()
    return this._detectChanges(prevState, this.state)
  }

  _detectChanges(prev, next) {
    const changes = []
    if (prev.compName !== next.compName) changes.push({ type: 'comp-name', from: prev.compName, to: next.compName })
    if (prev.layerCount !== next.layerCount) changes.push({ type: 'layer-count', from: prev.layerCount, to: next.layerCount })
    if (prev.selectedLayerCount !== next.selectedLayerCount) changes.push({ type: 'selection', from: prev.selectedLayerCount, to: next.selectedLayerCount })
    if (Math.abs((prev.currentTime || 0) - (next.currentTime || 0)) > 0.5) changes.push({ type: 'timeline-position', from: prev.currentTime, to: next.currentTime })
    if (prev.compDuration !== next.compDuration) changes.push({ type: 'duration', from: prev.compDuration, to: next.compDuration })
    if (JSON.stringify(prev.layers) !== JSON.stringify(next.layers)) {
      const removed = prev.layers.filter(l => !next.layers.some(nl => nl.index === l.index))
      const added = next.layers.filter(l => !prev.layers.some(pl => pl.index === l.index))
      const modified = next.layers.filter(nl => {
        const pl = prev.layers.find(l => l.index === nl.index)
        return pl && (pl.name !== nl.name || pl.opacity !== nl.opacity || pl.enabled !== nl.enabled || pl.locked !== nl.locked)
      })
      if (removed.length > 0) changes.push({ type: 'layers-removed', count: removed.length, layers: removed.map(l => ({ index: l.index, name: l.name })) })
      if (added.length > 0) changes.push({ type: 'layers-added', count: added.length, layers: added.map(l => ({ index: l.index, name: l.name })) })
      if (modified.length > 0) changes.push({ type: 'layers-modified', count: modified.length, layers: modified.map(l => ({ index: l.index, name: l.name, opacity: l.opacity, enabled: l.enabled })) })
    }
    return changes
  }

  getSnapshotState() {
    return {
      compName: this.state.compName,
      compWidth: this.state.compWidth,
      compHeight: this.state.compHeight,
      compDuration: this.state.compDuration,
      frameRate: this.state.frameRate,
      layerCount: this.state.layerCount,
      selectedLayerCount: this.state.selectedLayerCount,
      currentTime: this.state.currentTime,
      lastUpdated: this.state.lastUpdated
    }
  }

  getLayerSummary() {
    return this.state.layers.map(l => ({
      index: l.index, name: l.name, type: l.nullLayer ? 'null' : l.adjustmentLayer ? 'adjustment' : l.guideLayer ? 'guide' : l.hasVideo ? 'video' : 'other',
      enabled: l.enabled, locked: l.locked, opacity: l.opacity
    }))
  }

  getRecentChanges(limit = 10) {
    const allChanges = []
    for (const entry of this.history.slice(-limit)) {
      allChanges.push(...this._detectChanges(this.history[this.history.indexOf(entry) - 1]?.state || {}, entry.state))
    }
    return allChanges.slice(-limit)
  }

  getHistory(duration = 60000) {
    const cutoff = Date.now() - duration
    return this.history.filter(h => h.timestamp >= cutoff)
  }

  reset() {
    this.state = {
      active: false, compName: null, compWidth: null, compHeight: null,
      compDuration: null, frameRate: null, layerCount: 0, selectedLayerCount: 0,
      selectedLayerIndices: [], currentTime: 0, layers: [], markers: [],
      hasVideo: false, hasAudio: false, lastUpdated: null
    }
    this.history = []
    this.changeCount = 0
  }

  destroy() {
    this.reset()
  }
}

module.exports = { CompositionStateTracker }
