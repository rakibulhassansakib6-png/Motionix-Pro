const EventEmitter = require('events')

class LiveSyncService extends EventEmitter {
  constructor(aePluginBridge, options = {}) {
    super()
    this.aePluginBridge = aePluginBridge
    this.syncInterval = options.syncInterval || 3000
    this.syncTimer = null
    this.syncing = false
    this.subscribers = new Map()
    this.lastKnownState = null
    this.changeBuffer = []
    this.flushTimer = null
    this.flushDelay = 500
    this.pollingEnabled = true
    this.consecutiveFailures = 0
    this.maxConsecutiveFailures = 5
    this.recoveryTimer = null
    this.staleStateTimeout = 60000
  }

  start() {
    if (this.syncTimer) return
    this.syncTimer = setInterval(() => this._syncCycle(), this.syncInterval)
    this.aePluginBridge.on('connected', () => this._onAEConnected())
    this.aePluginBridge.on('disconnected', () => this._onAEDisconnected())
    this.aePluginBridge.on('plugin:status', (msg) => this._handlePluginStatus(msg))
    this.aePluginBridge.on('execution:progress', (msg) => this._handleExecutionProgress(msg))

    this._staleCheckTimer = setInterval(() => this._checkStaleState(), this.staleStateTimeout)
    this.emit('sync:started', { interval: this.syncInterval })
  }

  _checkStaleState() {
    if (this.lastKnownState && !this.aePluginBridge.connected) {
      this.lastKnownState = null
      this._emit('sync:state-expired', { reason: 'connection-lost', previousState: true })
      this.emit('sync:stale-state-cleared', { timestamp: Date.now() })
    }
  }

  stop() {
    if (this.syncTimer) {
      clearInterval(this.syncTimer)
      this.syncTimer = null
    }
    if (this.flushTimer) {
      clearTimeout(this.flushTimer)
      this.flushTimer = null
    }
    if (this.recoveryTimer) {
      clearTimeout(this.recoveryTimer)
      this.recoveryTimer = null
    }
    if (this._staleCheckTimer) {
      clearInterval(this._staleCheckTimer)
      this._staleCheckTimer = null
    }
    this.emit('sync:stopped')
  }

  subscribe(channel, handler) {
    if (!this.subscribers.has(channel)) {
      this.subscribers.set(channel, new Set())
    }
    this.subscribers.get(channel).add(handler)
    return () => {
      const handlers = this.subscribers.get(channel)
      if (handlers) {
        handlers.delete(handler)
        if (handlers.size === 0) this.subscribers.delete(channel)
      }
    }
  }

  _emit(channel, data) {
    const handlers = this.subscribers.get(channel)
    if (handlers) {
      for (const handler of handlers) {
        try { handler(data) } catch {}
      }
    }
    this.emit(`sync:${channel}`, data)
    this._bufferChange(channel, data)
  }

  async _syncCycle() {
    if (this.syncing) return
    if (!this.aePluginBridge.connected) {
      this.consecutiveFailures++
      if (this.consecutiveFailures >= this.maxConsecutiveFailures) {
        this._emit('sync:backoff', { failures: this.consecutiveFailures, maxFailures: this.maxConsecutiveFailures })
        this.emit('sync:recovery-needed', { consecutiveFailures: this.consecutiveFailures })
      }
      return
    }
    this.syncing = true
    try {
      const state = await this._fetchCompositionState()
      if (state) {
        this.consecutiveFailures = 0
        if (this._hasStateChanged(state)) {
          this.lastKnownState = state
          this._emit('composition:state', state)
        }
      } else {
        this.consecutiveFailures++
      }
    } catch {
      this.consecutiveFailures++
      if (this.consecutiveFailures >= this.maxConsecutiveFailures) {
        this.pollingEnabled = false
        this.emit('sync:polling-paused', { reason: 'too-many-errors', failures: this.consecutiveFailures })
        this.recoveryTimer = setTimeout(() => {
          this.pollingEnabled = true
          this.consecutiveFailures = 0
          this.emit('sync:polling-resumed')
        }, 30000)
      }
    }
    this.syncing = false
  }

  async _fetchCompositionState() {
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
        shy: l.shy, hasVideo: l.hasVideo, hasAudio: l.hasAudio,
        inPoint: l.inPoint, outPoint: l.outPoint, startTime: l.startTime,
        opacity: l.opacity, stretch: l.stretch
      });
    }
    JSON.stringify({
      active: true, compName: comp.name, compWidth: comp.width, compHeight: comp.height,
      compDuration: comp.duration, frameRate: comp.frameRate, layerCount: comp.numLayers,
      selectedLayerCount: comp.selectedLayers ? comp.selectedLayers.length : 0,
      selectedLayerIndices: comp.selectedLayers ? (function(){ var arr=[]; for(var i=1;i<=comp.selectedLayers.length;i++) arr.push(comp.selectedLayers[i].index); return arr; })() : [],
      currentTime: comp.time, layers: layers,
      hasVideo: comp.hasVideo === undefined ? true : comp.hasVideo,
      hasAudio: comp.hasAudio === undefined ? false : comp.hasAudio,
      markers: (function(){ var arr=[]; for(var i=1;i<=comp.markerProperty.numKeys;i++) arr.push({time:comp.markerProperty.keyTime(i),label:comp.markerProperty.keyValue(i).label||''}); return arr; })()
    });
  }
} catch (e) {
  JSON.stringify({ active: false, error: e.toString() });
}`
    try {
      const result = await this.aePluginBridge.execute(script, 5000, 1)
      if (result && result.success && result.data) {
        if (typeof result.data === 'string') return JSON.parse(result.data)
        return result.data
      }
      return null
    } catch {
      return null
    }
  }

  _hasStateChanged(newState) {
    if (!this.lastKnownState) return true
    if (this.lastKnownState.compName !== newState.compName) return true
    if (this.lastKnownState.layerCount !== newState.layerCount) return true
    if (Math.abs((this.lastKnownState.currentTime || 0) - (newState.currentTime || 0)) > 0.1) return true
    if (this.lastKnownState.selectedLayerCount !== newState.selectedLayerCount) return true
    if (this.lastKnownState.compDuration !== newState.compDuration) return true
    if (this.lastKnownState.layerCount <= 20 && JSON.stringify(this.lastKnownState.layers) !== JSON.stringify(newState.layers)) return true
    if (this.lastKnownState.layerCount > 20) {
      const prevSelected = this.lastKnownState.selectedLayerIndices?.join(',')
      const newSelected = newState.selectedLayerIndices?.join(',')
      if (prevSelected !== newSelected) return true
    }
    return false
  }

  _bufferChange(channel, data) {
    this.changeBuffer.push({ channel, data, timestamp: Date.now() })
    if (!this.flushTimer) {
      this.flushTimer = setTimeout(() => this._flushChanges(), this.flushDelay)
    }
  }

  _flushChanges() {
    this.flushTimer = null
    if (this.changeBuffer.length > 0) {
      this._emit('changes:flushed', { changes: this.changeBuffer, count: this.changeBuffer.length })
      this.changeBuffer = []
    }
  }

  _onAEConnected() {
    this._emit('connection:state', { connected: true, timestamp: Date.now() })
  }

  _onAEDisconnected() {
    this._emit('connection:state', { connected: false, timestamp: Date.now() })
  }

  _handlePluginStatus(msg) {
    this._emit('plugin:status', msg.data || msg)
  }

  _handleExecutionProgress(msg) {
    this._emit('execution:progress', msg.data || msg)
  }

  forceSync() {
    return this._syncCycle()
  }

  getCurrentState() {
    return this.lastKnownState
  }

  getChangeBuffer() {
    return [...this.changeBuffer]
  }

  setPollingInterval(ms) {
    this.syncInterval = ms
    if (this.syncTimer) {
      clearInterval(this.syncTimer)
      this.syncTimer = setInterval(() => this._syncCycle(), this.syncInterval)
    }
  }

  destroy() {
    this.stop()
    this.subscribers.clear()
    this.changeBuffer = []
    this.lastKnownState = null
    this.consecutiveFailures = 0
    if (this.recoveryTimer) {
      clearTimeout(this.recoveryTimer)
      this.recoveryTimer = null
    }
    this.removeAllListeners()
  }
}

module.exports = { LiveSyncService }
