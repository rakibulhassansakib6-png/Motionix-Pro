export class PerformanceEngine {
  constructor(plugin) {
    this.plugin = plugin
    this.workers = new Map()
    this.stages = new Map()
    this.metrics = {
      ram: { current: 0, peak: 0, limit: 4096 },
      cpu: { usage: 0, cores: navigator?.hardwareConcurrency || 4 },
      vram: { current: 0, peak: 0, limit: 2048 }
    }
    this.config = {
      mode: 'balanced',
      lowMemory: false,
      previewQuality: 'proxy',
      maxWorkers: 2
    }
  }

  async initialize() {
    await this._detectHardware()
    await this._configureDefaults()
  }

  async _detectHardware() {
    const ramInfo = await this.plugin.ae.executeScript(`
      var memory = new MemoryInfo();
      memory.physicalMemoryLimit;
    `) || '4096'
    this.metrics.ram.limit = parseInt(ramInfo) / 1024 / 1024 || 4096
    this.metrics.cpu.cores = navigator?.hardwareConcurrency || 4
  }

  _configureDefaults() {
    const ram = this.metrics.ram.limit
    if (ram <= 2048) {
      this.config.lowMemory = true
      this.config.previewQuality = 'thumbnail'
      this.config.maxWorkers = 1
    } else if (ram <= 4096) {
      this.config.lowMemory = false
      this.config.previewQuality = 'proxy'
      this.config.maxWorkers = 2
    } else {
      this.config.previewQuality = 'high'
      this.config.maxWorkers = 4
    }
  }

  async runStaged(pipeline, callback) {
    const stageId = `${pipeline}-${Date.now()}`
    const stage = { id: stageId, startTime: Date.now(), active: true }
    this.stages.set(stageId, stage)
    try {
      this._logMetrics('stage-start', { stage: stageId })
      const result = await callback()
      stage.active = false
      stage.endTime = Date.now()
      stage.result = 'success'
      this._logMetrics('stage-end', { stage: stageId, duration: stage.endTime - stage.startTime })
      await this._cleanup(stageId)
      return result
    } catch (error) {
      stage.active = false
      stage.result = 'error'
      stage.error = error.message
      throw error
    }
  }

  async _cleanup(stageId) {
    const stage = this.stages.get(stageId)
    if (!stage) return
    const cleanupScript = `
      var comp = app.project.activeItem;
      if (comp && comp.layers) {
        for (var i = comp.layers.length; i >= 1; i--) {
          var layer = comp.layers[i];
          if (layer.name.indexOf("_TEMP_") === 0) {
            layer.remove();
          }
        }
      }
    `
    await this.plugin.ae.executeScript(cleanupScript)
    this.stages.delete(stageId)
  }

  _logMetrics(type, data) {
    const ram = process?.memoryUsage?.()?.heapUsed || 0
    this.metrics.ram.current = Math.round(ram / 1024 / 1024)
    if (this.metrics.ram.current > this.metrics.ram.peak) {
      this.metrics.ram.peak = this.metrics.ram.current
    }
  }

  getMemoryUsage() {
    return { ...this.metrics.ram }
  }

  async optimizeForWorkflow(workflowType) {
    switch (workflowType) {
      case 'preview':
        return this._setPreviewOptimizations()
      case 'render':
        return this._setRenderOptimizations()
      case 'analysis':
        return this._setAnalysisOptimizations()
      default:
        return this._configureDefaults()
    }
  }

  async _setPreviewOptimizations() {
    this.config.previewQuality = 'thumbnail'
    this.config.maxWorkers = Math.max(1, this.config.maxWorkers - 1)
  }

  async _setRenderOptimizations() {
    this.config.previewQuality = 'high'
    this.config.maxWorkers = this.metrics.cpu.cores
  }

  async _setAnalysisOptimizations() {
    this.config.previewQuality = 'proxy'
    this.config.maxWorkers = 2
  }

  async emergencyCleanup() {
    const script = `
      var comp = app.project.activeItem;
      if (comp) {
        comp.flushCache();
      }
      app.project.autoFixExpressions();
    `
    await this.plugin.ae.executeScript(script)
    for (const [id, stage] of this.stages) {
      if (stage.active) {
        stage.active = false
        stage.result = 'cancelled-emergency'
        this.stages.delete(id)
      }
    }
  }

  destroy() {
    this.workers.clear()
    this.stages.clear()
  }
}