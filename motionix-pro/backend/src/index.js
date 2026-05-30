require('dotenv').config()
const express = require('express')
const http = require('http')
const path = require('path')
const cors = require('cors')
const helmet = require('helmet')
const compression = require('compression')
const { WebSocketServer } = require('ws')
const { Orchestrator } = require('./core/Orchestrator')
const { ProviderManager } = require('./services/ProviderManager')
const { AuthManager } = require('./services/AuthManager')
const { AuthOrchestrator } = require('./services/AuthOrchestrator')
const { AICreativeOrchestrator } = require('./services/ai')
const { AEPluginBridge } = require('./services/AEPluginBridge')
const { CreativeMemorySystem } = require('./services/CreativeMemorySystem')
const { StoryboardService } = require('./services/StoryboardService')
const { CompositionStateTracker } = require('./services/CompositionStateTracker')
const { LiveSyncService } = require('./services/LiveSyncService')
const { ExecutionRecoverySystem } = require('./services/ExecutionRecoverySystem')
const { SessionPersistenceService } = require('./services/SessionPersistenceService')
const { RenderPipelineService } = require('./services/RenderPipelineService')
const { JSXBuilder } = require('./services/JSXBuilder')
const { SnapshotService } = require('./services/SnapshotService')
const { ObservabilityService } = require('./services/ObservabilityService')
const { GeminiSessionManager } = require('./services/runtime/GeminiSessionManager')
const { AcpSessionManager } = require('./services/runtime/AcpSessionManager')
const { ToolRouter } = require('./services/runtime/ToolRouter')
const { StreamMetricsTracker } = require('./services/ai/StreamMetricsTracker')
const { RuntimeEventBus } = require('./services/RuntimeEventBus')
const { WebSocketStateBridge } = require('./services/WebSocketStateBridge')
const { SubscriptionManager } = require('./services/SubscriptionManager')
const { HeartbeatManager } = require('./services/HeartbeatManager')
const { LiveDiagnosticsChannel } = require('./services/LiveDiagnosticsChannel')
const { ProviderStateEmitter } = require('./services/ProviderStateEmitter')
const { AuthStateEmitter } = require('./services/AuthStateEmitter')
const { RuntimeTelemetryEmitter } = require('./services/RuntimeTelemetryEmitter')
const { EventTraceManager } = require('./services/EventTraceManager')
const config = require('./config')
const { validateAndLog } = require('./providers')
const globalStreamMetrics = new StreamMetricsTracker()
const { Logger } = require('./utils/Logger')
const { tracingMiddleware } = require('./middleware/tracing')
const { errorHandler } = require('./middleware/errorHandler')
const { ExecutionTimeline } = require('./services/ExecutionTimeline')
const { ReferenceNormalizer } = require('./services/ReferenceNormalizer')
const { ReferencePlatformBridge } = require('./services/ReferencePlatformBridge')

const executionTimeline = new ExecutionTimeline()
executionTimeline.record('System_Startup', { message: 'Backend starting', metadata: { version: config.version } })

const app = express()
app.use(helmet({ contentSecurityPolicy: false }))
app.use(cors())
app.use(compression())
app.use(express.json({ limit: '50mb' }))
app.use(tracingMiddleware)

const syslog = new Logger('System')
syslog.info('Backend initialized', { metadata: { port: config.port, verbose: process.env.DEV_VERBOSE === 'true' } })

const previewsDir = path.resolve(__dirname, '../data/previews')
app.use('/previews', express.static(previewsDir, { maxAge: '1h', etag: true }))

const frontendBuildDir = path.resolve(__dirname, '../../frontend/build')
if (require('fs').existsSync(frontendBuildDir)) {
  app.use(express.static(frontendBuildDir))
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next()
    res.sendFile(path.join(frontendBuildDir, 'index.html'))
  })
  console.log(`[STATIC] Serving frontend build from ${frontendBuildDir}`)
}

const providerManager = new ProviderManager()
const orchestrator = new Orchestrator(providerManager)
const authManager = new AuthManager()
const authOrchestrator = new AuthOrchestrator(authManager)
const aiCreativeOrchestrator = new AICreativeOrchestrator(providerManager)
const referenceNormalizer = new ReferenceNormalizer()
const referencePlatform = new ReferencePlatformBridge(aiCreativeOrchestrator, referenceNormalizer)
const creativeMemorySystem = new CreativeMemorySystem()
const storyboardService = new StoryboardService()
const aePluginBridge = new AEPluginBridge()

const compositionStateTracker = new CompositionStateTracker(aePluginBridge)
const liveSyncService = new LiveSyncService(aePluginBridge)
const executionRecoverySystem = new ExecutionRecoverySystem(aePluginBridge)
const sessionPersistenceService = new SessionPersistenceService()
const jsxBuilder = new JSXBuilder()
const snapshotService = new SnapshotService()
const renderPipelineService = new RenderPipelineService(aePluginBridge, snapshotService, jsxBuilder)
const observabilityService = new ObservabilityService()
app.locals.observabilityService = observabilityService

const geminiSessionManager = new GeminiSessionManager()
const acpSessionManager = new AcpSessionManager()
const toolRouter = new ToolRouter(geminiSessionManager)

let runtimeEventBus = null
let webSocketBridge = null
let subscriptionManager = null
let heartbeatManager = null
let diagnosticsChannel = null
let providerStateEmitter = null
let authStateEmitter = null
let runtimeTelemetryEmitter = null
let eventTraceManager = null

const phase5Services = {
  compositionStateTracker,
  liveSyncService,
  executionRecoverySystem,
  renderPipelineService,
  observabilityService
}

const server = http.createServer(app)
const wss = new WebSocketServer({ server, path: '/ae-plugin' })
aePluginBridge.attach(wss)
orchestrator.setAEPluginBridge(aePluginBridge)

app.use('/api/auth', require('./routes/auth')(authManager))
app.use('/api/generate', require('./routes/generate')(orchestrator))
app.use('/api/providers', require('./routes/providers')(providerManager))
app.use('/api/preview', require('./routes/preview')(orchestrator))
app.use('/api/ai', require('./routes/aiCreative')(aiCreativeOrchestrator))
app.use('/api/ae', require('./routes/ae')(aePluginBridge, orchestrator, phase5Services))
app.use('/api/creative', require('./routes/creativeIntelligence')(aiCreativeOrchestrator, creativeMemorySystem, storyboardService))
app.use('/api/live', require('./routes/live')(liveSyncService, compositionStateTracker))
app.use('/api/render', require('./routes/render')(renderPipelineService))
app.use('/api/system', require('./routes/system')(observabilityService, aePluginBridge, aiCreativeOrchestrator, authOrchestrator, sessionPersistenceService, executionTimeline, runtimeEventBus))
app.use('/api/runtime', require('./routes/runtime')(geminiSessionManager, toolRouter))
app.use('/api/runtime/acp', require('./routes/runtimeAcp')(acpSessionManager))
app.use('/api/reference', require('./routes/reference')(referencePlatform))

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', version: config.version, uptime: process.uptime() })
})

app.get('/api/stream/metrics', (req, res) => {
  res.json({ success: true, metrics: globalStreamMetrics.getStreamMetrics() })
})

app.use(errorHandler)

async function start() {
  await providerManager.initialize()

  const sessionState = await geminiSessionManager.initialize()
  if (sessionState.cliDetected) {
    console.log(`[Runtime] Gemini CLI detected at: ${geminiSessionManager.getBridge().getBinaryPath()}`)
    if (sessionState.sessionDetected) {
      console.log('[Runtime] Session verified — runtime idle, will activate on first AI interaction')
    } else {
      console.log('[Runtime] Gemini CLI found but no session detected. Run: gemini login')
    }
  } else {
    console.log('[Runtime] Gemini CLI not found. Install: npm install -g @google/gemini')
  }

  const acpState = await acpSessionManager.initialize()
  if (acpState) {
    const mode = acpSessionManager.getState()
    if (mode.primaryMode) {
      console.log('[ACP Runtime] Primary mode active — using persistent ACP process')
    } else if (mode.fallbackMode) {
      console.log('[ACP Runtime] ACP unavailable — running on CLI fallback bridge')
    }
  } else {
    console.log('[ACP Runtime] Failed to initialize both ACP and fallback bridges')
  }

  toolRouter.initialize()
  geminiSessionManager.startMonitoring()
  providerManager.setRuntimeAdapter('google', acpSessionManager)

  authOrchestrator.setProviderManager(providerManager)
  await authManager.initialize()
  await authOrchestrator.initialize()
  await aiCreativeOrchestrator.initialize()

  orchestrator.on('pipeline:start', (data) => {
    console.log(`Pipeline started: ${data.pipelineId}`)
  })
  orchestrator.on('pipeline:complete', (data) => {
    console.log(`Pipeline complete: ${data.pipelineId}`)
  })

  aiCreativeOrchestrator.on('request:complete', (data) => {
    console.log(`[Stream] AI creative request complete: ${data.sessionId} (${data.components} components)`)
  })
  aiCreativeOrchestrator.on('orchestrator:initialized', (data) => {
    console.log(`[Stream] AI Creative Orchestrator initialized: ${data.componentCount} components`)
  })

  const streamingCoordinator = aiCreativeOrchestrator.getComponent('streamingCoordinator')
  if (streamingCoordinator) {
    streamingCoordinator.on('stream:start', (data) => {
      globalStreamMetrics.recordStreamStart(data.streamId, data.provider, data.model)
      console.log(`[Stream] Started: ${data.streamId} | provider=${data.provider} model=${data.model}`)
    })
    streamingCoordinator.on('stream:token', (data) => {
      globalStreamMetrics.recordToken(data.streamId, data.token)
    })
    streamingCoordinator.on('stream:complete', (data) => {
      globalStreamMetrics.recordStreamComplete(data.streamId, data)
      console.log(`[Stream] Complete: ${data.streamId} | tokens=${data.totalTokens} duration=${data.duration}ms degraded=${data.isDegraded} fallback=${data.isFallback}`)
    })
    streamingCoordinator.on('stream:aborted', (data) => {
      globalStreamMetrics.recordStreamInterrupted(data.streamId, data.reason || 'aborted')
      console.log(`[Stream] Aborted: ${data.streamId} | duration=${data.duration}ms reason=${data.reason || 'manual'}`)
    })
    streamingCoordinator.on('stream:error', (data) => {
      console.log(`[Stream] Error: ${data.streamId} | error=${data.error}`)
    })
    streamingCoordinator.on('stream:fallback', (data) => {
      globalStreamMetrics.recordFallback(data.streamId, data.from, data.to)
      console.log(`[Stream] Fallback: ${data.streamId} | from=${data.from} to=${data.to} reason=${data.reason}`)
    })
    streamingCoordinator.on('stream:degraded', (data) => {
      globalStreamMetrics.recordDegraded(data.streamId, data.reason)
      console.log(`[Stream] Degraded: ${data.streamId} | reason=${data.reason}`)
    })
    streamingCoordinator.on('stream:cleanup', (data) => {
      console.log(`[Stream] Cleanup: removed ${data.cleaned} streams | remaining=${data.remaining}`)
    })
  }

  liveSyncService.start()
  console.log('[Phase5] LiveSyncService started')

  runtimeEventBus = new RuntimeEventBus()
  heartbeatManager = new HeartbeatManager()
  subscriptionManager = new SubscriptionManager(runtimeEventBus)
  webSocketBridge = new WebSocketStateBridge(server, runtimeEventBus, {
    subscriptionManager,
    heartbeatManager
  })
  webSocketBridge.setSnapshotProvider(() => ({
    uptime: process.uptime(),
    version: config.version,
    timestamp: Date.now(),
    connectionCount: webSocketBridge.getClientCount()
  }))
  diagnosticsChannel = new LiveDiagnosticsChannel(runtimeEventBus, {
    webSocketBridge,
    heartbeatManager,
    subscriptionManager
  })
  heartbeatManager.start()
  diagnosticsChannel.start()
  console.log('[Pass09A] Realtime infrastructure initialized')

  providerStateEmitter = new ProviderStateEmitter(providerManager, runtimeEventBus)
  authStateEmitter = new AuthStateEmitter(authOrchestrator, runtimeEventBus)
  providerStateEmitter.start()
  authStateEmitter.start()
  console.log('[Pass09B] Live propagation emitters initialized')

  runtimeTelemetryEmitter = new RuntimeTelemetryEmitter(providerManager, authOrchestrator, runtimeEventBus)
  eventTraceManager = new EventTraceManager(runtimeEventBus)
  runtimeTelemetryEmitter.start()
  eventTraceManager.start()
  diagnosticsChannel.setTelemetrySources({ telemetryEmitter: runtimeTelemetryEmitter, eventTraceManager })

  app.locals.webSocketBridge = webSocketBridge
  app.locals.subscriptionManager = subscriptionManager
  app.locals.globalStreamMetrics = globalStreamMetrics
  app.locals.aePluginBridge = aePluginBridge
  app.locals.runtimeEventBus = runtimeEventBus
  app.locals.geminiSessionManager = geminiSessionManager
  app.locals.acpSessionManager = acpSessionManager

  executionTimeline.record('System_Startup', { message: 'All services initialized', metadata: { providers: providerManager.getProviderIds?.() || [] } })
  console.log('[Pass09D] Runtime telemetry and event trace initialized')

  const providerEnv = validateAndLog()
  if (providerEnv.errors.length > 0) {
    console.log('[Providers] Startup continuing with configuration errors — some features may be unavailable')
  }

  const runtimeState = geminiSessionManager.getState()
  const acpDiag = acpSessionManager.getDiagnostics()
  console.log(`[Runtime] Gemini CLI: ${runtimeState.cliDetected ? 'detected' : 'not found'} | Session: ${runtimeState.sessionDetected ? 'active' : 'none'} | Ready: ${runtimeState.inferenceReady}`)
  console.log(`[ACP Runtime] Active: ${acpDiag.primaryMode ? 'ACP' : (acpDiag.fallbackMode ? 'CLI fallback' : 'none')} | Health: ${acpDiag.healthState} | Restarts: ${acpDiag.restartCount}`)

  const persistenceDiag = authOrchestrator.getPersistenceDiagnostics()
  console.log(`[Persistence] Provider states: ${persistenceDiag.connectedCount}/${persistenceDiag.providerCount} connected`)

  server.listen(config.port, () => {
    executionTimeline.record('System_Startup', { message: `Server listening on port ${config.port}` })
    console.log(`Motionix Pro backend running on port ${config.port}`)
  })
}

start().catch(console.error)

async function shutdown(signal) {
  console.log(`\n[Shutdown] Received ${signal}, starting graceful shutdown...`)
  const startMs = Date.now()

  try { if (geminiSessionManager) await geminiSessionManager.destroy() } catch {}
  try { if (acpSessionManager) await acpSessionManager.destroy() } catch {}
  try { if (toolRouter) toolRouter.destroy() } catch {}
  try { if (liveSyncService) liveSyncService.stop() } catch {}
  try { if (runtimeTelemetryEmitter) runtimeTelemetryEmitter.stop() } catch {}
  try { if (eventTraceManager) eventTraceManager.stop() } catch {}
  try { if (providerStateEmitter) providerStateEmitter.stop() } catch {}
  try { if (authStateEmitter) authStateEmitter.stop() } catch {}
  try { if (heartbeatManager) heartbeatManager.stop() } catch {}
  try { if (diagnosticsChannel) diagnosticsChannel.stop() } catch {}
  try { if (webSocketBridge) webSocketBridge.close() } catch {}
  try { if (subscriptionManager) subscriptionManager.destroy() } catch {}
  try { if (runtimeEventBus) runtimeEventBus.destroy() } catch {}
  try { if (authOrchestrator) authOrchestrator.destroy() } catch {}
  try { if (authManager) authManager.destroy() } catch {}
  try { if (aiCreativeOrchestrator) aiCreativeOrchestrator.destroy() } catch {}
  try { if (providerManager) providerManager.destroy() } catch {}

  try {
    server.close(() => {
      const elapsed = Date.now() - startMs
      console.log(`[Shutdown] HTTP server closed in ${elapsed}ms`)
    })
  } catch {}

  const elapsed = Date.now() - startMs
  console.log(`[Shutdown] Graceful shutdown complete in ${elapsed}ms`)
}

process.on('SIGTERM', () => shutdown('SIGTERM').then(() => process.exit(0)))
process.on('SIGINT', () => shutdown('SIGINT').then(() => process.exit(0)))
process.on('uncaughtException', (err) => {
  console.error('[Shutdown] Uncaught exception:', err)
  shutdown('uncaughtException').then(() => process.exit(1))
})

module.exports = {
  app, server, orchestrator, providerManager, authManager, authOrchestrator,
  aiCreativeOrchestrator, aePluginBridge,
  compositionStateTracker, liveSyncService, executionRecoverySystem,
  sessionPersistenceService, renderPipelineService, observabilityService,
  globalStreamMetrics,
  executionTimeline,
  runtimeEventBus, webSocketBridge, subscriptionManager, heartbeatManager, diagnosticsChannel,
  providerStateEmitter, authStateEmitter, runtimeTelemetryEmitter, eventTraceManager,
  geminiSessionManager, acpSessionManager, toolRouter, shutdown
}
