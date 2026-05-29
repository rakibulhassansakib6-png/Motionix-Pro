const POLL_INTERVAL_MS = 2000

class AuthStateEmitter {
  constructor(authOrchestrator, eventBus, options = {}) {
    this.authOrchestrator = authOrchestrator
    this.eventBus = eventBus
    this._pollInterval = options.pollInterval || POLL_INTERVAL_MS
    this._previousStatuses = new Map()
    this._intervalId = null
    this._destroyed = false
  }

  start() {
    if (this._intervalId) return
    this._captureInitialStatuses()
    this._intervalId = setInterval(() => this._check(), this._pollInterval)
    this._intervalId.unref()
  }

  _captureInitialStatuses() {
    for (const [name, entry] of this.authOrchestrator.providerStates) {
      this._previousStatuses.set(name, entry.status)
    }
  }

  _check() {
    if (this._destroyed) return
    for (const [name, entry] of this.authOrchestrator.providerStates) {
      const prevStatus = this._previousStatuses.get(name)
      const newStatus = entry.status
      if (prevStatus === newStatus) continue
      this._previousStatuses.set(name, newStatus)
      this.eventBus.publish('auth.state-changed', { provider: name, prevStatus, newStatus, timestamp: Date.now() })
    }
  }

  stop() {
    if (this._intervalId) {
      clearInterval(this._intervalId)
      this._intervalId = null
    }
  }

  destroy() {
    this._destroyed = true
    this.stop()
    this._previousStatuses.clear()
  }
}

module.exports = { AuthStateEmitter }
