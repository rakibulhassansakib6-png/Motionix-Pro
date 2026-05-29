const EventEmitter = require('events')

class AEPluginBridge extends EventEmitter {
  constructor() {
    super()
    this.wss = null
    this.pluginWs = null
    this.pending = new Map()
    this.connected = false
    this.mockMode = false
    this.aeReachable = false
    this.connectionTime = null
    this.lastActivity = null
    this.reconnectAttempts = 0
    this.maxReconnectAttempts = 10
    this.reconnectDelay = 2000
    this.latency = 0
    this.uptime = 0
    this.state = 'disconnected'
    this._uptimeInterval = null
    this._reconnectTimer = null
    this._staleTimeout = 30000
    this.executionHistory = new Map()
    this.maxExecutionHistory = 100
  }

  _validateMessage(msg) {
    if (!msg || typeof msg !== 'object') return false
    if (!msg.type || typeof msg.type !== 'string') return false
    if (msg.type === 'execute' && (typeof msg.id !== 'string' || typeof msg.script !== 'string')) return false
    return true
  }

  _isDuplicateExecution(script) {
    const key = script.slice(0, 200)
    const existing = this.executionHistory.get(key)
    if (existing && (Date.now() - existing.timestamp) < 10000) {
      return existing
    }
    return null
  }

  _recordExecution(script, result) {
    const key = script.slice(0, 200)
    this.executionHistory.set(key, { timestamp: Date.now(), success: result?.success })
    if (this.executionHistory.size > this.maxExecutionHistory) {
      const oldest = this.executionHistory.keys().next().value
      this.executionHistory.delete(oldest)
    }
  }

  attach(wss) {
    this.wss = wss
    wss.on('connection', (ws) => {
      this.pluginWs = ws
      this.connected = true
      this.mockMode = false
      this.aeReachable = false
      this.connectionTime = Date.now()
      this.state = 'connected'
      this.reconnectAttempts = 0
      this.lastActivity = Date.now()
      this.emit('connected')
      this._startUptimeTracking()

      ws.isAlive = true
      ws.on('pong', () => { ws.isAlive = true })

      ws.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw.toString())
          this.lastActivity = Date.now()
          this._handleMessage(msg)
        } catch (e) {
          console.error('[AEPluginBridge] Invalid message:', e.message)
        }
      })

      ws.on('close', () => {
        this.pluginWs = null
        this.connected = false
        this.mockMode = false
        this.aeReachable = false
        this.state = 'disconnected'
        this.emit('disconnected')
        this._rejectAll('AE plugin disconnected')
        this._stopUptimeTracking()
        this._scheduleReconnect()
      })

      ws.on('error', (err) => {
        console.error('[AEPluginBridge] WS error:', err.message)
        this.state = 'error'
        this.emit('bridge:error', { error: err.message })
      })
    })

    this._pingInterval = setInterval(() => {
      if (this.pluginWs && this.connected) {
        if (!this.pluginWs.isAlive) {
          this.pluginWs.terminate()
          return
        }
        this.pluginWs.isAlive = false
        this.pluginWs.ping()
      }
    }, 15000)
  }

  _scheduleReconnect() {
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer)
    }
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.state = 'recovery-failed'
      this.emit('reconnect:max-attempts-reached', { attempts: this.reconnectAttempts })
      return
    }
    this.state = 'reconnecting'
    this.reconnectAttempts++
    const delay = Math.min(this.reconnectDelay * Math.pow(1.5, this.reconnectAttempts - 1), 30000)
    this.emit('reconnecting', { attempt: this.reconnectAttempts, maxAttempts: this.maxReconnectAttempts, delay })
    this._reconnectTimer = setTimeout(() => {
      if (this.connected) {
        this.state = 'connected'
        return
      }
      this.emit('reconnect:waiting', { attempt: this.reconnectAttempts })
    }, delay)
  }

  _handleMessage(msg) {
    switch (msg.type) {
      case 'result':
      case 'snapshot': {
        const p = this.pending.get(msg.id)
        if (p) {
          clearTimeout(p.timer)
          if (msg.success) {
            this.latency = Date.now() - (p.startTime || Date.now())
            p.resolve(msg)
          } else {
            p.reject(new Error(msg.error || 'AE execution failed'))
          }
          this.pending.delete(msg.id)
        }
        break
      }
      case 'status':
        if (msg.mockMode !== undefined) {
          this.mockMode = !!msg.mockMode
          this.aeReachable = !this.mockMode && msg.connected
        }
        this.emit('plugin:status', msg)
        break
      case 'error':
        console.error('[AEPluginBridge] Plugin error:', msg.message)
        this.emit('plugin:error', msg)
        break
      case 'progress':
        this.emit('execution:progress', msg)
        break
    }
  }

  async execute(script, timeoutMs = 45000, retryCount = 2) {
    if (!script || typeof script !== 'string') {
      throw new Error('Invalid script: must be a non-empty string')
    }

    const duplicate = this._isDuplicateExecution(script)
    if (duplicate) {
      this.emit('execution:duplicate-blocked', { existingTimestamp: duplicate.timestamp })
      throw new Error('Duplicate execution prevented — identical script already sent within window')
    }

    let lastError = null
    for (let attempt = 0; attempt <= retryCount; attempt++) {
      try {
        const result = await this._executeOnce(script, timeoutMs)
        this._recordExecution(script, result)
        return result
      } catch (error) {
        lastError = error
        if (attempt < retryCount) {
          const delay = 1000 * Math.pow(2, attempt)
          await new Promise(r => setTimeout(r, delay))
          if (!this.connected) {
            try { await this.reconnect() } catch {}
            if (this.connected) {
              await new Promise(r => setTimeout(r, 500))
            }
          } else {
            this.emit('execution:retry', { attempt: attempt + 1, error: error.message, nextDelay: delay })
          }
        }
      }
    }
    this._recordExecution(script, { success: false, error: lastError?.message })
    throw lastError
  }

  async _executeOnce(script, timeoutMs) {
    if (this.mockMode) {
      throw new Error('After Effects not connected — running in preview mode. Real execution requires an active AE session with the Motionix Pro panel open.')
    }
    if (!this.pluginWs || !this.connected) {
      throw new Error('AE plugin not connected (state: ' + this.state + ')')
    }
    const id = 'exec_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8)

    return new Promise((resolve, reject) => {
      const timeout = Math.min(timeoutMs, 120000)
      const timer = setTimeout(() => {
        this.pending.delete(id)
        this.emit('execution:timeout', { id, timeout })
        reject(new Error('AE execution timed out after ' + timeout + 'ms'))
      }, timeout)

      this.pending.set(id, { resolve, reject, timer, startTime: Date.now() })

      try {
        this.pluginWs.send(JSON.stringify({ type: 'execute', id, script }))
      } catch (e) {
        clearTimeout(timer)
        this.pending.delete(id)
        reject(new Error('Failed to send script to AE plugin: ' + e.message))
      }
    })
  }

  async reconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.state = 'recovery-failed'
      this.emit('reconnect:failed', { attempts: this.reconnectAttempts })
      throw new Error('Max reconnection attempts reached (' + this.maxReconnectAttempts + ')')
    }
    this.reconnectAttempts++
    this.state = 'reconnecting'
    const delay = this.reconnectDelay * Math.pow(1.5, this.reconnectAttempts - 1)
    this.emit('reconnecting', { attempt: this.reconnectAttempts, maxAttempts: this.maxReconnectAttempts, delay })
    await new Promise(r => setTimeout(r, delay))
    if (this.connected) {
      this.state = 'connected'
      this.reconnectAttempts = 0
      return true
    }
    if (this.pluginWs) {
      try {
        this.pluginWs.close()
      } catch {}
      this.pluginWs = null
    }
    this.state = 'reconnect-waiting'
    this.emit('reconnect:waiting', { attempt: this.reconnectAttempts, delay })
    return false
  }

  async recover(requestInfo) {
    const recoverySteps = []
    recoverySteps.push({ step: 'check-connection', status: this.connected ? 'ok' : 'failed' })
    if (!this.connected) {
      try {
        await this.reconnect()
        recoverySteps.push({ step: 'reconnect', status: this.connected ? 'ok' : 'failed' })
      } catch {
        recoverySteps.push({ step: 'reconnect', status: 'failed' })
      }
    }
    const clearedCount = this.pending.size
    this._rejectAll('Recovery in progress')
    recoverySteps.push({ step: 'pending-cleanup', status: 'ok', clearedCount })
    recoverySteps.push({ step: 'state-verification', status: this.connected ? 'ok' : 'degraded' })
    if (this.connected) {
      this._cleanStaleHistory()
    }
    return { success: this.connected, recoverySteps, state: this.state }
  }

  _cleanStaleHistory() {
    const cutoff = Date.now() - 300000
    for (const [key, entry] of this.executionHistory) {
      if (entry.timestamp < cutoff) {
        this.executionHistory.delete(key)
      }
    }
  }

  _startUptimeTracking() {
    this._stopUptimeTracking()
    this._uptimeInterval = setInterval(() => {
      if (this.connected && this.connectionTime) {
        this.uptime = Date.now() - this.connectionTime
      }
    }, 1000)
  }

  _stopUptimeTracking() {
    if (this._uptimeInterval) {
      clearInterval(this._uptimeInterval)
      this._uptimeInterval = null
    }
  }

  _rejectAll(reason) {
    for (const [id, p] of this.pending) {
      clearTimeout(p.timer)
      p.reject(new Error(reason))
    }
    this.pending.clear()
  }

  getStatus() {
    return {
      connected: this.connected,
      mockMode: this.mockMode,
      aeReachable: this.aeReachable,
      executionAllowed: this.connected && !this.mockMode,
      state: this.state,
      connectedAt: this.connectionTime,
      pendingExecutions: this.pending.size,
      latency: this.latency,
      uptime: this.uptime,
      lastActivity: this.lastActivity,
      reconnectAttempts: this.reconnectAttempts
    }
  }

  destroy() {
    this._rejectAll('AEPluginBridge shutting down')
    this._stopUptimeTracking()
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer)
      this._reconnectTimer = null
    }
    if (this._pingInterval) {
      clearInterval(this._pingInterval)
      this._pingInterval = null
    }
    if (this.pluginWs) {
      try { this.pluginWs.close() } catch {}
    }
    this.pluginWs = null
    this.wss = null
    this.connected = false
    this.state = 'destroyed'
    this.executionHistory.clear()
    this.removeAllListeners()
  }
}

module.exports = { AEPluginBridge }
