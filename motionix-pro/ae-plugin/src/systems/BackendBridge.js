export class BackendBridge {
  constructor(plugin) {
    this.plugin = plugin
    this.ws = null
    this.connected = false
    this.reconnectTimer = null
    this.backendUrl = 'ws://localhost:3001/ae-plugin'
    this.retryDelay = 3000
  }

  async initialize() {
    this._connect()
    return this
  }

  _connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return

    try {
      this.ws = new WebSocket(this.backendUrl)

      this.ws.onopen = () => {
        this.connected = true
        this.plugin._log('bridge', 'Connected to backend')
        this._sendStatus()
      }

      this.ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)
          this._handleMessage(msg)
        } catch (e) {
          console.error('[BackendBridge] Invalid message:', e)
        }
      }

      this.ws.onclose = () => {
        this.connected = false
        this.plugin._log('bridge', 'Disconnected from backend, reconnecting...')
        this._scheduleReconnect()
      }

      this.ws.onerror = (err) => {
        console.error('[BackendBridge] WS error:', err)
        if (this.ws) this.ws.close()
      }
    } catch (e) {
      console.error('[BackendBridge] Connection failed:', e.message)
      this._scheduleReconnect()
    }
  }

  _handleMessage(msg) {
    switch (msg.type) {
      case 'execute':
        this._executeScript(msg)
        break
      case 'ping':
        this._send({ type: 'pong' })
        break
    }
  }

  async _executeScript(msg) {
    try {
      const aeHost = this.plugin.ae?.host
      if (aeHost?.mockMode) {
        throw new Error('After Effects not connected — running in preview mode')
      }
      const result = await this.plugin.ae.executeScript(msg.script)
      let parsed = null
      if (typeof result === 'string') {
        try { parsed = JSON.parse(result) } catch (e) { parsed = result }
      } else {
        parsed = result
      }
      this._send({
        type: 'result',
        id: msg.id,
        success: true,
        data: parsed,
        raw: typeof result === 'string' ? result.substring(0, 500) : String(result)
      })
    } catch (error) {
      this._send({
        type: 'result',
        id: msg.id,
        success: false,
        error: error.message
      })
    }
  }

  _send(data) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data))
    }
  }

  _sendStatus() {
    const hostStatus = this.plugin.host?.getStatus ? this.plugin.host.getStatus() : {}
    this._send({
      type: 'status',
      connected: !hostStatus.mockMode && !!this.plugin.ae?.host?.csInterface,
      mockMode: !!hostStatus.mockMode,
      projectOpen: !!this.plugin.ae?.host?.csInterface
    })
  }

  _scheduleReconnect() {
    if (this.reconnectTimer) return
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      this._connect()
    }, this.retryDelay)
  }

  destroy() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.ws) {
      this.ws.onclose = null
      this.ws.onmessage = null
      this.ws.onerror = null
      this.ws.close()
      this.ws = null
    }
    this.connected = false
  }
}
