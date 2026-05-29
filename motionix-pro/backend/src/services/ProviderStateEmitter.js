const POLL_INTERVAL_MS = 500
const THROTTLE_MS = 1000

const INTERMEDIATE_STATES = ['unverified', 'pending-verification']
const ERROR_STATES = ['disconnected', 'unreachable', 'unauthorized', 'expired']
const STATE_TO_EVENT = {
  'connected': 'provider.connected',
  'disconnected': 'provider.disconnected',
  'degraded': 'provider.degraded',
  'reconnect-required': 'provider.reconnect-required',
}
const RECOVERY_EVENT = 'provider.recovered'

class ProviderStateEmitter {
  constructor(providerManager, eventBus, options = {}) {
    this.providerManager = providerManager
    this.eventBus = eventBus
    this._pollInterval = options.pollInterval || POLL_INTERVAL_MS
    this._throttleMs = options.throttleMs || THROTTLE_MS
    this._previousStates = new Map()
    this._lastEmit = new Map()
    this._lastEventType = new Map()
    this._intervalId = null
    this._destroyed = false
  }

  start() {
    if (this._intervalId) return
    this._captureInitialStates()
    this._intervalId = setInterval(() => this._check(), this._pollInterval)
    this._intervalId.unref()
  }

  _captureInitialStates() {
    for (const [name, provider] of this.providerManager.providers) {
      this._previousStates.set(name, provider.state)
    }
  }

  _check() {
    if (this._destroyed) return
    for (const [name, provider] of this.providerManager.providers) {
      const prevState = this._previousStates.get(name)
      const newState = provider.state
      if (prevState === newState) continue
      this._previousStates.set(name, newState)
      this._onTransition(name, prevState, newState)
    }
  }

  _onTransition(name, prevState, newState) {
    if (!prevState || !newState) return
    if (prevState === newState) return
    if (INTERMEDIATE_STATES.includes(newState)) return

    if (newState === 'connected') {
      if (prevState === 'degraded') {
        this._emit(name, RECOVERY_EVENT, { provider: name })
      } else {
        this._emit(name, STATE_TO_EVENT.connected, { provider: name })
      }
      return
    }

    if (newState === 'degraded') {
      this._emit(name, STATE_TO_EVENT.degraded, { provider: name })
      return
    }

    if (newState === 'reconnect-required') {
      this._emit(name, STATE_TO_EVENT['reconnect-required'], { provider: name })
      return
    }

    if (ERROR_STATES.includes(newState)) {
      this._emit(name, STATE_TO_EVENT.disconnected, { provider: name, reason: newState })
      return
    }
  }

  _emit(name, eventType, data) {
    if (this._isDuplicate(name, eventType)) return
    if (this._isThrottled(name, eventType)) return

    this._lastEventType.set(name, eventType)
    const key = `${name}:${eventType}`
    this._lastEmit.set(key, Date.now())
    this.eventBus.publish(eventType, { ...data, timestamp: Date.now() })
  }

  _isDuplicate(name, eventType) {
    const last = this._lastEventType.get(name)
    return last === eventType
  }

  _isThrottled(name, eventType) {
    const key = `${name}:${eventType}`
    const last = this._lastEmit.get(key)
    return last && Date.now() - last < this._throttleMs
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
    this._previousStates.clear()
    this._lastEmit.clear()
    this._lastEventType.clear()
  }
}

module.exports = { ProviderStateEmitter }
