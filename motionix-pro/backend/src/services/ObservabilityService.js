class ObservabilityService {
  constructor() {
    this.metrics = {
      executions: { total: 0, success: 0, failed: 0, totalLatency: 0, avgLatency: 0 },
      renders: { total: 0, success: 0, failed: 0, totalDuration: 0, avgDuration: 0 },
      previews: { total: 0, success: 0, failed: 0, totalGenerationTime: 0, avgGenerationTime: 0 },
      sync: { totalPolls: 0, totalChanges: 0, avgPollDuration: 0 },
      api: { totalRequests: 0, byEndpoint: {} },
      ai: { totalRequests: 0, totalLatency: 0, avgLatency: 0, byProvider: {} },
      reconnects: { total: 0, successful: 0, failed: 0 },
      errors: { total: 0, byType: {}, recentErrors: [] },
      degradation: {
        totalDegradations: 0,
        totalRecoveries: 0,
        currentDegraded: 0,
        degradationEvents: [],
        recoveryEvents: []
      },
      reverification: {
        totalAttempts: 0,
        totalSuccesses: 0,
        totalFailures: 0,
        byProvider: {}
      },
      session: {
        totalStaleDetections: 0,
        totalAuthFailures: 0,
        totalRedirectDetections: 0,
        totalTimeouts: 0,
        lastSessionValidation: null
      },
      heartbeat: {
        totalHeartbeats: 0,
        totalFailures: 0,
        totalRecoveries: 0,
        lastHeartbeat: null,
        lastFailure: null
      },
      liveness: {
        totalChecks: 0,
        totalReachable: 0,
        totalUnreachable: 0,
        byProvider: {}
      },
      sourceTypes: {
        total: 0,
        ai: 0,
        heuristic: 0,
        template: 0,
        hybrid: 0,
        degraded: 0,
        unknown: 0,
        byService: {}
      }
    }
    this.timings = []
    this.maxTimings = 500
    this.maxRecentErrors = 50
    this.startTime = Date.now()
    this.healthChecks = {
      lastCheck: null,
      status: 'unknown',
      checks: {}
    }
    this.stressTestResults = []
    this.maxStressTests = 20
  }

  recordDegradation(provider, event) {
    this.metrics.degradation.totalDegradations++
    this.metrics.degradation.currentDegraded++
    this.metrics.degradation.degradationEvents.push({
      provider,
      ...event,
      timestamp: Date.now()
    })
    if (this.metrics.degradation.degradationEvents.length > 100) {
      this.metrics.degradation.degradationEvents.shift()
    }
  }

  recordRecovery(provider, event) {
    this.metrics.degradation.totalRecoveries++
    this.metrics.degradation.currentDegraded = Math.max(0, this.metrics.degradation.currentDegraded - 1)
    this.metrics.degradation.recoveryEvents.push({
      provider,
      ...event,
      timestamp: Date.now()
    })
    if (this.metrics.degradation.recoveryEvents.length > 100) {
      this.metrics.degradation.recoveryEvents.shift()
    }
  }

  recordReVerification(provider, success, details = {}) {
    this.metrics.reverification.totalAttempts++
    if (!this.metrics.reverification.byProvider[provider]) {
      this.metrics.reverification.byProvider[provider] = { attempts: 0, successes: 0, failures: 0 }
    }
    this.metrics.reverification.byProvider[provider].attempts++
    if (success) {
      this.metrics.reverification.totalSuccesses++
      this.metrics.reverification.byProvider[provider].successes++
    } else {
      this.metrics.reverification.totalFailures++
      this.metrics.reverification.byProvider[provider].failures++
    }
  }

  recordSessionEvent(type, provider, details = {}) {
    if (type === 'stale') {
      this.metrics.session.totalStaleDetections++
    } else if (type === 'auth_failure') {
      this.metrics.session.totalAuthFailures++
    } else if (type === 'redirect') {
      this.metrics.session.totalRedirectDetections++
    } else if (type === 'timeout') {
      this.metrics.session.totalTimeouts++
    } else if (type === 'validation') {
      this.metrics.session.lastSessionValidation = Date.now()
    }
  }

  recordHeartbeat(success) {
    this.metrics.heartbeat.totalHeartbeats++
    this.metrics.heartbeat.lastHeartbeat = Date.now()
    if (!success) {
      this.metrics.heartbeat.totalFailures++
      this.metrics.heartbeat.lastFailure = Date.now()
    }
  }

  recordRecoveryEvent() {
    this.metrics.heartbeat.totalRecoveries++
    this.metrics.heartbeat.lastRecovery = Date.now()
  }

  recordLivenessCheck(provider, reachable, latency) {
    this.metrics.liveness.totalChecks++
    if (!this.metrics.liveness.byProvider[provider]) {
      this.metrics.liveness.byProvider[provider] = { checks: 0, reachable: 0, unreachable: 0, totalLatency: 0 }
    }
    const p = this.metrics.liveness.byProvider[provider]
    p.checks++
    p.totalLatency += latency
    if (reachable) {
      this.metrics.liveness.totalReachable++
      p.reachable++
    } else {
      this.metrics.liveness.totalUnreachable++
      p.unreachable++
    }
  }

  recordSourceType(sourceType, serviceName = 'unknown') {
    this.metrics.sourceTypes.total++
    if (this.metrics.sourceTypes[sourceType] !== undefined) {
      this.metrics.sourceTypes[sourceType]++
    }
    if (!this.metrics.sourceTypes.byService[serviceName]) {
      this.metrics.sourceTypes.byService[serviceName] = { total: 0, ai: 0, heuristic: 0, template: 0, hybrid: 0, degraded: 0, unknown: 0 }
    }
    const svc = this.metrics.sourceTypes.byService[serviceName]
    svc.total++
    if (svc[sourceType] !== undefined) svc[sourceType]++
  }

  recordHeuristicUsage(serviceName = 'unknown') {
    this.recordSourceType('heuristic', serviceName)
  }

  recordTemplateUsage(serviceName = 'unknown') {
    this.recordSourceType('template', serviceName)
  }

  recordHybridUsage(serviceName = 'unknown') {
    this.recordSourceType('hybrid', serviceName)
  }

  recordAiUsage(serviceName = 'unknown') {
    this.recordSourceType('ai', serviceName)
  }

  recordDegradedUsage(serviceName = 'unknown') {
    this.recordSourceType('degraded', serviceName)
  }

  getSourceTypeDistribution() {
    const st = this.metrics.sourceTypes
    return {
      total: st.total,
      ai: st.ai,
      heuristic: st.heuristic,
      template: st.template,
      hybrid: st.hybrid,
      degraded: st.degraded,
      unknown: st.unknown,
      aiPercent: st.total > 0 ? Math.round((st.ai / st.total) * 10000) / 100 : 0,
      heuristicPercent: st.total > 0 ? Math.round((st.heuristic / st.total) * 10000) / 100 : 0,
      templatePercent: st.total > 0 ? Math.round((st.template / st.total) * 10000) / 100 : 0,
      hybridPercent: st.total > 0 ? Math.round((st.hybrid / st.total) * 10000) / 100 : 0,
      degradedPercent: st.total > 0 ? Math.round((st.degraded / st.total) * 10000) / 100 : 0,
      byService: st.byService
    }
  }

  recordReconnect(success) {
    this.metrics.reconnects.total++
    if (success) this.metrics.reconnects.successful++
    else this.metrics.reconnects.failed++
  }

  recordError(type, message, context = {}) {
    this.metrics.errors.total++
    this.metrics.errors.byType[type] = (this.metrics.errors.byType[type] || 0) + 1
    this.metrics.errors.recentErrors.push({
      type, message, context,
      timestamp: Date.now()
    })
    if (this.metrics.errors.recentErrors.length > this.maxRecentErrors) {
      this.metrics.errors.recentErrors.shift()
    }
  }

  runStressTests(services = {}) {
    const results = []
    const timestamp = Date.now()

    if (services.aePluginBridge) {
      const bridgeStatus = services.aePluginBridge.getStatus()
      results.push({
        test: 'ae-bridge-connection',
        passed: bridgeStatus.connected,
        detail: bridgeStatus.connected ? 'Connected successfully' : 'Disconnected',
        state: bridgeStatus.state,
        latency: bridgeStatus.latency,
        pendingExecutions: bridgeStatus.pendingExecutions
      })
    }

    if (services.executionRecoverySystem) {
      const queueStatus = services.executionRecoverySystem.getQueueStatus()
      results.push({
        test: 'execution-recovery-queue',
        passed: queueStatus.failed === 0,
        detail: `${queueStatus.queued} queued, ${queueStatus.running} running, ${queueStatus.failed} failed`,
        queueStatus
      })
      const history = services.executionRecoverySystem.getExecutionHistory(10)
      const recentSuccessRate = history.length > 0
        ? history.filter(h => h.success).length / history.length
        : 1
      results.push({
        test: 'execution-success-rate',
        passed: recentSuccessRate >= 0.7,
        detail: `${(recentSuccessRate * 100).toFixed(0)}% success rate (last ${history.length} executions)`,
        recentSuccessRate: Math.round(recentSuccessRate * 100) / 100
      })
    }

    if (services.renderPipelineService) {
      const stats = services.renderPipelineService.getQueueStats()
      results.push({
        test: 'render-pipeline',
        passed: stats.failed <= stats.completed * 0.5 || stats.total === 0,
        detail: `${stats.completed} completed, ${stats.failed} failed, ${stats.queued} queued`,
        stats
      })
    }

    if (services.liveSyncService) {
      const syncState = services.liveSyncService.getCurrentState()
      results.push({
        test: 'live-sync-state',
        passed: syncState !== null || !services.aePluginBridge?.connected,
        detail: syncState ? 'Sync state present' : 'No sync state (expected if disconnected)',
        hasState: syncState !== null
      })
    }

    results.push({
      test: 'memory-usage',
      passed: true,
      detail: `Approx ${process.memoryUsage ? Math.round(process.memoryUsage().heapUsed / 1024 / 1024) + 'MB' : 'N/A'} heap used`,
      timestamp
    })

    results.push({
      test: 'uptime',
      passed: this.getUptime() >= 0,
      detail: `${Math.round(this.getUptime() / 1000)}s uptime`,
      uptime: this.getUptime()
    })

    const allPassed = results.every(r => r.passed)
    const stressTestRecord = {
      timestamp,
      allPassed,
      passedCount: results.filter(r => r.passed).length,
      totalCount: results.length,
      results,
      diagnostics: {
        errorRate: this.metrics.executions.total > 0
          ? Math.round((this.metrics.executions.failed / this.metrics.executions.total) * 10000) / 100
          : 0,
        totalErrors: this.metrics.errors.total,
        recentErrorTypes: Object.entries(this.metrics.errors.byType)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([type, count]) => ({ type, count })),
        degradationCount: this.metrics.degradation.totalDegradations,
        recoveryCount: this.metrics.degradation.totalRecoveries,
        reverificationSuccessRate: this.metrics.reverification.totalAttempts > 0
          ? Math.round((this.metrics.reverification.totalSuccesses / this.metrics.reverification.totalAttempts) * 100) / 100
          : 1,
        livenessReachableRate: this.metrics.liveness.totalChecks > 0
          ? Math.round((this.metrics.liveness.totalReachable / this.metrics.liveness.totalChecks) * 100) / 100
          : 1,
        staleSessionCount: this.metrics.session.totalStaleDetections
      }
    }

    this.stressTestResults.push(stressTestRecord)
    if (this.stressTestResults.length > this.maxStressTests) {
      this.stressTestResults.shift()
    }

    return stressTestRecord
  }

  getStressTestHistory() {
    return this.stressTestResults
  }

  getDiagnosticReport(persistenceDiag = null) {
    return {
      summary: {
        uptime: this.getUptime(),
        totalExecutions: this.metrics.executions.total,
        executionSuccessRate: this.metrics.executions.total > 0
          ? Math.round((this.metrics.executions.success / this.metrics.executions.total) * 10000) / 100
          : 100,
        totalRenders: this.metrics.renders.total,
        renderSuccessRate: this.metrics.renders.total > 0
          ? Math.round((this.metrics.renders.success / this.metrics.renders.total) * 10000) / 100
          : 100,
        totalErrors: this.metrics.errors.total,
        reconnectsAttempted: this.metrics.reconnects.total,
        reconnectsSuccessful: this.metrics.reconnects.successful,
        totalDegradations: this.metrics.degradation.totalDegradations,
        totalRecoveries: this.metrics.degradation.totalRecoveries,
        currentDegraded: this.metrics.degradation.currentDegraded,
        reverificationAttempts: this.metrics.reverification.totalAttempts,
        reverificationSuccessRate: this.metrics.reverification.totalAttempts > 0
          ? Math.round((this.metrics.reverification.totalSuccesses / this.metrics.reverification.totalAttempts) * 10000) / 100
          : 100,
        livenessChecks: this.metrics.liveness.totalChecks,
        livenessReachableRate: this.metrics.liveness.totalChecks > 0
          ? Math.round((this.metrics.liveness.totalReachable / this.metrics.liveness.totalChecks) * 10000) / 100
          : 100,
        staleSessionsDetected: this.metrics.session.totalStaleDetections
      },
      recentErrors: this.metrics.errors.recentErrors.slice(-10),
      errorBreakdown: this.metrics.errors.byType,
      bottlenecks: this._identifyBottlenecks(),
      recoveryRecommendations: this._generateRecoveryRecommendations(),
      ...(persistenceDiag ? { persistence: persistenceDiag } : {})
    }
  }

  _identifyBottlenecks() {
    const bottlenecks = []

    if (this.metrics.previews.total > 5) {
      const avgGenTime = this.metrics.previews.avgGenerationTime
      if (avgGenTime > 15000) {
        bottlenecks.push({
          area: 'preview-generation',
          severity: 'high',
          detail: `Average preview generation time ${Math.round(avgGenTime)}ms exceeds 15s threshold`,
          suggestion: 'Consider reducing frame count or using lower resolution previews'
        })
      }
    }

    if (this.metrics.executions.total > 5) {
      const successRate = this.metrics.executions.success / this.metrics.executions.total
      if (successRate < 0.7) {
        bottlenecks.push({
          area: 'execution-reliability',
          severity: 'high',
          detail: `Execution success rate ${(successRate * 100).toFixed(0)}% below 70% threshold`,
          suggestion: 'Check AE plugin connection stability and retry configuration'
        })
      }
    }

    if (this.metrics.reconnects.failed > this.metrics.reconnects.total * 0.5 && this.metrics.reconnects.total > 3) {
      bottlenecks.push({
        area: 'reconnect-stability',
        severity: 'medium',
        detail: `High reconnect failure rate (${this.metrics.reconnects.failed}/${this.metrics.reconnects.total})`,
        suggestion: 'Verify backend and AE plugin are running and accessible'
      })
    }

    if (this.metrics.degradation.totalDegradations > this.metrics.degradation.totalRecoveries * 3 && this.metrics.degradation.totalDegradations > 5) {
      bottlenecks.push({
        area: 'provider-degradation',
        severity: 'high',
        detail: `High degradation rate (${this.metrics.degradation.totalDegradations} degradations vs ${this.metrics.degradation.totalRecoveries} recoveries)`,
        suggestion: 'Check provider API keys, rate limits, and network connectivity'
      })
    }

    if (this.metrics.liveness.totalChecks > 10 && this.metrics.liveness.totalUnreachable > this.metrics.liveness.totalChecks * 0.3) {
      bottlenecks.push({
        area: 'provider-liveness',
        severity: 'high',
        detail: `Provider unreachable ${this.metrics.liveness.totalUnreachable}/${this.metrics.liveness.totalChecks} times (${Math.round(this.metrics.liveness.totalUnreachable / this.metrics.liveness.totalChecks * 100)}%)`,
        suggestion: 'Check network connectivity and provider API status'
      })
    }

    return bottlenecks
  }

  _generateRecoveryRecommendations() {
    const recommendations = []

    if (this.metrics.errors.byType['timeout'] > 3) {
      recommendations.push('Consider increasing execution or render timeout values')
    }
    if (this.metrics.errors.byType['disconnect'] > 3) {
      recommendations.push('Enable WebSocket keepalive pings and verify AE plugin heartbeat')
    }
    if (this.metrics.renders.failed > this.metrics.renders.total * 0.3 && this.metrics.renders.total > 5) {
      recommendations.push('Review render output directory permissions and disk space')
    }
    if (this.metrics.session.totalStaleDetections > 5) {
      recommendations.push('Browser sessions detected as stale - re-authentication may be required')
    }
    if (this.metrics.degradation.totalDegradations > 5 && this.metrics.degradation.totalRecoveries < this.metrics.degradation.totalDegradations * 0.5) {
      recommendations.push('Multiple providers degraded without recovery - check API keys and provider status pages')
    }
    if (this.metrics.reverification.totalFailures > this.metrics.reverification.totalAttempts * 0.5 && this.metrics.reverification.totalAttempts > 5) {
      recommendations.push('High provider re-verification failure rate - providers may be unreachable or credentials may have expired')
    }

    return recommendations
  }

  recordExecution(result) {
    this.metrics.executions.total++
    if (result.success) this.metrics.executions.success++
    else this.metrics.executions.failed++
    if (result.latency) {
      this.metrics.executions.totalLatency += result.latency
      this.metrics.executions.avgLatency = this.metrics.executions.totalLatency / this.metrics.executions.total
    }
    this._recordTiming('execution', result)
  }

  recordRender(result) {
    this.metrics.renders.total++
    if (result.success) this.metrics.renders.success++
    else this.metrics.renders.failed++
    if (result.duration) {
      this.metrics.renders.totalDuration += result.duration
      this.metrics.renders.avgDuration = this.metrics.renders.totalDuration / this.metrics.renders.total
    }
    this._recordTiming('render', result)
  }

  recordPreview(result) {
    this.metrics.previews.total++
    if (result.success) this.metrics.previews.success++
    else this.metrics.previews.failed++
    if (result.generationTime) {
      this.metrics.previews.totalGenerationTime += result.generationTime
      this.metrics.previews.avgGenerationTime = this.metrics.previews.totalGenerationTime / this.metrics.previews.total
    }
    this._recordTiming('preview', result)
  }

  recordSync(pollResult) {
    this.metrics.sync.totalPolls++
    if (pollResult.changes) this.metrics.sync.totalChanges += pollResult.changes
    if (pollResult.duration) {
      this.metrics.sync.avgPollDuration = (
        (this.metrics.sync.avgPollDuration * (this.metrics.sync.totalPolls - 1)) + pollResult.duration
      ) / this.metrics.sync.totalPolls
    }
  }

  recordApiRequest(endpoint, method, statusCode, latency) {
    this.metrics.api.totalRequests++
    const key = `${method} ${endpoint}`
    if (!this.metrics.api.byEndpoint[key]) {
      this.metrics.api.byEndpoint[key] = { count: 0, totalLatency: 0, avgLatency: 0, statusCodes: {} }
    }
    const ep = this.metrics.api.byEndpoint[key]
    ep.count++
    ep.totalLatency += latency
    ep.avgLatency = ep.totalLatency / ep.count
    ep.statusCodes[statusCode] = (ep.statusCodes[statusCode] || 0) + 1
  }

  recordAiRequest(provider, latency, success) {
    this.metrics.ai.totalRequests++
    this.metrics.ai.totalLatency += latency
    this.metrics.ai.avgLatency = this.metrics.ai.totalLatency / this.metrics.ai.totalRequests
    if (!this.metrics.ai.byProvider[provider]) {
      this.metrics.ai.byProvider[provider] = { total: 0, success: 0, failed: 0, totalLatency: 0, avgLatency: 0 }
    }
    const p = this.metrics.ai.byProvider[provider]
    p.total++
    if (success) p.success++
    else p.failed++
    p.totalLatency += latency
    p.avgLatency = p.totalLatency / p.total
  }

  _recordTiming(type, data) {
    this.timings.push({
      type,
      timestamp: Date.now(),
      success: data.success,
      latency: data.latency || data.duration || 0,
      label: data.label || data.compName || ''
    })
    if (this.timings.length > this.maxTimings) this.timings.shift()
  }

  async runHealthCheck(aePluginBridge) {
    this.healthChecks.lastCheck = Date.now()
    const checks = {}
    checks.server = { status: 'ok', uptime: this.getUptime() }
    if (aePluginBridge) {
      const bridgeStatus = aePluginBridge.getStatus()
      checks.aePlugin = {
        status: bridgeStatus.connected ? 'ok' : 'degraded',
        connected: bridgeStatus.connected,
        state: bridgeStatus.state,
        latency: bridgeStatus.latency,
        uptime: bridgeStatus.uptime,
        pendingExecutions: bridgeStatus.pendingExecutions
      }
    }
    checks.metrics = {
      totalExecutions: this.metrics.executions.total,
      successRate: this.metrics.executions.total > 0
        ? Math.round((this.metrics.executions.success / this.metrics.executions.total) * 10000) / 100
        : 100,
      avgExecutionLatency: Math.round(this.metrics.executions.avgLatency),
      avgRenderDuration: Math.round(this.metrics.renders.avgDuration),
      totalApiRequests: this.metrics.api.totalRequests,
      degradationCount: this.metrics.degradation.totalDegradations,
      livenessReachableRate: this.metrics.liveness.totalChecks > 0
        ? Math.round((this.metrics.liveness.totalReachable / this.metrics.liveness.totalChecks) * 10000) / 100
        : 100
    }
    const allOk = Object.values(checks).every(c => c.status === 'ok' || c.status === undefined)
    this.healthChecks.status = allOk ? 'healthy' : 'degraded'
    this.healthChecks.checks = checks
    return { status: this.healthChecks.status, checks, timestamp: Date.now() }
  }

  getMetrics() {
    return {
      executions: { ...this.metrics.executions },
      renders: { ...this.metrics.renders },
      previews: { ...this.metrics.previews },
      sync: { ...this.metrics.sync },
      api: {
        totalRequests: this.metrics.api.totalRequests,
        endpoints: Object.entries(this.metrics.api.byEndpoint).map(([key, val]) => ({
          endpoint: key, count: val.count, avgLatency: Math.round(val.avgLatency)
        }))
      },
      ai: {
        totalRequests: this.metrics.ai.totalRequests,
        avgLatency: Math.round(this.metrics.ai.avgLatency),
        byProvider: Object.entries(this.metrics.ai.byProvider).map(([key, val]) => ({
          provider: key, total: val.total, success: val.success, failed: val.failed, avgLatency: Math.round(val.avgLatency)
        }))
      },
      degradation: { ...this.metrics.degradation },
      reverification: { ...this.metrics.reverification },
      session: { ...this.metrics.session },
      heartbeat: { ...this.metrics.heartbeat },
      liveness: { ...this.metrics.liveness },
      sourceTypes: this.getSourceTypeDistribution()
    }
  }

  getRecentTimings(type, limit = 20) {
    const filtered = type ? this.timings.filter(t => t.type === type) : this.timings
    return filtered.slice(-limit)
  }

  getLatencyPercentiles(type) {
    const timings = type ? this.timings.filter(t => t.type === type) : this.timings
    if (timings.length === 0) return null
    const values = timings.map(t => t.latency).sort((a, b) => a - b)
    return {
      p50: values[Math.floor(values.length * 0.5)] || 0,
      p90: values[Math.floor(values.length * 0.9)] || 0,
      p95: values[Math.floor(values.length * 0.95)] || 0,
      p99: values[Math.floor(values.length * 0.99)] || 0,
      min: values[0] || 0,
      max: values[values.length - 1] || 0,
      count: values.length
    }
  }

  getUptime() {
    return Date.now() - this.startTime
  }

  getHealthSummary() {
    return {
      status: this.healthChecks.status || 'unknown',
      uptime: this.getUptime(),
      totalExecutions: this.metrics.executions.total,
      successRate: this.metrics.executions.total > 0
        ? Math.round((this.metrics.executions.success / this.metrics.executions.total) * 10000) / 100
        : 100,
      avgLatency: Math.round(this.metrics.executions.avgLatency),
      lastCheck: this.healthChecks.lastCheck,
      totalDegradations: this.metrics.degradation.totalDegradations,
      totalRecoveries: this.metrics.degradation.totalRecoveries,
      currentDegraded: this.metrics.degradation.currentDegraded
    }
  }

  resetMetrics() {
    this.metrics = {
      executions: { total: 0, success: 0, failed: 0, totalLatency: 0, avgLatency: 0 },
      renders: { total: 0, success: 0, failed: 0, totalDuration: 0, avgDuration: 0 },
      previews: { total: 0, success: 0, failed: 0, totalGenerationTime: 0, avgGenerationTime: 0 },
      sync: { totalPolls: 0, totalChanges: 0, avgPollDuration: 0 },
      api: { totalRequests: 0, byEndpoint: {} },
      ai: { totalRequests: 0, totalLatency: 0, avgLatency: 0, byProvider: {} },
      reconnects: { total: 0, successful: 0, failed: 0 },
      errors: { total: 0, byType: {}, recentErrors: [] },
      degradation: { totalDegradations: 0, totalRecoveries: 0, currentDegraded: 0, degradationEvents: [], recoveryEvents: [] },
      reverification: { totalAttempts: 0, totalSuccesses: 0, totalFailures: 0, byProvider: {} },
      session: { totalStaleDetections: 0, totalAuthFailures: 0, totalRedirectDetections: 0, totalTimeouts: 0, lastSessionValidation: null },
      heartbeat: { totalHeartbeats: 0, totalFailures: 0, totalRecoveries: 0, lastHeartbeat: null, lastFailure: null },
      liveness: { totalChecks: 0, totalReachable: 0, totalUnreachable: 0, byProvider: {} },
      sourceTypes: { total: 0, ai: 0, heuristic: 0, template: 0, hybrid: 0, degraded: 0, unknown: 0, byService: {} }
    }
    this.healthChecks = { lastCheck: null, status: 'unknown', checks: {} }
  }

  destroy() {
    this.timings = []
    this.stressTestResults = []
    this.metrics.errors.recentErrors = []
    this.metrics.degradation.degradationEvents = []
    this.metrics.degradation.recoveryEvents = []
  }
}

module.exports = { ObservabilityService }
