const EventEmitter = require('events')
const path = require('path')
const fs = require('fs')

const RENDER_DIR = path.resolve(__dirname, '../../data/renders')

class RenderPipelineService extends EventEmitter {
  constructor(aePluginBridge, snapshotService, jsxBuilder) {
    super()
    this.aePluginBridge = aePluginBridge
    this.snapshotService = snapshotService
    this.jsxBuilder = jsxBuilder
    this.renderQueue = []
    this.processing = false
    this.renderHistory = []
    this.maxHistory = 100
    this.duplicateTracker = new Map()
    this.duplicateWindow = 15000
    this.maxQueueSize = 50
    this._ensureDir()
  }

  _ensureDir() {
    if (!fs.existsSync(RENDER_DIR)) {
      fs.mkdirSync(RENDER_DIR, { recursive: true })
    }
  }

  _isDuplicateRender(type, compName) {
    const key = type + '::' + compName
    const existing = this.duplicateTracker.get(key)
    if (existing && (Date.now() - existing.timestamp) < this.duplicateWindow) {
      return true
    }
    this.duplicateTracker.set(key, { timestamp: Date.now() })
    if (this.duplicateTracker.size > 100) {
      const cutoff = Date.now() - 60000
      for (const [k, v] of this.duplicateTracker) {
        if (v.timestamp < cutoff) this.duplicateTracker.delete(k)
      }
    }
    return false
  }

  _validateRenderOptions(options) {
    if (!options) throw new Error('Render options required')
    return true
  }

  enqueuePreview(options = {}) {
    this._validateRenderOptions(options)
    if (this._isDuplicateRender('preview', options.compName || '')) {
      this.emit('render:duplicate-blocked', { type: 'preview', compName: options.compName })
      return null
    }
    if (this.renderQueue.length >= this.maxQueueSize) {
      this.emit('render:queue-full', { size: this.renderQueue.length })
      throw new Error('Render queue full (' + this.maxQueueSize + ' max)')
    }
    const entry = {
      id: 'render_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      type: 'preview',
      status: 'queued',
      compName: options.compName || '',
      outputFormat: options.outputFormat || 'png',
      priority: options.priority || 0,
      metadata: options.metadata || {},
      queuedAt: Date.now(),
      startedAt: null,
      completedAt: null,
      progress: 0,
      error: null,
      result: null
    }
    this.renderQueue.push(entry)
    this.renderQueue.sort((a, b) => b.priority - a.priority)
    this.emit('render:queued', { id: entry.id, compName: entry.compName, format: entry.outputFormat })
    if (!this.processing) this._processQueue()
    return entry.id
  }

  enqueueFinalRender(options = {}) {
    this._validateRenderOptions(options)
    if (this._isDuplicateRender('final', options.compName || '')) {
      this.emit('render:duplicate-blocked', { type: 'final', compName: options.compName })
      return null
    }
    if (this.renderQueue.length >= this.maxQueueSize) {
      this.emit('render:queue-full', { size: this.renderQueue.length })
      throw new Error('Render queue full (' + this.maxQueueSize + ' max)')
    }
    const entry = {
      id: 'render_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      type: 'final',
      status: 'queued',
      compName: options.compName || '',
      outputFormat: options.outputFormat || 'h264',
      outputPreset: options.outputPreset || 'best',
      outputPath: options.outputPath || this._generateOutputPath(options.compName || 'render'),
      priority: options.priority || 1,
      metadata: options.metadata || {},
      settings: options.renderSettings || {},
      queuedAt: Date.now(),
      startedAt: null,
      completedAt: null,
      progress: 0,
      error: null,
      result: null
    }
    this.renderQueue.push(entry)
    this.renderQueue.sort((a, b) => b.priority - a.priority)
    this.emit('render:queued', { id: entry.id, compName: entry.compName, format: entry.outputFormat, type: 'final' })
    if (!this.processing) this._processQueue()
    return entry.id
  }

  enqueueMultiFramePreview(options = {}) {
    this._validateRenderOptions(options)
    if (this._isDuplicateRender('multi-preview', options.compName || '')) {
      this.emit('render:duplicate-blocked', { type: 'multi-preview', compName: options.compName })
      return null
    }
    if (this.renderQueue.length >= this.maxQueueSize) {
      this.emit('render:queue-full', { size: this.renderQueue.length })
      throw new Error('Render queue full (' + this.maxQueueSize + ' max)')
    }
    const entry = {
      id: 'render_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      type: 'multi-preview',
      status: 'queued',
      compName: options.compName || '',
      frameCount: options.frameCount || 10,
      frameInterval: options.frameInterval || null,
      outputFormat: 'png',
      priority: options.priority || 0,
      metadata: options.metadata || {},
      queuedAt: Date.now(),
      startedAt: null,
      completedAt: null,
      progress: 0,
      error: null,
      result: null,
      frames: []
    }
    this.renderQueue.push(entry)
    this.renderQueue.sort((a, b) => b.priority - a.priority)
    this.emit('render:queued', { id: entry.id, compName: entry.compName, type: 'multi-preview' })
    if (!this.processing) this._processQueue()
    return entry.id
  }

  async _processQueue() {
    if (this.processing || this.renderQueue.length === 0) return
    this.processing = true
    while (this.renderQueue.length > 0) {
      const entry = this.renderQueue[0]

      if (Date.now() - entry.queuedAt > 600000) {
        entry.status = 'expired'
        entry.error = 'Render queue entry expired (10min timeout)'
        this.renderQueue.shift()
        this.emit('render:expired', { id: entry.id, type: entry.type })
        continue
      }

      if (!this.aePluginBridge || !this.aePluginBridge.connected) {
        entry.status = 'failed'
        entry.error = 'AE plugin not connected'
        this.renderQueue.shift()
        this.renderHistory.push({ id: entry.id, type: entry.type, status: 'failed', error: entry.error, timestamp: Date.now() })
        if (this.renderHistory.length > this.maxHistory) this.renderHistory.shift()
        this.emit('render:failed', { id: entry.id, type: entry.type, error: entry.error })
        continue
      }

      entry.status = 'rendering'
      entry.startedAt = Date.now()
      this.emit('render:started', { id: entry.id, type: entry.type })
      try {
        if (entry.type === 'preview') {
          await this._renderPreview(entry)
        } else if (entry.type === 'final') {
          await this._renderFinal(entry)
        } else if (entry.type === 'multi-preview') {
          await this._renderMultiPreview(entry)
        }
        entry.status = 'completed'
        entry.completedAt = Date.now()
        entry.progress = 100
        this.renderQueue.shift()
        this.renderHistory.push({ id: entry.id, type: entry.type, status: 'completed', duration: entry.completedAt - entry.startedAt, timestamp: Date.now() })
        if (this.renderHistory.length > this.maxHistory) this.renderHistory.shift()
        this.emit('render:completed', { id: entry.id, type: entry.type, result: entry.result, duration: entry.completedAt - entry.startedAt })
      } catch (error) {
        entry.status = 'failed'
        entry.error = error.message
        this.renderQueue.shift()
        this.renderHistory.push({ id: entry.id, type: entry.type, status: 'failed', error: error.message, timestamp: Date.now() })
        if (this.renderHistory.length > this.maxHistory) this.renderHistory.shift()
        this.emit('render:failed', { id: entry.id, type: entry.type, error: error.message })
      }
    }
    this.processing = false
  }

  async _renderPreview(entry) {
    if (!this.aePluginBridge || !this.aePluginBridge.connected) {
      throw new Error('AE plugin not connected — cannot render preview')
    }
    let snapshotId = null
    let outputPath = null
    try {
      snapshotId = this.snapshotService.generateId()
      outputPath = this.snapshotService.getOutputPath(snapshotId)
    } catch (e) {
      throw new Error('Failed to generate snapshot path: ' + e.message)
    }
    entry.progress = 30
    this.emit('render:progress', { id: entry.id, progress: 30 })
    const script = this.jsxBuilder.buildSnapshotScript(entry.compName, snapshotId, outputPath)
    const result = await this.aePluginBridge.execute(script, 30000, 2)
    entry.progress = 80
    this.emit('render:progress', { id: entry.id, progress: 80 })
    let snapData = null
    if (result && result.success && result.data) {
      try {
        snapData = typeof result.data === 'string' ? JSON.parse(result.data) : result.data
      } catch {
        snapData = { raw: result.data }
      }
    }
    if (snapData && snapData.success) {
      entry.result = {
        snapshotId,
        url: this.snapshotService.getUrlPath(snapshotId),
        compName: snapData.compName,
        compWidth: snapData.compWidth,
        compHeight: snapData.compHeight,
        compDuration: snapData.compDuration,
        layerCount: snapData.layerCount
      }
    } else {
      throw new Error(snapData?.error || 'Preview render produced no output')
    }
  }

  async _renderFinal(entry) {
    const escapedPath = entry.outputPath.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
    const formatTemplates = {
      'h264': 'lossless-h264',
      'h265': 'lossless-h265',
      'prores': 'prores-422',
      'png-sequence': 'png-sequence',
      'tiff-sequence': 'tiff-sequence'
    }
    const template = formatTemplates[entry.outputFormat] || 'lossless-h264'
    entry.progress = 10
    this.emit('render:progress', { id: entry.id, progress: 10 })
    const script = `
try {
  var comp = app.project.activeItem;
  if (!comp || !(comp instanceof CompItem)) {
    var comps = app.project.items;
    for (var i = 1; i <= comps.length; i++) {
      var item = comps[i];
      if (item instanceof CompItem && item.name === "${entry.compName.replace(/"/g, '\\"')}") { comp = item; break; }
    }
  }
  if (!comp || !(comp instanceof CompItem)) { JSON.stringify({ success: false, error: "Comp not found" }); }
  else {
    var rqItem = app.project.renderQueue.items.add(comp);
    if (rqItem) {
      var om = rqItem.outputModule(1);
      var file = new File("${escapedPath}");
      om.file = file;
      om.applyTemplate("${template}");
      rqItem.render = true;
      JSON.stringify({ success: true, compName: comp.name, outputPath: "${escapedPath}", renderQueueItem: true });
    } else {
      JSON.stringify({ success: false, error: "Could not add comp to render queue" });
    }
  }
} catch (e) {
  JSON.stringify({ success: false, error: e.toString() });
}`
    entry.progress = 40
    this.emit('render:progress', { id: entry.id, progress: 40 })
    const result = await this.aePluginBridge.execute(script, 60000, 2)
    entry.progress = 90
    this.emit('render:progress', { id: entry.id, progress: 90 })
    let renderData = null
    if (result.success && result.data) {
      renderData = typeof result.data === 'string' ? JSON.parse(result.data) : result.data
    }
    if (renderData && renderData.success !== false) {
      entry.result = {
        outputPath: entry.outputPath,
        compName: entry.compName,
        format: entry.outputFormat,
        preset: entry.outputPreset,
        renderQueueItem: true
      }
    } else {
      throw new Error(renderData?.error || 'Final render failed')
    }
  }

  async _renderMultiPreview(entry) {
    const frameCount = entry.frameCount
    const compDuration = entry.metadata.compDuration || 10
    const interval = entry.frameInterval || (compDuration / frameCount)
    entry.progress = 0
    const frames = []
    for (let i = 0; i < frameCount; i++) {
      const time = i * interval
      const snapshotId = this.snapshotService.generateId()
      const outputPath = this.snapshotService.getOutputPath(snapshotId)
      const frameScript = `
try {
  var comp = app.project.activeItem;
  if (!comp || !(comp instanceof CompItem)) {
    var comps = app.project.items;
    for (var j = 1; j <= comps.length; j++) {
      if (comps[j] instanceof CompItem && comps[j].name === "${entry.compName.replace(/"/g, '\\"')}") { comp = comps[j]; break; }
    }
  }
  if (comp && comp instanceof CompItem) {
    comp.time = ${time};
    var file = new File("${outputPath.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}");
    var frame = comp.openFrame(${time}, false);
    if (frame) {
      frame.saveTo(file);
      frame.close();
      JSON.stringify({ success: true, time: ${time}, compName: comp.name });
    } else { JSON.stringify({ success: false, error: "Frame open failed at " + ${time} }); }
  } else { JSON.stringify({ success: false, error: "Comp not found" }); }
} catch (e) { JSON.stringify({ success: false, error: e.toString() }); }`
      try {
        const result = await this.aePluginBridge.execute(frameScript, 15000, 1)
        frames.push({
          index: i,
          time,
          snapshotId,
          url: this.snapshotService.getUrlPath(snapshotId),
          success: result.success
        })
      } catch {
        frames.push({ index: i, time, snapshotId: null, url: null, success: false })
      }
      entry.progress = Math.round(((i + 1) / frameCount) * 100)
      this.emit('render:progress', { id: entry.id, progress: entry.progress, frame: i, total: frameCount })
    }
    entry.result = { frames, frameCount, totalDuration: compDuration, interval }
  }

  _generateOutputPath(compName) {
    const safeName = compName.replace(/[^a-zA-Z0-9_-]/g, '_')
    return path.join(RENDER_DIR, `${safeName}_${Date.now()}.mov`)
  }

  getQueue() {
    return this.renderQueue.map(e => ({
      id: e.id, type: e.type, status: e.status,
      compName: e.compName, format: e.outputFormat,
      progress: e.progress, queuedAt: e.queuedAt,
      startedAt: e.startedAt, error: e.error
    }))
  }

  getRender(id) {
    return this.renderQueue.find(e => e.id === id) || null
  }

  cancelRender(id) {
    const idx = this.renderQueue.findIndex(e => e.id === id)
    if (idx >= 0) {
      this.renderQueue[idx].status = 'cancelled'
      this.renderQueue.splice(idx, 1)
      this.emit('render:cancelled', { id })
      return true
    }
    return false
  }

  cancelAll() {
    const ids = this.renderQueue.map(e => e.id)
    this.renderQueue = []
    for (const id of ids) this.emit('render:cancelled', { id })
    this.processing = false
    return ids
  }

  getRenderHistory(limit = 20) {
    return this.renderHistory.slice(-limit)
  }

  getQueueStats() {
    return {
      queued: this.renderQueue.filter(e => e.status === 'queued').length,
      rendering: this.renderQueue.filter(e => e.status === 'rendering').length,
      completed: this.renderHistory.filter(e => e.status === 'completed').length,
      failed: this.renderHistory.filter(e => e.status === 'failed').length,
      total: this.renderQueue.length + this.renderHistory.length
    }
  }

  destroy() {
    this.cancelAll()
    this.renderQueue = []
    this.renderHistory = []
    this.duplicateTracker.clear()
    this.processing = false
    this.removeAllListeners()
  }
}

module.exports = { RenderPipelineService }
