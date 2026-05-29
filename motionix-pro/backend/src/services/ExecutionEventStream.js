const EventEmitter = require('events')

class ExecutionEventStream extends EventEmitter {
  constructor() {
    super()
    this.clients = new Set()
    this.executionHistory = []
    this.maxHistory = 50
  }

  addClient(res) {
    this.clients.add(res)
    res.on('close', () => {
      this.clients.delete(res)
    })
  }

  emitEvent(type, data = {}) {
    const event = { type, data, timestamp: Date.now() }
    this.executionHistory.push(event)
    if (this.executionHistory.length > this.maxHistory) {
      this.executionHistory.shift()
    }
    const payload = JSON.stringify(event)
    for (const client of this.clients) {
      try {
        client.write(`event: ${type}\ndata: ${payload}\n\n`)
      } catch (e) {
        this.clients.delete(client)
      }
    }
    this.emit(type, data)
  }

  emitConnected() {
    this.emitEvent('connected', { message: 'Execution stream connected' })
  }

  emitGeneratingJSX() {
    this.emitEvent('generating_jsx', { message: 'Generating ExtendScript for AE execution' })
  }

  emitCreatingComposition(compData = {}) {
    this.emitEvent('creating_composition', { message: 'Creating composition in After Effects', ...compData })
  }

  emitCreatingLayers(count = 0) {
    this.emitEvent('creating_layers', { message: `Creating ${count} layers in composition`, layerCount: count })
  }

  emitApplyingEasing(count = 0) {
    this.emitEvent('applying_easing', { message: `Applying easing profiles to ${count} keyframes`, keyframeCount: count })
  }

  emitGeneratingSnapshot(snapshotId = '') {
    this.emitEvent('generating_snapshot', { message: 'Generating preview snapshot from AE composition', snapshotId })
  }

  emitExportingPreview(url = '') {
    this.emitEvent('exporting_preview', { message: 'Preview snapshot ready', url })
  }

  emitCompleted(result = {}) {
    this.emitEvent('completed', { message: 'AE execution completed successfully', ...result })
  }

  emitError(error = '') {
    this.emitEvent('error', { message: error })
  }

  getHistory() {
    return [...this.executionHistory]
  }

  destroy() {
    for (const client of this.clients) {
      try {
        client.end()
      } catch (e) {}
    }
    this.clients.clear()
    this.executionHistory = []
    this.removeAllListeners()
  }
}

module.exports = { ExecutionEventStream }
