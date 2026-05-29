const INITIAL_RECONNECT_DELAY_MS = 1000
const MAX_RECONNECT_DELAY_MS = 30000
const MAX_RECONNECT_ATTEMPTS = 15
const BACKOFF_MULTIPLIER = 2
const JITTER_MAX_MS = 500

const STATE = {
  DISCONNECTED: 'disconnected',
  CONNECTING: 'connecting',
  CONNECTED: 'connected',
  RECONNECTING: 'reconnecting',
}

class WebSocketClient {
  constructor(url, options = {}) {
    this._url = url
    this._onOpen = options.onOpen || null
    this._onClose = options.onClose || null
    this._onMessage = options.onMessage || null
    this._onError = options.onError || null
    this._onStateChange = options.onStateChange || null

    this._ws = null
    this._state = STATE.DISCONNECTED
    this._reconnectAttempts = 0
    this._reconnectDelay = INITIAL_RECONNECT_DELAY_MS
    this._reconnectTimer = null
    this._intentionalClose = false
    this._pendingSubscriptions = new Set()
    this._activeSubscriptions = new Set()
  }

  get state() { return this._state }
  get isConnected() { return this._state === STATE.CONNECTED }

  connect() {
    if (this._ws && (this._ws.readyState === WebSocket.OPEN || this._ws.readyState === WebSocket.CONNECTING)) {
      return
    }
    this._intentionalClose = false
    this._setState(STATE.CONNECTING)
    this._createSocket()
  }

  _createSocket() {
    try {
      this._ws = new WebSocket(this._url)
      this._ws.onopen = () => this._onSocketOpen()
      this._ws.onclose = (event) => this._onSocketClose(event)
      this._ws.onmessage = (event) => this._onSocketMessage(event)
      this._ws.onerror = () => this._onSocketError()
    } catch (err) {
      this._setState(STATE.DISCONNECTED)
      if (this._onError) this._onError(err)
      this._scheduleReconnect()
    }
  }

  _onSocketOpen() {
    this._reconnectAttempts = 0
    this._reconnectDelay = INITIAL_RECONNECT_DELAY_MS
    this._setState(STATE.CONNECTED)
    this._resendSubscriptions()
    if (this._onOpen) this._onOpen()
  }

  _onSocketClose(event) {
    this._ws = null
    if (this._intentionalClose) {
      this._setState(STATE.DISCONNECTED)
      if (this._onClose) this._onClose(event)
      return
    }
    const wasConnecting = this._state === STATE.CONNECTING
    const wasConnected = this._state === STATE.CONNECTED
    this._setState(STATE.RECONNECTING)
    if (this._onClose) this._onClose(event)
    if (wasConnecting) {
      this._reconnectDelay = INITIAL_RECONNECT_DELAY_MS
    }
    this._scheduleReconnect()
  }

  _onSocketMessage(event) {
    if (!this._onMessage) return
    try {
      const msg = JSON.parse(event.data)
      this._onMessage(msg)
    } catch {
      this._onMessage({ type: 'raw', data: event.data })
    }
  }

  _onSocketError() {
    if (this._onError) this._onError(new Error('WebSocket error'))
  }

  _setState(newState) {
    if (this._state === newState) return
    const prevState = this._state
    this._state = newState
    if (this._onStateChange) this._onStateChange(newState, prevState)
  }

  _scheduleReconnect() {
    if (this._intentionalClose) return
    if (this._reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      this._setState(STATE.DISCONNECTED)
      return
    }
    this._reconnectAttempts++
    const jitter = Math.floor(Math.random() * JITTER_MAX_MS)
    const delay = this._reconnectDelay + jitter
    this._reconnectTimer = setTimeout(() => {
      if (!this._intentionalClose) {
        this._setState(STATE.CONNECTING)
        this._createSocket()
      }
    }, delay)

    this._reconnectDelay = Math.min(
      this._reconnectDelay * BACKOFF_MULTIPLIER,
      MAX_RECONNECT_DELAY_MS
    )
  }

  _resendSubscriptions() {
    if (this._pendingSubscriptions.size > 0) {
      for (const channel of this._pendingSubscriptions) {
        this._sendSubscribe(channel)
      }
    }
    for (const channel of this._activeSubscriptions) {
      this._sendSubscribe(channel)
    }
  }

  _sendSubscribe(channel) {
    if (this._ws && this._ws.readyState === WebSocket.OPEN) {
      this._ws.send(JSON.stringify({ type: 'subscribe', channels: [channel] }))
    }
  }

  _sendUnsubscribe(channel) {
    if (this._ws && this._ws.readyState === WebSocket.OPEN) {
      this._ws.send(JSON.stringify({ type: 'unsubscribe', channels: [channel] }))
    }
  }

  subscribe(channel) {
    this._pendingSubscriptions.add(channel)
    this._activeSubscriptions.add(channel)
    if (this._state === STATE.CONNECTED) {
      this._sendSubscribe(channel)
    }
  }

  unsubscribe(channel) {
    this._pendingSubscriptions.delete(channel)
    this._activeSubscriptions.delete(channel)
    if (this._state === STATE.CONNECTED) {
      this._sendUnsubscribe(channel)
    }
  }

  send(data) {
    if (this._ws && this._ws.readyState === WebSocket.OPEN) {
      this._ws.send(typeof data === 'string' ? data : JSON.stringify(data))
    }
  }

  disconnect() {
    this._intentionalClose = true
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer)
      this._reconnectTimer = null
    }
    this._reconnectAttempts = 0
    this._reconnectDelay = INITIAL_RECONNECT_DELAY_MS
    this._pendingSubscriptions.clear()
    if (this._ws) {
      this._ws.onopen = null
      this._ws.onclose = null
      this._ws.onmessage = null
      this._ws.onerror = null
      this._ws.close(1000, 'Client disconnect')
      this._ws = null
    }
    this._setState(STATE.DISCONNECTED)
  }

  destroy() {
    this._onOpen = null
    this._onClose = null
    this._onMessage = null
    this._onError = null
    this._onStateChange = null
    this.disconnect()
  }
}

WebSocketClient.STATE = STATE

export { WebSocketClient, STATE }
