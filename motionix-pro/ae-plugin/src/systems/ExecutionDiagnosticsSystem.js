// ExecutionDiagnosticsSystem - Monitors execution health and performance diagnostics
export class ExecutionDiagnosticsSystem {
  constructor(plugin) {
    this.plugin = plugin
    this.ae = this.plugin.ae
    this.metrics = {
      totalOps: 0,
      failedOps: 0,
      totalTime: 0,
      maxTime: 0,
      avgTime: 0,
      opCount: 0
    }
    this.opLog = []
    this.maxLogSize = 100
    this.enabled = true
  }

  async initialize() {
    this.opLog = []
    return this
  }

  async timeOperation(label, operationFn) {
    if (!this.enabled) {
      return await operationFn()
    }
    const start = Date.now()
    try {
      const result = await operationFn()
      const elapsed = Date.now() - start
      this._recordOp(label, elapsed, true)
      return result
    } catch (error) {
      const elapsed = Date.now() - start
      this._recordOp(label, elapsed, false, error.message)
      throw error
    }
  }

  _recordOp(label, time, success, error) {
    this.metrics.totalOps++
    this.metrics.totalTime += time
    if (time > this.metrics.maxTime) {
      this.metrics.maxTime = time
    }
    this.metrics.avgTime = this.metrics.totalTime / this.metrics.totalOps
    if (!success) {
      this.metrics.failedOps++
    }
    this.opLog.push({
      label,
      time,
      success,
      error: error || null,
      timestamp: Date.now()
    })
    while (this.opLog.length > this.maxLogSize) {
      this.opLog.shift()
    }
  }

  getMetrics() {
    return { ...this.metrics }
  }

  getRecentOps(count = 20) {
    return this.opLog.slice(-count)
  }

  getSlowOps(threshold = 1000) {
    return this.opLog.filter(op => op.time > threshold)
  }

  getFailedOps() {
    return this.opLog.filter(op => !op.success)
  }

  getSuccessRate() {
    if (this.metrics.totalOps === 0) return 1
    return (this.metrics.totalOps - this.metrics.failedOps) / this.metrics.totalOps
  }

  async getAEHealth() {
    const script = `
      JSON.stringify({
        version: app.version,
        build: app.buildNumber,
        memory: app.memory,
        isRenderEngine: app.isRenderEngine,
        language: app.language,
        haveMultipleProjects: app.project.haveMultipleProjects,
        projectPath: app.project.file ? app.project.file.toString() : null,
        projectDirty: app.project.dirty
      });
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async getPerformanceSnapshot(compId) {
    const health = await this.getAEHealth()
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        JSON.stringify({
          layerCount: comp.layers.length,
          markerCount: comp.markerProperty ? comp.markerProperty.numKeys : 0,
          currentTime: comp.time,
          frame: comp.frame,
          hasVideo: comp.hasVideo,
          resolution: comp.resolutionFactor
        });
      }
    `
    const rawComp = await this.ae.executeScript(script)
    const compInfo = typeof rawComp === 'string' ? JSON.parse(rawComp) : rawComp
    return {
      timestamp: Date.now(),
      ae: health,
      composition: compInfo,
      metrics: this.getMetrics(),
      successRate: this.getSuccessRate()
    }
  }

  enable() {
    this.enabled = true
  }

  disable() {
    this.enabled = false
  }

  resetMetrics() {
    this.metrics = {
      totalOps: 0,
      failedOps: 0,
      totalTime: 0,
      maxTime: 0,
      avgTime: 0,
      opCount: 0
    }
    this.opLog = []
  }

  destroy() {
    this.opLog = []
  }
}
