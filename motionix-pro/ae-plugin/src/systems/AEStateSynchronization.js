// AEStateSynchronization - Snapshots and restores AE composition state for safe rollback
export class AEStateSynchronization {
  constructor(plugin) {
    this.plugin = plugin
    this.ae = this.plugin.ae
    this.stateStack = []
    this.maxStates = 10
  }

  async initialize() {
    this.stateStack = []
    return this
  }

  async snapshot(compId, label) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var state = {
          time: comp.time,
          workAreaStart: comp.workAreaStart,
          workAreaDuration: comp.workAreaDuration,
          layers: []
        };
        for (var i = 1; i <= comp.layers.length; i++) {
          var layer = comp.layer(i);
          var layerState = {
            index: layer.index,
            name: layer.name,
            enabled: layer.enabled,
            locked: layer.locked,
            shy: layer.shy,
            solo: layer.solo,
            inPoint: layer.inPoint,
            outPoint: layer.outPoint,
            startTime: layer.startTime,
            stretch: layer.stretch,
            blendMode: layer.blendMode,
            opacity: layer.opacity,
            hasVideo: layer.hasVideo,
            hasAudio: layer.hasAudio,
            audioEnabled: layer.audioEnabled,
            threeDLayer: layer.threeDLayer,
            adjustmentLayer: layer.adjustmentLayer,
            guideLayer: layer.guideLayer,
            parentIndex: layer.parent ? layer.parent.index : null
          };
          state.layers.push(layerState);
        }
        JSON.stringify(state);
      }
    `
    const raw = await this.ae.executeScript(script)
    const snapshot = {
      id: Date.now().toString(),
      timestamp: new Date(),
      label: label || '',
      compId,
      data: typeof raw === 'string' ? JSON.parse(raw) : raw
    }
    this.stateStack.push(snapshot)
    if (this.stateStack.length > this.maxStates) {
      this.stateStack.shift()
    }
    return snapshot
  }

  async restore(id) {
    const snapshot = this.stateStack.find(s => s.id === id)
    if (!snapshot) {
      throw new Error(`Snapshot ${id} not found`)
    }
    return await this._restoreState(snapshot)
  }

  async restoreLatest(compId) {
    for (let i = this.stateStack.length - 1; i >= 0; i--) {
      if (this.stateStack[i].compId === compId) {
        return await this._restoreState(this.stateStack[i])
      }
    }
    throw new Error(`No snapshot found for comp ${compId}`)
  }

  async _restoreState(snapshot) {
    const state = snapshot.data
    const compId = snapshot.compId
    const layersState = JSON.stringify(state.layers)
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        comp.time = ${state.time};
        comp.workAreaStart = ${state.workAreaStart};
        comp.workAreaDuration = ${state.workAreaDuration};
        var targetLayers = ${layersState};
        for (var i = 0; i < targetLayers.length; i++) {
          var tl = targetLayers[i];
          var layer = comp.layer(tl.index);
          if (layer) {
            layer.enabled = tl.enabled;
            layer.locked = tl.locked;
            layer.shy = tl.shy;
            layer.solo = tl.solo;
            layer.inPoint = tl.inPoint;
            layer.outPoint = tl.outPoint;
            layer.startTime = tl.startTime;
            layer.stretch = tl.stretch;
            layer.blendMode = tl.blendMode;
            layer.opacity = tl.opacity;
            layer.enabled = tl.enabled;
          }
        }
      }
    `
    return await this.ae.executeScript(script)
  }

  async diff(compId, snapshotId) {
    const snapshot = this.stateStack.find(s => s.id === snapshotId)
    if (!snapshot) {
      throw new Error(`Snapshot ${snapshotId} not found`)
    }
    const current = await this.snapshot(compId, '_diff_current')
    const changes = []
    const oldLayers = snapshot.data.layers || []
    const newLayers = current.data.layers || []
    const maxLen = Math.max(oldLayers.length, newLayers.length)
    for (let i = 0; i < maxLen; i++) {
      if (!oldLayers[i]) {
        changes.push({ type: 'added', index: newLayers[i].index, name: newLayers[i].name })
      } else if (!newLayers[i]) {
        changes.push({ type: 'removed', index: oldLayers[i].index, name: oldLayers[i].name })
      } else if (oldLayers[i].name !== newLayers[i].name ||
                 oldLayers[i].enabled !== newLayers[i].enabled ||
                 oldLayers[i].inPoint !== newLayers[i].inPoint ||
                 oldLayers[i].outPoint !== newLayers[i].outPoint ||
                 oldLayers[i].opacity !== newLayers[i].opacity) {
        changes.push({ type: 'modified', index: newLayers[i].index, name: newLayers[i].name })
      }
    }
    this._removeSnapshot('_diff_current')
    return changes
  }

  _removeSnapshot(label) {
    this.stateStack = this.stateStack.filter(s => s.label !== label)
  }

  listSnapshots(compId) {
    return this.stateStack.filter(s => s.compId === compId).map(s => ({
      id: s.id,
      label: s.label,
      timestamp: s.timestamp,
      compId: s.compId
    }))
  }

  clearSnapshots(compId) {
    if (compId) {
      this.stateStack = this.stateStack.filter(s => s.compId !== compId)
    } else {
      this.stateStack = []
    }
  }

  destroy() {
    this.stateStack = []
  }
}
