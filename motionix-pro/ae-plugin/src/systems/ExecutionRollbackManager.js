// ExecutionRollbackManager - Coordinates safe rollback of failed AE operations
export class ExecutionRollbackManager {
  constructor(plugin) {
    this.plugin = plugin
    this.ae = this.plugin.ae
    this.stateSync = plugin.systems?.AEStateSynchronization || null
    this.rollbackLog = []
    this.maxLogEntries = 50
  }

  async initialize() {
    this.rollbackLog = []
    return this
  }

  async createCheckpoint(compId, label) {
    if (!this.stateSync) {
      throw new Error('AEStateSynchronization not available')
    }
    const snapshot = await this.stateSync.snapshot(compId, label || 'rollback_checkpoint')
    this.rollbackLog.push({
      type: 'checkpoint',
      snapshotId: snapshot.id,
      compId,
      label: label || 'checkpoint',
      timestamp: Date.now()
    })
    this._trimLog()
    return snapshot.id
  }

  async rollbackToCheckpoint(snapshotId) {
    if (!this.stateSync) {
      throw new Error('AEStateSynchronization not available')
    }
    const entry = this.rollbackLog.find(e => e.snapshotId === snapshotId)
    if (!entry) {
      throw new Error(`Checkpoint ${snapshotId} not found`)
    }
    try {
      await this.stateSync.restore(snapshotId)
      this.rollbackLog.push({
        type: 'rollback',
        snapshotId,
        compId: entry.compId,
        timestamp: Date.now(),
        success: true
      })
      this._trimLog()
      return true
    } catch (error) {
      this.rollbackLog.push({
        type: 'rollback',
        snapshotId,
        compId: entry.compId,
        timestamp: Date.now(),
        success: false,
        error: error.message
      })
      this._trimLog()
      throw error
    }
  }

  async executeWithRollback(compId, label, operationFn) {
    const checkpointId = await this.createCheckpoint(compId, label)
    try {
      const result = await operationFn()
      this.rollbackLog.push({
        type: 'commit',
        snapshotId: checkpointId,
        compId,
        label,
        timestamp: Date.now(),
        success: true
      })
      this._trimLog()
      return { success: true, result, checkpointId }
    } catch (error) {
      this.rollbackLog.push({
        type: 'error',
        snapshotId: checkpointId,
        compId,
        label,
        error: error.message,
        timestamp: Date.now()
      })
      this._trimLog()
      try {
        await this.rollbackToCheckpoint(checkpointId)
        return { success: false, error: error.message, rolledBack: true, checkpointId }
      } catch (rollbackError) {
        return {
          success: false,
          error: error.message,
          rollbackError: rollbackError.message,
          rolledBack: false,
          checkpointId
        }
      }
    }
  }

  async executeBatchWithRollback(compId, label, operations) {
    const checkpointId = await this.createCheckpoint(compId, label)
    const results = []
    for (let i = 0; i < operations.length; i++) {
      try {
        const result = await operations[i]()
        results.push({ index: i, success: true, result })
      } catch (error) {
        results.push({ index: i, success: false, error: error.message })
        await this.rollbackToCheckpoint(checkpointId)
        return {
          success: false,
          results,
          failedAt: i,
          rolledBack: true,
          checkpointId
        }
      }
    }
    return { success: true, results, checkpointId }
  }

  async getLastGoodState(compId) {
    for (let i = this.rollbackLog.length - 1; i >= 0; i--) {
      const entry = this.rollbackLog[i]
      if (entry.compId === compId && entry.type === 'checkpoint') {
        return entry.snapshotId
      }
    }
    return null
  }

  getRollbackHistory(compId) {
    if (compId) {
      return this.rollbackLog.filter(e => e.compId === compId)
    }
    return [...this.rollbackLog]
  }

  clearHistory(compId) {
    if (compId) {
      this.rollbackLog = this.rollbackLog.filter(e => e.compId !== compId)
    } else {
      this.rollbackLog = []
    }
  }

  _trimLog() {
    while (this.rollbackLog.length > this.maxLogEntries) {
      this.rollbackLog.shift()
    }
  }

  destroy() {
    this.rollbackLog = []
  }
}
