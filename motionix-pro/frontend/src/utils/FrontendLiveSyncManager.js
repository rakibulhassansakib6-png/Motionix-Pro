import { WebSocketClient } from './WebSocketClient'

const WS_PATH = '/ws/live'
const STALE_THRESHOLD_MS = 30000

const CHANNEL_PREFIXES = ['provider.', 'auth.', 'entitlement.', 'reconnect.', 'runtime.']

class FrontendLiveSyncManager {
  constructor(backendUrl, options = {}) {
    this._wsUrl = backendUrl.replace(/^http/, 'ws') + WS_PATH
    this._onProviderEvent = options.onProviderEvent || null
    this._onAuthEvent = options.onAuthEvent || null
    this._onEntitlementEvent = options.onEntitlementEvent || null
    this._onReconnectEvent = options.onReconnectEvent || null
    this._onRuntimeEvent = options.onRuntimeEvent || null
    this._onConnectionChange = options.onConnectionChange || null
    this._onSnapshot = options.onSnapshot || null

    this._client = null
    this._connected = false
    this._lastEventTimestamp = null
    this._stale = false
    this._destroyed = false
    this._staleCheckTimer = null
  }

  get isConnected() { return this._connected }
  get isStale() {
    if (!this._lastEventTimestamp) return true
    return Date.now() - this._lastEventTimestamp > STALE_THRESHOLD_MS
  }

  start() {
    if (this._destroyed) return
    if (this._client) return

    this._client = new WebSocketClient(this._wsUrl, {
      onOpen: () => this._onOpen(),
      onClose: () => this._onClose(),
      onMessage: (msg) => this._onMessage(msg),
      onError: (err) => this._onError(err),
      onStateChange: (state) => {
        if (this._onConnectionChange) {
          this._onConnectionChange({ state, connected: state === WebSocketClient.STATE.CONNECTED })
        }
      },
    })

    this._client.connect()
    this._startStaleCheck()
  }

  subscribe(channel) {
    if (this._client) this._client.subscribe(channel)
  }

  unsubscribe(channel) {
    if (this._client) this._client.unsubscribe(channel)
  }

  _onOpen() {
    this._connected = true
    if (this._onConnectionChange) {
      this._onConnectionChange({ state: WebSocketClient.STATE.CONNECTED, connected: true })
    }
    this._client.subscribe('runtime.diagnostics')
  }

  _onClose() {
    this._connected = false
    if (this._onConnectionChange) {
      this._onConnectionChange({ state: WebSocketClient.STATE.DISCONNECTED, connected: false })
    }
  }

  _onError(err) {
    this._connected = false
  }

  _onMessage(msg) {
    this._lastEventTimestamp = Date.now()
    this._stale = false

    if (msg.type === 'snapshot') {
      if (this._onSnapshot) this._onSnapshot(msg.data)
      return
    }

    if (msg.type === 'subscribed' || msg.type === 'unsubscribed' || msg.type === 'pong' || msg.type === 'error') {
      return
    }

    const channel = msg.channel
    if (!channel) return

    const prefix = CHANNEL_PREFIXES.find(p => channel.startsWith(p))
    if (!prefix) return

    const eventData = msg.event || msg

    switch (prefix) {
      case 'provider.':
        if (this._onProviderEvent) this._onProviderEvent(channel, eventData)
        break
      case 'auth.':
        if (this._onAuthEvent) this._onAuthEvent(channel, eventData)
        break
      case 'entitlement.':
        if (this._onEntitlementEvent) this._onEntitlementEvent(channel, eventData)
        break
      case 'reconnect.':
        if (this._onReconnectEvent) this._onReconnectEvent(channel, eventData)
        break
      case 'runtime.':
        if (this._onRuntimeEvent) this._onRuntimeEvent(channel, eventData)
        break
    }
  }

  _startStaleCheck() {
    this._staleCheckTimer = setInterval(() => {
      if (this._destroyed) return
      if (this._connected && this._lastEventTimestamp) {
        const now = Date.now()
        if (now - this._lastEventTimestamp > STALE_THRESHOLD_MS && !this._stale) {
          this._stale = true
        }
      }
    }, STALE_THRESHOLD_MS)
  }

  stop() {
    if (this._staleCheckTimer) {
      clearInterval(this._staleCheckTimer)
      this._staleCheckTimer = null
    }
    if (this._client) {
      this._client.destroy()
      this._client = null
    }
    this._connected = false
    this._lastEventTimestamp = null
    this._stale = false
  }

  destroy() {
    this._destroyed = true
    this._onProviderEvent = null
    this._onAuthEvent = null
    this._onEntitlementEvent = null
    this._onReconnectEvent = null
    this._onRuntimeEvent = null
    this._onConnectionChange = null
    this._onSnapshot = null
    this.stop()
  }
}

export { FrontendLiveSyncManager }
