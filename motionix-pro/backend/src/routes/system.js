const express = require('express')
const { SYSTEM_TAXONOMY, SYSTEM_CLASSIFICATIONS, DEAD_SYSTEMS, HEURISTIC_SYSTEMS, AI_SYSTEMS, HYBRID_SYSTEMS } = require('../config/taxonomy')

const { Logger } = require('../utils/Logger')

module.exports = (observabilityService, aePluginBridge, aiCreativeOrchestrator, authOrchestrator, sessionPersistenceService, executionTimeline, runtimeEventBus) => {
  const router = express.Router()

  router.get('/architecture', (req, res) => {
    const orchestratorMeta = aiCreativeOrchestrator ? {
      initMetadata: aiCreativeOrchestrator.getInitMetadata ? aiCreativeOrchestrator.getInitMetadata() : {},
      systemClassification: aiCreativeOrchestrator.getSystemClassification ? aiCreativeOrchestrator.getSystemClassification() : {},
      systemTaxonomy: aiCreativeOrchestrator.getSystemTaxonomy ? aiCreativeOrchestrator.getSystemTaxonomy() : {}
    } : {}
    res.json({
      success: true,
      taxonomy: SYSTEM_TAXONOMY,
      summary: {
        totalSystems: Object.keys(SYSTEM_TAXONOMY).length,
        aiProviderCount: AI_SYSTEMS.length,
        heuristicCount: HEURISTIC_SYSTEMS.length,
        hybridCount: HYBRID_SYSTEMS.length,
        deadCount: DEAD_SYSTEMS.length
      },
      deadSystems: DEAD_SYSTEMS,
      heuristicSystems: HEURISTIC_SYSTEMS,
      aiSystems: AI_SYSTEMS,
      hybridSystems: HYBRID_SYSTEMS,
      ...orchestratorMeta,
      sourceTypeMetrics: observabilityService.getSourceTypeDistribution()
    })
  })

  router.get('/metrics', (req, res) => {
    res.json({ success: true, metrics: observabilityService.getMetrics(), uptime: observabilityService.getUptime() })
  })

  router.get('/metrics/executions', (req, res) => {
    res.json({ success: true, executions: observabilityService.metrics.executions })
  })

  router.get('/metrics/renders', (req, res) => {
    res.json({ success: true, renders: observabilityService.metrics.renders })
  })

  router.get('/metrics/previews', (req, res) => {
    res.json({ success: true, previews: observabilityService.metrics.previews })
  })

  router.get('/metrics/sync', (req, res) => {
    res.json({ success: true, sync: observabilityService.metrics.sync })
  })

  router.get('/metrics/api', (req, res) => {
    res.json({ success: true, api: observabilityService.metrics.api })
  })

  router.get('/metrics/ai', (req, res) => {
    res.json({ success: true, ai: observabilityService.metrics.ai })
  })

  router.get('/metrics/source-types', (req, res) => {
    res.json({ success: true, sourceTypes: observabilityService.getSourceTypeDistribution() })
  })

  router.get('/timings', (req, res) => {
    const type = req.query.type || null
    const limit = parseInt(req.query.limit) || 20
    res.json({ success: true, timings: observabilityService.getRecentTimings(type, limit) })
  })

  router.get('/latency', (req, res) => {
    const type = req.query.type || null
    res.json({ success: true, percentiles: observabilityService.getLatencyPercentiles(type) })
  })

  router.get('/health', async (req, res) => {
    try {
      const health = await observabilityService.runHealthCheck(aePluginBridge)
      res.json({ success: true, ...health })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/health/summary', (req, res) => {
    res.json({ success: true, summary: observabilityService.getHealthSummary() })
  })

  router.post('/metrics/reset', (req, res) => {
    observabilityService.resetMetrics()
    res.json({ success: true, message: 'Metrics reset' })
  })

  router.post('/persistence/export-backup', async (req, res) => {
    try {
      const { password } = req.body
      if (!password || password.length < 4) return res.status(400).json({ success: false, error: 'Password must be at least 4 characters' })
      res.json({ success: false, error: 'Vault not available in current runtime mode' })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/persistence/import-backup', async (req, res) => {
    try {
      const { backup, password } = req.body
      if (!backup || !password) return res.status(400).json({ success: false, error: 'Backup data and password required' })
      res.json({ success: false, error: 'Vault not available in current runtime mode' })
    } catch (error) {
      res.status(400).json({ success: false, error: error.message })
    }
  })

  router.post('/persistence/trigger-cleanup', (req, res) => {
    try {
      if (sessionPersistenceService && typeof sessionPersistenceService.triggerCleanup === 'function') {
        const count = sessionPersistenceService.triggerCleanup()
        const diag = sessionPersistenceService.getPersistenceDiagnostics()
        res.json({ success: true, cleanupCount: count, totalFiles: diag.totalFiles })
      } else {
        res.json({ success: false, error: 'Cleanup not available' })
      }
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/diagnostics', (req, res) => {
    const config = require('../config')
    const globals = req.app.locals
    const authDiag = authOrchestrator ? authOrchestrator.getPersistenceDiagnostics() : null

    const diagnostics = {
      timestamp: Date.now(),
      version: config.version,
      traceId: req.traceId,
      providers: {
        active: {},
        linkedAccounts: [],
        modelRouting: []
      },
      websocket: {
        activeConnections: globals.webSocketBridge?.getClientCount?.() || 0,
        channels: globals.subscriptionManager
          ? Object.keys(globals.subscriptionManager.getChannelStats?.() || {})
          : []
      },
      sse: {
        activeClients: 0
      },
      stream: {
        activeStreams: (globals.globalStreamMetrics?.getStreamMetrics?.()?.activeStreams) || 0,
        metrics: globals.globalStreamMetrics?.getStreamMetrics?.() || {}
      },
      plugin: {
        connected: globals.aePluginBridge?.getStatus?.()?.connected || false,
        state: globals.aePluginBridge?.getStatus?.()?.state || 'unknown'
      },
      recentErrors: observabilityService.metrics.errors.recentErrors.slice(-20),
      errorsByType: observabilityService.metrics.errors.byType,
      executionTimeline: executionTimeline ? executionTimeline.getSummary() : null
    }

    if (process.env.DEV_VERBOSE === 'true') {
      diagnostics.verbose = {
        timelineEvents: executionTimeline ? executionTimeline.getRecent(100) : [],
        ringLogs: require('../utils/Logger').Logger.getRingSnapshot(),
        memoryUsage: process.memoryUsage()
      }
    }

    res.json({ success: true, diagnostics })
  })

  router.get('/diagnostics/timeline', (req, res) => {
    const { traceId, flowId, sessionId, type } = req.query
    let events
    if (traceId) events = executionTimeline.findByTraceId(traceId)
    else if (flowId) events = executionTimeline.findByFlowId(flowId)
    else if (sessionId) events = executionTimeline.findBySessionId(sessionId)
    else if (type) events = executionTimeline.findByType(type)
    else events = executionTimeline.getRecent(parseInt(req.query.limit) || 100)
    res.json({ success: true, events, total: executionTimeline.getAll().length })
  })

  router.get('/diagnostics/logs', (req, res) => {
    const { category, level, limit } = req.query
    let logs = require('../utils/Logger').Logger.getRingSnapshot()
    if (category) logs = logs.filter(l => l.category === category)
    if (level) logs = logs.filter(l => l.level === level)
    if (limit) logs = logs.slice(-parseInt(limit))
    res.json({ success: true, logs, ringSize: require('../utils/Logger').Logger.getRing().length })
  })

  router.post('/diagnostics/crash', (req, res) => {
    const report = req.body
    if (executionTimeline) {
      executionTimeline.record('System_Error', {
        traceId: report.traceId,
        message: report.message,
        metadata: { component: report.component, phase: report.phase, provider: report.provider, url: report.url }
      })
    }
    const log = new Logger('Frontend', { traceId: report.traceId })
    log.error(`Frontend crash [${report.component}]: ${report.message}`, {
      error: report.stack,
      metadata: { phase: report.phase, provider: report.provider, url: report.url }
    })
    if (observabilityService) {
      observabilityService.recordError('FrontendCrash', report.message, {
        component: report.component,
        phase: report.phase,
        provider: report.provider
      })
    }
    res.json({ success: true })
  })

  router.post('/logs/ingest', (req, res) => {
    const { logs } = req.body
    if (!Array.isArray(logs)) return res.status(400).json({ success: false, error: 'logs must be an array' })
    const syslog = new Logger('Frontend')
    for (const entry of logs) {
      const log = new Logger(entry.category || 'Frontend', {
        traceId: entry.traceId,
        sessionId: entry.sessionId,
        flowId: entry.flowId
      })
      log._log(entry.level || 'info', entry.message, {
        provider: entry.provider,
        duration: entry.duration,
        error: entry.error,
        metadata: entry.metadata
      })
    }
    res.json({ success: true, ingested: logs.length })
  })

  router.get('/persistence', (req, res) => {
    const authDiag = authOrchestrator ? authOrchestrator.getPersistenceDiagnostics() : null
    const sessionDiag = sessionPersistenceService ? sessionPersistenceService.getPersistenceDiagnostics() : null
    const fullReport = observabilityService.getDiagnosticReport(authDiag)
    res.json({
      success: true,
      persistence: {
        vault: authDiag?.vault || null,
        providerStates: authDiag?.providerStates || [],
        sessionPersistence: sessionDiag,
        restoredCount: authDiag?.restoreLogCount || 0,
        authLogCount: authDiag?.authLogCount || 0
      },
      diagnostics: fullReport
    })
  })

  router.get('/runtime', (req, res) => {
    const globals = req.app.locals
    const activeIntervals = []
    if (globals.subscriptionManager && typeof globals.subscriptionManager.getChannelStats === 'function') {
      const stats = globals.subscriptionManager.getChannelStats()
      activeIntervals.push({ name: 'subscriptionManager.channels', count: Object.keys(stats).length })
    }
    const services = [
      { name: 'runtimeEventBus', active: !!globals.runtimeEventBus },
      { name: 'webSocketBridge', active: !!globals.webSocketBridge },
      { name: 'subscriptionManager', active: !!globals.subscriptionManager },
      { name: 'heartbeatManager', active: !!globals.webSocketBridge },
      { name: 'authOrchestrator', active: !!authOrchestrator },
      { name: 'geminiSessionManager', active: !!req.app.locals.geminiSessionManager }
    ]
    const memory = process.memoryUsage()
    res.json({
      success: true,
      uptime: process.uptime(),
      timestamp: Date.now(),
      services,
      activeIntervals,
      memory: {
        rss: Math.round(memory.rss / 1024 / 1024) + 'MB',
        heapTotal: Math.round(memory.heapTotal / 1024 / 1024) + 'MB',
        heapUsed: Math.round(memory.heapUsed / 1024 / 1024) + 'MB',
        external: Math.round(memory.external / 1024 / 1024) + 'MB'
      },
      activeConnections: globals.webSocketBridge ? globals.webSocketBridge.getClientCount() : 0
    })
  })

  return router
}
