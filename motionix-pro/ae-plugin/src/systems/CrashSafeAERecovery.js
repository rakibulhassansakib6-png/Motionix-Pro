// CrashSafeAERecovery - Handles crash recovery, reconnection, and safe state restoration
export class CrashSafeAERecovery {
  constructor(plugin) {
    this.plugin = plugin
    this.ae = this.plugin.ae
    this.connectionManager = plugin.systems?.AEConnectionManager || null
    this.stateSync = plugin.systems?.AEStateSynchronization || null
    this.recoveryAttempts = 0
    this.maxRecoveryAttempts = 3
    this.recovered = false
  }

  async initialize() {
    this.recoveryAttempts = 0
    this.recovered = false
    return this
  }

  async detectCrash() {
    try {
      const script = `
        JSON.stringify({ alive: true, version: app.version });
      `
      await this.ae.executeScript(script)
      return { crashed: false }
    } catch (error) {
      return {
        crashed: true,
        error: error.message,
        recoverable: this.recoveryAttempts < this.maxRecoveryAttempts
      }
    }
  }

  async attemptRecovery() {
    this.recoveryAttempts++
    const crashStatus = await this.detectCrash()
    if (!crashStatus.crashed) {
      this.recovered = true
      return { recovered: true, attempts: this.recoveryAttempts }
    }
    if (this.recoveryAttempts > this.maxRecoveryAttempts) {
      return {
        recovered: false,
        attempts: this.recoveryAttempts,
        error: 'Max recovery attempts exceeded'
      }
    }
    try {
      if (this.connectionManager) {
        await this.connectionManager.disconnect()
        await this.connectionManager.connect()
      }
      const verify = await this.detectCrash()
      if (!verify.crashed) {
        this.recovered = true
        return { recovered: true, attempts: this.recoveryAttempts }
      }
      if (this.connectionManager) {
        await this.connectionManager.reconnect()
      }
      const verify2 = await this.detectCrash()
      this.recovered = !verify2.crashed
      return {
        recovered: this.recovered,
        attempts: this.recoveryAttempts
      }
    } catch (error) {
      return {
        recovered: false,
        attempts: this.recoveryAttempts,
        error: error.message
      }
    }
  }

  async restoreAfterCrash(compId) {
    const crashStatus = await this.detectCrash()
    if (crashStatus.crashed) {
      const recovery = await this.attemptRecovery()
      if (!recovery.recovered) {
        return { success: false, ...recovery }
      }
    }
    if (this.stateSync && compId) {
      try {
        const snapshots = this.stateSync.listSnapshots(compId)
      const snapshotId = snapshots.length > 0 ? snapshots[snapshots.length - 1].id : null
        if (snapshotId) {
          await this.stateSync.restore(snapshotId)
          return { success: true, restored: true, snapshotId }
        }
      } catch {
        // Snapshot restoration failed, continue
      }
    }
    return { success: true, restored: false }
  }

  async safeExecute(compId, label, operationFn) {
    const preCheck = await this.detectCrash()
    if (preCheck.crashed) {
      const recovery = await this.restoreAfterCrash(compId)
      if (!recovery.success) {
        throw new Error(`Cannot execute: AE crashed and recovery failed - ${recovery.error}`)
      }
    }
    try {
      return await operationFn()
    } catch (error) {
      const postCheck = await this.detectCrash()
      if (postCheck.crashed) {
        await this.attemptRecovery()
      }
      throw error
    }
  }

  async verifyAEIntegrity() {
    const checks = []
    try {
      const script = `
        JSON.stringify({
          hasProject: app.project !== null,
          projectItems: app.project.items.length,
          renderQueueItems: app.project.renderQueue.numItems,
          haveMultipleProjects: app.project.haveMultipleProjects
        });
      `
      const raw = await this.ae.executeScript(script)
      const result = typeof raw === 'string' ? JSON.parse(raw) : raw
      checks.push({ check: 'project_access', passed: true, data: result })
    } catch (error) {
      checks.push({ check: 'project_access', passed: false, error: error.message })
    }
    try {
      const script2 = `JSON.stringify({ memory: app.memory });`
      await this.ae.executeScript(script2)
      checks.push({ check: 'memory_access', passed: true })
    } catch (error) {
      checks.push({ check: 'memory_access', passed: false, error: error.message })
    }
    const allPassed = checks.every(c => c.passed)
    return { healthy: allPassed, checks }
  }

  isRecovered() {
    return this.recovered
  }

  getRecoveryAttempts() {
    return this.recoveryAttempts
  }

  reset() {
    this.recoveryAttempts = 0
    this.recovered = false
  }

  destroy() {
    this.recoveryAttempts = 0
    this.recovered = false
  }
}
