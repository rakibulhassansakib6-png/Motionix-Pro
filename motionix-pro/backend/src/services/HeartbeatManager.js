const PING_INTERVAL_MS = 15000
const PONG_TIMEOUT_MS = 30000
const STALE_TIMEOUT_MS = 60000
const MAX_DIAGNOSTICS_HISTORY = 100

class HeartbeatManager {
  constructor(options = {}) {
    this.pingInterval = options.pingInterval || PING_INTERVAL_MS
    this.pongTimeout = options.pongTimeout || PONG_TIMEOUT_MS
    this.staleTimeout = options.staleTimeout || STALE_TIMEOUT_MS
    this._pingTimer = null
    this._staleCheckTimer = null
    this._running = false
    this._connections = new Map()
    this._diagnosticsHistory = []
    this._diagnostics = {
      startedAt: null,
      totalPings: 0,
      totalPongs: 0,
      totalTimeouts: 0,
      totalStaleClosed: 0,
      totalDeadClosed: 0,
      activeConnections: 0
    }
  }

  _recordDiagnostics(event) {
    this._diagnosticsHistory.push({ event, timestamp: Date.now() })
    if (this._diagnosticsHistory.length > MAX_DIAGNOSTICS_HISTORY) {
      this._diagnosticsHistory.shift()
    }
  }

  trackConnection(ws) {
    ws._hb_isAlive = true
    ws._hb_lastActivity = Date.now()
    ws._hb_connectedAt = Date.now()

    ws.on('pong', () => {
      ws._hb_isAlive = true
      ws._hb_lastActivity = Date.now()
      this._diagnostics.totalPongs++
    })

    ws.on('message', () => {
      ws._hb_lastActivity = Date.now()
    })

    this._connections.set(ws, {
      connectedAt: Date.now(),
      lastActivity: Date.now()
    })

    this._diagnostics.activeConnections = this._connections.size

    ws.on('close', () => {
      this._connections.delete(ws)
      this._diagnostics.activeConnections = this._connections.size
    })

    ws.on('error', () => {
      this._connections.delete(ws)
      this._diagnostics.activeConnections = this._connections.size
    })
  }

  start() {
    if (this._running) return
    this._running = true
    this._diagnostics.startedAt = Date.now()

    this._pingTimer = setInterval(() => {
      this._sendPings()
    }, this.pingInterval)

    this._staleCheckTimer = setInterval(() => {
      this._checkStale()
    }, this.staleTimeout)

    this._recordDiagnostics('heartbeat_started')
  }

  _sendPings() {
    for (const [ws] of this._connections) {
      try {
        if (!ws._hb_isAlive) {
          this._diagnostics.totalDeadClosed++
          this._recordDiagnostics('dead_connection_terminated')
          ws.terminate()
          this._connections.delete(ws)
          continue
        }
        ws._hb_isAlive = false
        ws.ping()
        this._diagnostics.totalPings++
      } catch {
        this._connections.delete(ws)
      }
    }
    this._diagnostics.activeConnections = this._connections.size
  }

  _checkStale() {
    const now = Date.now()
    for (const [ws, info] of this._connections) {
      if (now - info.lastActivity > this.staleTimeout) {
        this._diagnostics.totalStaleClosed++
        this._recordDiagnostics('stale_connection_closed')
        try {
          ws.close(4001, 'Stale connection')
        } catch {}
        this._connections.delete(ws)
      }
    }
    this._diagnostics.activeConnections = this._connections.size
  }

  touchConnection(ws) {
    const info = this._connections.get(ws)
    if (info) {
      info.lastActivity = Date.now()
    }
    if (ws._hb_lastActivity) {
      ws._hb_lastActivity = Date.now()
    }
  }

  stop() {
    this._running = false
    if (this._pingTimer) {
      clearInterval(this._pingTimer)
      this._pingTimer = null
    }
    if (this._staleCheckTimer) {
      clearInterval(this._staleCheckTimer)
      this._staleCheckTimer = null
    }
    this._recordDiagnostics('heartbeat_stopped')
  }

  getStats() {
    return {
      ...this._diagnostics,
      running: this._running,
      uptime: this._diagnostics.startedAt ? Date.now() - this._diagnostics.startedAt : 0
    }
  }

  getHistory(limit = 20) {
    return this._diagnosticsHistory.slice(-limit)
  }

  destroy() {
    this.stop()
    for (const [ws] of this._connections) {
      try {
        ws.close(4001, 'HeartbeatManager shutting down')
      } catch {}
    }
    this._connections.clear()
    this._diagnosticsHistory = []
    this._diagnostics = { destroyedAt: Date.now() }
  }
}

module.exports = { HeartbeatManager }
