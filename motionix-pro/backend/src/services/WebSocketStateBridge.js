const { WebSocketServer } = require('ws')
const crypto = require('crypto')

const MAX_MESSAGES_PER_SECOND = 10
const RATE_WINDOW_MS = 1000
const MAX_PAYLOAD_SIZE_BYTES = 256 * 1024
const SNAPSHOT_DEBOUNCE_MS = 500
const VALID_MESSAGE_TYPES = ['subscribe', 'unsubscribe', 'ping', 'pong']

function generateId() {
  return crypto.randomBytes(12).toString('hex')
}

class WebSocketStateBridge {
  constructor(server, runtimeEventBus, options = {}) {
    this.eventBus = runtimeEventBus
    this.subscriptionManager = options.subscriptionManager || null
    this.heartbeatManager = options.heartbeatManager || null

    this.path = options.path || '/ws/live'
    this._server = server
    this._clients = new Map()
    this._rateCounters = new Map()
    this._snapshotProvider = options.snapshotProvider || null
    this._eventHandlers = new Map()
    this._destroyed = false

    this._diagnostics = {
      totalConnections: 0,
      activeConnections: 0,
      totalDisconnections: 0,
      totalMessagesReceived: 0,
      totalMessagesSent: 0,
      totalRateLimited: 0,
      totalInvalidMessages: 0,
      totalBroadcastEvents: 0,
      createdAt: Date.now()
    }

    this.wss = new WebSocketServer({ noServer: true })
    this.wss.on('connection', (ws, req) => this._handleConnection(ws, req))

    const existingUpgradeListeners = server.rawListeners('upgrade')
    server.removeAllListeners('upgrade')
    server.on('upgrade', (req, socket, head) => {
      if (this._destroyed) return

      const index = req.url.indexOf('?')
      const pathname = index !== -1 ? req.url.slice(0, index) : req.url

      if (pathname === this.path) {
        this.wss.handleUpgrade(req, socket, head, (ws) => {
          this.wss.emit('connection', ws, req)
        })
      } else {
        for (const listener of existingUpgradeListeners) {
          listener.call(server, req, socket, head)
        }
      }
    })
  }

  setSnapshotProvider(provider) {
    this._snapshotProvider = provider
  }

  setSubscriptionManager(mgr) {
    this.subscriptionManager = mgr
  }

  setHeartbeatManager(mgr) {
    this.heartbeatManager = mgr
  }

  _handleConnection(ws, req) {
    if (this._destroyed) {
      ws.close(4000, 'Bridge shutting down')
      return
    }

    const clientId = generateId()
    const clientInfo = {
      id: clientId,
      ws,
      connectedAt: Date.now(),
      lastActivity: Date.now(),
      remoteAddress: req.socket?.remoteAddress || 'unknown',
      userAgent: req.headers['user-agent'] || 'unknown',
      subscriptions: []
    }

    this._clients.set(ws, clientInfo)
    this._rateCounters.set(ws, { count: 0, windowStart: Date.now() })
    this._diagnostics.totalConnections++
    this._diagnostics.activeConnections = this._clients.size

    if (this.heartbeatManager) {
      this.heartbeatManager.trackConnection(ws)
    }

    ws.on('message', (raw) => this._handleMessage(ws, raw))
    ws.on('close', () => this._handleDisconnect(ws))
    ws.on('error', () => this._handleDisconnect(ws))

    this._sendSnapshot(ws, clientId)
    this._emitDiagnostic('client_connected', { clientId, remoteAddress: clientInfo.remoteAddress })
  }

  _handleMessage(ws, raw) {
    if (this._destroyed) return

    const clientInfo = this._clients.get(ws)
    if (!clientInfo) return

    clientInfo.lastActivity = Date.now()
    this._diagnostics.totalMessagesReceived++

    if (!this._checkRateLimit(ws)) return

    let msg
    try {
      if (Buffer.isBuffer(raw)) raw = raw.toString()
      if (raw.length > MAX_PAYLOAD_SIZE_BYTES) {
        this._diagnostics.totalInvalidMessages++
        this._send(ws, { type: 'error', reason: 'payload_too_large' })
        return
      }
      msg = JSON.parse(raw)
    } catch {
      this._diagnostics.totalInvalidMessages++
      this._send(ws, { type: 'error', reason: 'invalid_json' })
      return
    }

    if (!msg.type || typeof msg.type !== 'string') {
      this._diagnostics.totalInvalidMessages++
      this._send(ws, { type: 'error', reason: 'missing_message_type' })
      return
    }

    if (!VALID_MESSAGE_TYPES.includes(msg.type)) {
      this._diagnostics.totalInvalidMessages++
      this._send(ws, { type: 'error', reason: 'unknown_message_type', validTypes: VALID_MESSAGE_TYPES })
      return
    }

    switch (msg.type) {
      case 'subscribe':
        this._handleSubscribe(ws, clientInfo, msg)
        break
      case 'unsubscribe':
        this._handleUnsubscribe(ws, clientInfo, msg)
        break
      case 'ping':
        this._send(ws, { type: 'pong', timestamp: Date.now() })
        break
      case 'pong':
        break
    }
  }

  _checkRateLimit(ws) {
    const counter = this._rateCounters.get(ws)
    if (!counter) return false

    const now = Date.now()
    if (now - counter.windowStart > RATE_WINDOW_MS) {
      counter.count = 0
      counter.windowStart = now
    }

    counter.count++
    if (counter.count > MAX_MESSAGES_PER_SECOND) {
      this._diagnostics.totalRateLimited++
      this._send(ws, { type: 'error', reason: 'rate_limited', retryAfterMs: RATE_WINDOW_MS })
      return false
    }

    return true
  }

  _handleSubscribe(ws, clientInfo, msg) {
    if (!msg.channels || !Array.isArray(msg.channels) || msg.channels.length === 0) {
      this._send(ws, { type: 'error', reason: 'invalid_channels', message: 'channels must be a non-empty array' })
      return
    }

    if (!this.subscriptionManager) {
      this._send(ws, { type: 'error', reason: 'subscriptions_unavailable' })
      return
    }

    const handler = (event) => {
      this._send(ws, { channel: msg.channels[0], event, timestamp: Date.now() })
    }

    const result = this.subscriptionManager.subscribe(clientInfo.id, msg.channels, handler)
    if (result.success) {
      clientInfo.subscriptions = this.subscriptionManager.getSubscriptions(clientInfo.id)
      this._send(ws, { type: 'subscribed', channels: result.subscribed })
      if (result.rejected && result.rejected.length > 0) {
        this._send(ws, { type: 'subscribe_warning', rejected: result.rejected })
      }
    } else {
      this._send(ws, { type: 'error', reason: result.reason, ...(result.max ? { max: result.max } : {}) })
    }
  }

  _handleUnsubscribe(ws, clientInfo, msg) {
    if (!this.subscriptionManager) {
      this._send(ws, { type: 'error', reason: 'subscriptions_unavailable' })
      return
    }

    const result = this.subscriptionManager.unsubscribe(clientInfo.id, msg.channels)
    if (result.success) {
      clientInfo.subscriptions = this.subscriptionManager.getSubscriptions(clientInfo.id)
      this._send(ws, { type: 'unsubscribed', channels: result.unsubscribed })
    }
  }

  _handleDisconnect(ws) {
    const clientInfo = this._clients.get(ws)
    if (!clientInfo) return

    if (this.subscriptionManager) {
      this.subscriptionManager.cleanup(clientInfo.id)
    }

    this._clients.delete(ws)
    this._rateCounters.delete(ws)
    this._diagnostics.totalDisconnections++
    this._diagnostics.activeConnections = this._clients.size

    this._emitDiagnostic('client_disconnected', { clientId: clientInfo.id, duration: Date.now() - clientInfo.connectedAt })
  }

  _sendSnapshot(ws, clientId) {
    if (!this._snapshotProvider) return

    try {
      const snapshot = this._snapshotProvider(clientId)
      if (snapshot) {
        this._send(ws, { type: 'snapshot', data: snapshot, timestamp: Date.now() })
      }
    } catch {
      this._send(ws, { type: 'snapshot_error', reason: 'snapshot_generation_failed' })
    }
  }

  _send(ws, message) {
    if (this._destroyed) return
    if (ws.readyState !== ws.OPEN) return

    try {
      ws.send(JSON.stringify(message))
      this._diagnostics.totalMessagesSent++
    } catch {
      this._handleDisconnect(ws)
    }
  }

  broadcast(event, options = {}) {
    if (this._destroyed) return

    const { channel, excludeClientId } = options
    let sent = 0

    for (const [ws, clientInfo] of this._clients) {
      if (excludeClientId && clientInfo.id === excludeClientId) continue
      if (channel && !clientInfo.subscriptions.includes(channel)) continue

      this._send(ws, { channel: channel || 'broadcast', event, timestamp: Date.now() })
      sent++
    }

    this._diagnostics.totalBroadcastEvents++
    return sent
  }

  sendTo(clientId, message) {
    if (this._destroyed) return false

    for (const [ws, clientInfo] of this._clients) {
      if (clientInfo.id === clientId) {
        this._send(ws, message)
        return true
      }
    }
    return false
  }

  getConnectedClients() {
    const clients = []
    for (const [, clientInfo] of this._clients) {
      clients.push({
        id: clientInfo.id,
        connectedAt: clientInfo.connectedAt,
        lastActivity: clientInfo.lastActivity,
        subscriptions: clientInfo.subscriptions,
        remoteAddress: clientInfo.remoteAddress
      })
    }
    return clients
  }

  getClientCount() {
    return this._clients.size
  }

  _emitDiagnostic(event, data) {
    if (this.eventBus) {
      try {
        this.eventBus.publish('runtime.connection', { type: event, ...data })
      } catch {}
    }
  }

  getDiagnostics() {
    return {
      ...this._diagnostics,
      path: this.path,
      activeConnections: this._clients.size,
      destroyed: this._destroyed,
      uptime: Date.now() - this._diagnostics.createdAt
    }
  }

  resetDiagnostics() {
    this._diagnostics = {
      totalConnections: this._diagnostics.totalConnections,
      activeConnections: this._clients.size,
      totalDisconnections: this._diagnostics.totalDisconnections,
      totalMessagesReceived: 0,
      totalMessagesSent: 0,
      totalRateLimited: 0,
      totalInvalidMessages: 0,
      totalBroadcastEvents: 0,
      createdAt: Date.now()
    }
  }

  destroy() {
    this._destroyed = true

    for (const [ws] of this._clients) {
      if (this.subscriptionManager) {
        const info = this._clients.get(ws)
        if (info) this.subscriptionManager.cleanup(info.id)
      }
      try {
        ws.close(4001, 'Bridge shutting down')
      } catch {}
    }

    this.wss.close()
    this._clients.clear()
    this._rateCounters.clear()
    this._eventHandlers.clear()
    this._server = null
  }
}

module.exports = { WebSocketStateBridge }
