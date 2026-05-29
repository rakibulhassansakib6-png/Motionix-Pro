const EventEmitter = require('events')

class ExecutionRecoverySystem extends EventEmitter {
  constructor(aePluginBridge, options = {}) {
    super()
    this.aePluginBridge = aePluginBridge
    this.retryQueue = []
    this.processing = false
    this.maxRetries = options.maxRetries || 3
    this.baseDelay = options.baseDelay || 1000
    this.maxDelay = options.maxDelay || 30000
    this.executionHistory = []
    this.maxHistory = 100
    this.recoveryStrategies = new Map()
    this.duplicateTracker = new Map()
    this.duplicateWindow = 15000
    this.invalidStates = new Set(['destroyed', 'recovery-failed', 'error'])
    this._registerStrategies()
  }

  _isDuplicate(context) {
    if (!context || !context.executionId) return false
    if (this.duplicateTracker.has(context.executionId)) {
      const existing = this.duplicateTracker.get(context.executionId)
      if (Date.now() - existing.timestamp < this.duplicateWindow) {
        return true
      }
    }
    this.duplicateTracker.set(context.executionId, { timestamp: Date.now() })
    if (this.duplicateTracker.size > 200) {
      const cutoff = Date.now() - this.duplicateWindow
      for (const [id, entry] of this.duplicateTracker) {
        if (entry.timestamp < cutoff) this.duplicateTracker.delete(id)
      }
    }
    return false
  }

  async executeWithRecovery(executionFn, context = {}) {
    if (this._isDuplicate(context)) {
      this.emit('recovery:duplicate-blocked', { executionId: context.executionId })
      return { _duplicateBlocked: true, message: 'Duplicate execution prevented' }
    }

    const bridgeState = this.aePluginBridge?.state
    if (bridgeState && this.invalidStates.has(bridgeState)) {
      throw new Error('Cannot execute in invalid bridge state: ' + bridgeState)
    }

    const executionId = 'exec_retry_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)
    let lastError = null
    let attempts = 0

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      attempts = attempt + 1
      try {
        const result = await executionFn()
        this._recordSuccess(executionId, context, attempt)
        this.emit('recovery:success', { executionId, attempts })
        return result
      } catch (error) {
        lastError = error
        const failure = {
          executionId, context, attempt, error: error.message,
          timestamp: Date.now(), state: this._captureState()
        }
        this._recordFailure(failure)
        if (attempt < this.maxRetries) {
          const recovered = await this._attemptRecovery(failure)
          if (recovered.recovered) {
            const delay = this._calculateBackoff(attempt)
            await new Promise(r => setTimeout(r, delay))
            continue
          }
          if (recovered.action === 'skip') {
            return { _recovered: true, _skipped: true, message: recovered.message }
          }
          if (recovered.action === 'fail') {
            break
          }
        }
      }
    }

    const error = lastError || new Error('All recovery attempts exhausted')
    this.emit('recovery:exhausted', { executionId, error: error.message, attempts })
    throw error
  }

  _registerStrategies() {
    this.recoveryStrategies.set('timeout', {
      name: 'Timeout Recovery',
      priority: 1,
      action: async (failure) => {
        const execution = failure.execution
        if (execution && execution.id) {
          this.emit('recovery:timeout', { executionId: execution.id, attempt: failure.attempt })
        }
        return { recovered: false, action: 'retry', delay: this._calculateBackoff(failure.attempt) }
      }
    })
    this.recoveryStrategies.set('disconnect', {
      name: 'Reconnection Recovery',
      priority: 2,
      action: async (failure) => {
        this.emit('recovery:reconnecting', { attempt: failure.attempt })
        try { await this.aePluginBridge.reconnect() } catch {}
        return { recovered: this.aePluginBridge.connected, action: this.aePluginBridge.connected ? 'retry' : 'fail' }
      }
    })
    this.recoveryStrategies.set('invalid-comp', {
      name: 'Composition Recovery',
      priority: 3,
      action: async (failure) => {
        const errorText = (failure.error || '').toLowerCase()
        if (errorText.includes('comp') || errorText.includes('composition')) {
          this.emit('recovery:recreating-comp', { message: 'Attempting to recreate composition' })
          return { recovered: false, action: 'regenerate', message: 'Composition may need regeneration' }
        }
        return { recovered: false, action: 'fail' }
      }
    })
    this.recoveryStrategies.set('snapshot', {
      name: 'Snapshot Recovery',
      priority: 4,
      action: async (failure) => {
        this.emit('recovery:snapshot-fallback', { message: 'Using snapshot fallback' })
        return { recovered: true, action: 'skip-snapshot', message: 'Snapshot generation skipped, continuing with available data' }
      }
    })
    this.recoveryStrategies.set('state-reconciliation', {
      name: 'State Reconciliation',
      priority: 5,
      action: async (failure) => {
        this._cleanStaleState(failure)
        return { recovered: true, action: 'retry', message: 'Stale state cleaned' }
      }
    })
  }

  async executeWithRecovery(executionFn, context = {}) {
    const executionId = 'exec_retry_' + Date.now()
    let lastError = null

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        const result = await executionFn()
        this._recordSuccess(executionId, context, attempt)
        return result
      } catch (error) {
        lastError = error
        const failure = {
          executionId, context, attempt, error: error.message,
          timestamp: Date.now(), state: this._captureState()
        }
        this._recordFailure(failure)
        if (attempt < this.maxRetries) {
          const recovered = await this._attemptRecovery(failure)
          if (recovered.recovered) {
            const delay = this._calculateBackoff(attempt)
            await new Promise(r => setTimeout(r, delay))
            continue
          }
          if (recovered.action === 'skip') {
            return { _recovered: true, _skipped: true, message: recovered.message }
          }
        }
      }
    }
    throw lastError
  }

  enqueue(executionEntry) {
    const duplicate = this.retryQueue.find(e =>
      e.type === executionEntry.type &&
      e.compName === executionEntry.compName &&
      e.status === 'queued'
    )
    if (duplicate) {
      this.emit('queue:duplicate-blocked', { id: duplicate.id, type: executionEntry.type })
      return duplicate.id
    }

    const bridgeState = this.aePluginBridge?.state
    if (bridgeState && this.invalidStates.has(bridgeState)) {
      this.emit('queue:invalid-state', { state: bridgeState })
      throw new Error('Cannot enqueue in invalid bridge state: ' + bridgeState)
    }

    const entry = {
      id: 'queue_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      ...executionEntry,
      status: 'queued',
      queuedAt: Date.now(),
      attempts: 0,
      lastError: null
    }
    this.retryQueue.push(entry)
    this.emit('queue:enqueued', { id: entry.id, type: entry.type })
    if (!this.processing) this._processQueue()
    return entry.id
  }

  async _processQueue() {
    if (this.processing || this.retryQueue.length === 0) return
    this.processing = true
    while (this.retryQueue.length > 0) {
      const entry = this.retryQueue[0]

      const bridgeState = this.aePluginBridge?.state
      if (bridgeState && this.invalidStates.has(bridgeState)) {
        entry.status = 'failed'
        entry.lastError = 'Invalid bridge state: ' + bridgeState
        this.retryQueue.shift()
        this.emit('queue:failed', { id: entry.id, error: entry.lastError })
        if (entry.reject) entry.reject(new Error(entry.lastError))
        continue
      }

      if (entry.attempts > this.maxRetries) {
        entry.status = 'failed'
        this.retryQueue.shift()
        this.emit('queue:failed', { id: entry.id, error: entry.lastError })
        if (entry.reject) entry.reject(new Error(entry.lastError || 'Max retries exceeded'))
        continue
      }

      if (Date.now() - entry.queuedAt > 300000) {
        entry.status = 'failed'
        entry.lastError = 'Queue entry expired (5min timeout)'
        this.retryQueue.shift()
        this.emit('queue:expired', { id: entry.id })
        if (entry.reject) entry.reject(new Error(entry.lastError))
        continue
      }

      entry.status = 'running'
      this.emit('queue:running', { id: entry.id })
      try {
        const result = await entry.fn()
        entry.status = 'completed'
        this.retryQueue.shift()
        this.emit('queue:completed', { id: entry.id, result })
        if (entry.resolve) entry.resolve(result)
      } catch (error) {
        entry.attempts++
        entry.lastError = error.message
        entry.status = 'retrying'
        this.emit('queue:retrying', { id: entry.id, attempt: entry.attempts, error: error.message })
        const delay = this._calculateBackoff(entry.attempts - 1)
        await new Promise(r => setTimeout(r, delay))
        if (entry.attempts > this.maxRetries) {
          entry.status = 'failed'
          this.retryQueue.shift()
          this.emit('queue:failed', { id: entry.id, error: error.message })
          if (entry.reject) entry.reject(error)
        }
      }
    }
    this.processing = false
  }

  async recover(requestInfo) {
    const diagnostics = await this._runDiagnostics()
    const recoverySteps = []

    if (!this.aePluginBridge.connected) {
      recoverySteps.push({ step: 'reconnect', status: 'running' })
      try {
        await this.aePluginBridge.reconnect()
        recoverySteps[0].status = this.aePluginBridge.connected ? 'ok' : 'failed'
      } catch {
        recoverySteps[0].status = 'failed'
      }
    } else {
      recoverySteps.push({ step: 'reconnect', status: 'skipped', reason: 'already-connected' })
    }

    recoverySteps.push({ step: 'queue-cleanup', status: 'running' })
    const staleCount = this._cleanStaleState()
    recoverySteps[1] = { ...recoverySteps[1], status: 'ok', cleanedCount: staleCount }

    if (requestInfo && requestInfo.executionId) {
      recoverySteps.push({ step: 'execution-reconciliation', status: 'running' })
      const execRecord = this.executionHistory.find(e => e.id === requestInfo.executionId)
      if (execRecord) {
        recoverySteps[2] = { ...recoverySteps[2], status: execRecord.success ? 'ok' : 'needs-retry', found: true }
      } else {
        recoverySteps[2] = { ...recoverySteps[2], status: 'not-found' }
      }
    }

    return { success: this.aePluginBridge.connected, recoverySteps, diagnostics, timestamp: Date.now() }
  }

  async _attemptRecovery(failure) {
    const sortedStrategies = [...this.recoveryStrategies.values()].sort((a, b) => a.priority - b.priority)
    for (const strategy of sortedStrategies) {
      try {
        const result = await strategy.action(failure)
        if (result.recovered || result.action !== 'fail') {
          return result
        }
      } catch {}
    }
    return { recovered: false, action: 'fail' }
  }

  async _runDiagnostics() {
    const bridgeStatus = this.aePluginBridge.getStatus()
    return {
      connected: bridgeStatus.connected,
      state: bridgeStatus.state,
      pendingExecutions: bridgeStatus.pendingExecutions,
      latency: bridgeStatus.latency,
      uptime: bridgeStatus.uptime,
      lastActivity: bridgeStatus.lastActivity,
      reconnectAttempts: bridgeStatus.reconnectAttempts,
      queueLength: this.retryQueue.length,
      executionHistoryCount: this.executionHistory.length,
      timestamp: Date.now()
    }
  }

  _cleanStaleState(failure) {
    const cutoff = Date.now() - 300000
    const before = this.retryQueue.length
    this.retryQueue = this.retryQueue.filter(e => e.status === 'queued' || e.status === 'running')
    this.executionHistory = this.executionHistory.filter(e => (e.timestamp || 0) > cutoff)
    return before - this.retryQueue.length
  }

  _captureState() {
    return {
      connected: this.aePluginBridge.connected,
      pendingRequests: this.aePluginBridge.pending?.size || 0,
      queueLength: this.retryQueue.length
    }
  }

  _recordSuccess(id, context, attempt) {
    this.executionHistory.push({ id, context, success: true, attempt, timestamp: Date.now() })
    if (this.executionHistory.length > this.maxHistory) this.executionHistory.shift()
  }

  _recordFailure(failure) {
    this.executionHistory.push({ id: failure.executionId, error: failure.error, success: false, attempt: failure.attempt, timestamp: Date.now() })
    if (this.executionHistory.length > this.maxHistory) this.executionHistory.shift()
    this.emit('execution:failed', failure)
  }

  _calculateBackoff(attempt) {
    const delay = this.baseDelay * Math.pow(2, attempt)
    const jitter = Math.random() * 0.3 * delay
    return Math.min(delay + jitter, this.maxDelay)
  }

  getQueueStatus() {
    return {
      queued: this.retryQueue.filter(e => e.status === 'queued').length,
      running: this.retryQueue.filter(e => e.status === 'running').length,
      failed: this.retryQueue.filter(e => e.status === 'failed').length,
      completed: this.retryQueue.filter(e => e.status === 'completed').length,
      total: this.retryQueue.length
    }
  }

  getExecutionHistory(limit = 20) {
    return this.executionHistory.slice(-limit)
  }

  getRecoveryStrategies() {
    return [...this.recoveryStrategies.entries()].map(([key, val]) => ({
      key, name: val.name, priority: val.priority
    }))
  }

  destroy() {
    for (const entry of this.retryQueue) {
      if (entry.reject) entry.reject(new Error('ExecutionRecoverySystem shutting down'))
    }
    this.retryQueue = []
    this.executionHistory = []
    this.duplicateTracker.clear()
    this.processing = false
    this.recoveryStrategies.clear()
    this.removeAllListeners()
  }
}

module.exports = { ExecutionRecoverySystem }
