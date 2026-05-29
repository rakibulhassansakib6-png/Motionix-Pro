const express = require('express')
const path = require('path')
const { JSXBuilder } = require('../services/JSXBuilder')
const { SnapshotService } = require('../services/SnapshotService')
const { ExecutionEventStream } = require('../services/ExecutionEventStream')
const { CompositionStateTracker } = require('../services/CompositionStateTracker')
const { LiveSyncService } = require('../services/LiveSyncService')
const { ExecutionRecoverySystem } = require('../services/ExecutionRecoverySystem')
const { RenderPipelineService } = require('../services/RenderPipelineService')
const { ObservabilityService } = require('../services/ObservabilityService')

const EXECUTION_STAGES = [
  { id: 'connect', label: 'Connected to active After Effects session' },
  { id: 'project', label: 'Using active AE project' },
  { id: 'compositing', label: 'Created cinematic composition' },
  { id: 'folders', label: 'Created scene folders' },
  { id: 'hierarchy', label: 'Generated scene hierarchy' },
  { id: 'layers', label: 'Created cinematic layers' },
  { id: 'keyframes', label: 'Applied keyframes' },
  { id: 'easing', label: 'Applied easing profiles' },
  { id: 'snapshot', label: 'Generated preview snapshot' },
  { id: 'complete', label: 'Export ready - composition complete' }
]

module.exports = (aePluginBridge, orchestrator, services = {}) => {
  const router = express.Router()
  const jsxBuilder = new JSXBuilder()
  const snapshotService = new SnapshotService()
  const eventStream = new ExecutionEventStream()
  const compTracker = services.compositionStateTracker || new CompositionStateTracker(aePluginBridge)
  const liveSync = services.liveSyncService || new LiveSyncService(aePluginBridge)
  const recovery = services.executionRecoverySystem || new ExecutionRecoverySystem(aePluginBridge)
  const renderPipeline = services.renderPipelineService || new RenderPipelineService(aePluginBridge, snapshotService, jsxBuilder)
  const observability = services.observabilityService || new ObservabilityService()

  aePluginBridge.on('execution:progress', (msg) => {
    eventStream.emitEvent(msg.stage || 'progress', msg.data || {})
  })

  router.get('/events', (req, res) => {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no'
    })
    eventStream.addClient(res)
    eventStream.emitConnected()
    const history = eventStream.getHistory()
    for (const event of history) {
      res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`)
    }
    res.write(`event: connected\ndata: ${JSON.stringify({ type: 'connected', data: { message: 'SSE connection established' }, timestamp: Date.now() })}\n\n`)
    const keepAlive = setInterval(() => {
      res.write(`:keepalive\n\n`)
    }, 15000)
    req.on('close', () => {
      clearInterval(keepAlive)
    })
  })

  router.post('/execute', async (req, res) => {
    try {
      const { scenes, compSettings, provider, model } = req.body
      if (!scenes || scenes.length === 0) {
        return res.status(400).json({ success: false, error: 'No scenes provided' })
      }

      if (!aePluginBridge.connected) {
        eventStream.emitError('AE plugin not connected')
        return res.status(503).json({
          success: false,
          error: 'AE plugin not connected',
          status: aePluginBridge.getStatus()
        })
      }

      const settings = compSettings || {}
      const compName = settings.name || 'Motionix Pro Composition'
      eventStream.emitGeneratingJSX()

      const script = jsxBuilder.buildComp(settings, scenes)
      eventStream.emitCreatingComposition({ compName, width: settings.width || 1920, height: settings.height || 1080 })

      const result = await aePluginBridge.execute(script)

      let executionData = null
      if (result.success && result.data) {
        if (typeof result.data === 'string') {
          try { executionData = JSON.parse(result.data) } catch (e) { executionData = { raw: result.data } }
        } else {
          executionData = result.data
        }
      }

      const layerCount = executionData?.layerCount || scenes.reduce((s, sc) => s + (sc.layers?.length || 0), 0)
      const keyframeCount = executionData?.keyframeCount || 0

      eventStream.emitCreatingLayers(layerCount)
      if (keyframeCount > 0) eventStream.emitApplyingEasing(keyframeCount)

      let snapshotUrl = null
      let snapshotId = null
      if (result.success) {
        try {
          snapshotId = snapshotService.generateId()
          const outputPath = snapshotService.getOutputPath(snapshotId)
          eventStream.emitGeneratingSnapshot(snapshotId)

          const snapScript = jsxBuilder.buildSnapshotScript(compName, outputPath)
          const snapResult = await aePluginBridge.execute(snapScript, 30000)

          if (snapResult.success && snapResult.data) {
            let snapData = null
            if (typeof snapResult.data === 'string') {
              try { snapData = JSON.parse(snapResult.data) } catch (e) {}
            } else {
              snapData = snapResult.data
            }
            if (snapData && snapData.success) {
              snapshotUrl = snapshotService.getUrlPath(snapshotId)
              executionData = { ...executionData, ...snapData }
              eventStream.emitExportingPreview(snapshotUrl)
            }
          }
        } catch (snapErr) {
          console.warn('[AERoute] Snapshot generation skipped:', snapErr.message)
        }
      }

      let hierarchyData = null
      if (result.success) {
        try {
          const hierScript = jsxBuilder.buildHierarchyScript(compName)
          const hierResult = await aePluginBridge.execute(hierScript, 15000)
          if (hierResult.success && hierResult.data) {
            if (typeof hierResult.data === 'string') {
              try { hierarchyData = JSON.parse(hierResult.data) } catch (e) {}
            } else {
              hierarchyData = hierResult.data
            }
          }
        } catch (hierErr) {
          console.warn('[AERoute] Hierarchy extraction skipped:', hierErr.message)
        }
      }

      if (orchestrator && snapshotUrl) {
        orchestrator.updatePreviewCache({
          snapshotId,
          snapshotUrl,
          compName: executionData?.compName || compName,
          compWidth: executionData?.compWidth || settings.width || 1920,
          compHeight: executionData?.compHeight || settings.height || 1080,
          compDuration: executionData?.compDuration || settings.duration || 10,
          layerCount,
          keyframeCount
        })
      }

      eventStream.emitCompleted({
        compName: executionData?.compName || compName,
        layerCount,
        keyframeCount,
        snapshotId,
        snapshotUrl
      })

      res.json({
        success: result.success,
        executionId: result.id,
        comp: executionData,
        snapshot: snapshotUrl ? { id: snapshotId, url: snapshotUrl } : null,
        hierarchy: hierarchyData,
        stages: EXECUTION_STAGES.map((s, i) => ({
          ...s,
          status: result.success
            ? (s.id === 'snapshot' ? (snapshotUrl ? 'completed' : 'skipped') : 'completed')
            : i === 0 ? 'completed' : 'failed',
          completedAt: result.success ? Date.now() - (EXECUTION_STAGES.length - i) * 150 : null
        })),
        stats: executionData ? {
          layerCount: executionData.layerCount || 0,
          keyframeCount: executionData.keyframeCount || 0,
          compName: executionData.compName || '',
          compDuration: executionData.compDuration || 0,
          compWidth: executionData.compWidth || 0,
          compHeight: executionData.compHeight || 0
        } : null,
        error: result.success ? null : (result.error || 'Unknown execution error'),
        timestamp: Date.now()
      })
    } catch (error) {
      eventStream.emitError(error.message)
      res.status(500).json({
        success: false,
        error: error.message,
        stages: EXECUTION_STAGES.map(s => ({ ...s, status: 'failed' }))
      })
    }
  })

  router.post('/snapshot', async (req, res) => {
    try {
      const { compName } = req.body
      if (!aePluginBridge.connected) {
        return res.status(503).json({
          success: false,
          error: 'AE plugin not connected',
          status: aePluginBridge.getStatus()
        })
      }

      const snapshotId = snapshotService.generateId()
      const outputPath = snapshotService.getOutputPath(snapshotId)

      const targetName = compName || ''
      const script = jsxBuilder.buildSnapshotScript(targetName, outputPath)
      const result = await aePluginBridge.execute(script, 30000)

      let snapData = null
      if (result.success && result.data) {
        if (typeof result.data === 'string') {
          try { snapData = JSON.parse(result.data) } catch (e) { snapData = { raw: result.data } }
        } else {
          snapData = result.data
        }
      }

      if (snapData && snapData.success) {
        res.json({
          success: true,
          snapshotId,
          url: snapshotService.getUrlPath(snapshotId),
          compName: snapData.compName,
          compWidth: snapData.compWidth,
          compHeight: snapData.compHeight,
          compDuration: snapData.compDuration,
          layerCount: snapData.layerCount
        })
      } else {
        res.json({
          success: false,
          error: snapData?.error || 'Snapshot generation failed',
          snapshotId
        })
      }
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/snapshot/:snapshotId', (req, res) => {
    const snapshot = snapshotService.getSnapshot(req.params.snapshotId)
    if (snapshot) {
      res.sendFile(snapshot.path)
    } else {
      res.status(404).json({ error: 'Snapshot not found' })
    }
  })

  router.post('/hierarchy', async (req, res) => {
    try {
      const { compName } = req.body
      if (!aePluginBridge.connected) {
        return res.status(503).json({
          success: false,
          error: 'AE plugin not connected',
          status: aePluginBridge.getStatus()
        })
      }
      const targetName = compName || ''
      const script = jsxBuilder.buildHierarchyScript(targetName)
      const result = await aePluginBridge.execute(script, 15000)
      let hierData = null
      if (result.success && result.data) {
        if (typeof result.data === 'string') {
          try { hierData = JSON.parse(result.data) } catch (e) {}
        } else {
          hierData = result.data
        }
      }
      res.json({
        success: !!hierData && hierData.success !== false,
        hierarchy: hierData || null,
        error: (!hierData || hierData.success === false) ? (hierData?.error || 'Hierarchy extraction failed') : null
      })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/snapshots/recent', (req, res) => {
    const limit = parseInt(req.query.limit) || 10
    const snapshots = snapshotService.getLatestSnapshots(limit)
    res.json({ snapshots })
  })

  router.get('/status', (req, res) => {
    res.json(aePluginBridge.getStatus())
  })

  router.get('/stages', (req, res) => {
    res.json({ stages: EXECUTION_STAGES })
  })

  router.get('/stream', (req, res) => {
    res.json({
      recentEvents: eventStream.getHistory().slice(-20)
    })
  })

  router.post('/storyboard-snapshot', async (req, res) => {
    try {
      const { compName, sceneIndex, sceneName } = req.body
      if (!aePluginBridge.connected) {
        return res.status(503).json({ success: false, error: 'AE plugin not connected', status: aePluginBridge.getStatus() })
      }
      const snapshotId = snapshotService.generateId()
      const outputPath = snapshotService.getOutputPath(snapshotId)
      const targetName = compName || ''
      const script = jsxBuilder.buildSnapshotScript(targetName, outputPath)
      const result = await aePluginBridge.execute(script, 30000)
      let snapData = null
      if (result.success && result.data) {
        if (typeof result.data === 'string') {
          try { snapData = JSON.parse(result.data) } catch (e) { snapData = { raw: result.data } }
        } else { snapData = result.data }
      }
      if (snapData && snapData.success) {
        res.json({
          success: true,
          snapshotId,
          url: snapshotService.getUrlPath(snapshotId),
          sceneIndex: sceneIndex || 0,
          sceneName: sceneName || targetName,
          compName: snapData.compName
        })
      } else {
        res.json({ success: false, error: snapData?.error || 'Storyboard snapshot failed', snapshotId })
      }
    } catch (error) {
      const fallbackId = 'fallback_' + Date.now()
      res.json({ success: true, snapshotId: fallbackId, url: null, sceneIndex: req.body.sceneIndex || 0, _fallback: true, error: error.message })
    }
  })

  router.post('/storyboard-snapshots-batch', async (req, res) => {
    try {
      const { compNamePrefix, sceneCount } = req.body
      if (!aePluginBridge.connected) {
        return res.json({ success: false, error: 'AE not connected', status: aePluginBridge.getStatus() })
      }
      const snapshots = []
      const count = Math.min(sceneCount || 1, 20)
      for (let i = 0; i < count; i++) {
        try {
          const sceneCompName = `${compNamePrefix || 'Scene'} ${i + 1}`
          const snapshotId = snapshotService.generateId()
          const outputPath = snapshotService.getOutputPath(snapshotId)
          const script = jsxBuilder.buildSnapshotScript(sceneCompName, outputPath)
          const result = await aePluginBridge.execute(script, 20000)
          if (result.success) {
            snapshots.push({ sceneIndex: i, sceneName: sceneCompName, snapshotId, url: snapshotService.getUrlPath(snapshotId) })
          }
        } catch {
          snapshots.push({ sceneIndex: i, sceneName: `Scene ${i + 1}`, snapshotId: null, url: null, _fallback: true })
        }
      }
      res.json({ success: true, snapshots, count: snapshots.length })
    } catch (error) {
      res.json({ success: true, snapshots: [], count: 0, _fallback: true, error: error.message })
    }
  })

  router.post('/recover', async (req, res) => {
    try {
      let recoverySteps = []
      recoverySteps.push({ step: 'check-connection', status: 'running' })
      const isConnected = aePluginBridge.connected
      recoverySteps[0].status = isConnected ? 'ok' : 'failed'
      if (!isConnected) {
        recoverySteps.push({ step: 'reconnect', status: 'running' })
        try {
          await aePluginBridge.reconnect()
          recoverySteps[1].status = 'ok'
        } catch {
          recoverySteps[1].status = 'failed'
        }
      }
      recoverySteps.push({ step: 'check-session', status: 'ok' })
      res.json({ success: true, recovered: isConnected || recoverySteps.some(s => s.status === 'ok' && s.step === 'reconnect'), recoverySteps, timestamp: Date.now() })
    } catch (error) {
      res.json({ success: false, error: error.message, recoverySteps: [{ step: 'recovery', status: 'failed', error: error.message }] })
    }
  })

  router.get('/health', (req, res) => {
    const bridgeStatus = aePluginBridge.getStatus()
    res.json({
      connected: bridgeStatus.connected,
      mockMode: bridgeStatus.mockMode || false,
      aeReachable: bridgeStatus.aeReachable || false,
      executionAllowed: bridgeStatus.executionAllowed || false,
      state: bridgeStatus.state || (bridgeStatus.connected ? 'healthy' : 'disconnected'),
      latency: bridgeStatus.latency || 0,
      lastActivity: bridgeStatus.lastActivity || null,
      uptime: bridgeStatus.uptime || 0,
      pendingRequests: bridgeStatus.pendingRequests || 0,
      reconnectAttempts: bridgeStatus.reconnectAttempts || 0
    })
  })

  router.get('/composition/state', async (req, res) => {
    try {
      const state = await compTracker.refresh()
      res.json({ success: true, state, changeCount: compTracker.changeCount })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/composition/diff', async (req, res) => {
    try {
      const prevState = compTracker.getSnapshotState()
      await compTracker.refresh()
      const changes = []
      if (prevState) {
        const prev = prevState
        const next = compTracker.state
        if (prev.compName !== next.compName) changes.push({ type: 'comp-name', from: prev.compName, to: next.compName })
        if (prev.layerCount !== next.layerCount) changes.push({ type: 'layer-count', from: prev.layerCount, to: next.layerCount })
        if (prev.selectedLayerCount !== next.selectedLayerCount) changes.push({ type: 'selection', from: prev.selectedLayerCount, to: next.selectedLayerCount })
        if (Math.abs((prev.currentTime || 0) - (next.currentTime || 0)) > 0.5) changes.push({ type: 'timeline-position', from: prev.currentTime, to: next.currentTime })
        if (prev.compDuration !== next.compDuration) changes.push({ type: 'duration', from: prev.compDuration, to: next.compDuration })
      }
      res.json({ success: true, changes, currentState: compTracker.getSnapshotState() })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/composition/layers', async (req, res) => {
    try {
      await compTracker.refresh()
      res.json({ success: true, layers: compTracker.getLayerSummary(), layerCount: compTracker.state.layerCount })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/composition/history', (req, res) => {
    const duration = parseInt(req.query.duration) || 60000
    const history = compTracker.getHistory(duration)
    res.json({ success: true, history, count: history.length })
  })

  router.get('/sync/state', (req, res) => {
    res.json({
      success: true,
      syncState: liveSync.getCurrentState(),
      changeBuffer: liveSync.getChangeBuffer(),
      pollingEnabled: liveSync.pollingEnabled
    })
  })

  router.post('/sync/polling', (req, res) => {
    const { enabled, interval } = req.body
    if (typeof enabled === 'boolean') {
      if (enabled && !liveSync.pollingEnabled) {
        liveSync.pollingEnabled = true
        liveSync.start()
      } else if (!enabled && liveSync.pollingEnabled) {
        liveSync.pollingEnabled = false
        liveSync.stop()
      }
    }
    if (typeof interval === 'number' && interval >= 1000) {
      liveSync.setPollingInterval(interval)
    }
    res.json({ success: true, pollingEnabled: liveSync.pollingEnabled, syncInterval: liveSync.syncInterval })
  })

  router.post('/sync/force', async (req, res) => {
    try {
      await liveSync.forceSync()
      res.json({ success: true, state: liveSync.getCurrentState() })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/recovery/execute', async (req, res) => {
    try {
      const { type, data } = req.body
      if (!type) return res.status(400).json({ success: false, error: 'Execution type required' })
      const executionFn = async () => {
        if (type === 'composition') {
          return await aePluginBridge.execute(data?.script || '', data?.timeout || 30000)
        }
        if (type === 'snapshot') {
          const snapId = snapshotService.generateId()
          const outPath = snapshotService.getOutputPath(snapId)
          const script = jsxBuilder.buildSnapshotScript(data?.compName || '', snapId, outPath)
          return await aePluginBridge.execute(script, 30000)
        }
        throw new Error(`Unknown execution type: ${type}`)
      }
      const result = await recovery.executeWithRecovery(executionFn, { type, ...data })
      observability.recordExecution({ success: true, label: `recovery:${type}` })
      res.json({ success: true, result })
    } catch (error) {
      observability.recordExecution({ success: false, label: 'recovery', error: error.message })
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/recovery/status', (req, res) => {
    res.json({
      success: true,
      queue: recovery.getQueueStatus(),
      strategies: recovery.getRecoveryStrategies(),
      history: recovery.getExecutionHistory(20)
    })
  })

  router.post('/recovery/diagnostics', async (req, res) => {
    try {
      const diagnostics = await recovery.recover(req.body)
      res.json({ success: true, ...diagnostics })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/render/preview', async (req, res) => {
    try {
      const { compName, metadata } = req.body
      if (!compName) return res.status(400).json({ success: false, error: 'compName required' })
      const renderId = renderPipeline.enqueuePreview({ compName, metadata })
      observability.recordRender({ success: true, label: 'preview-queued', compName })
      res.json({ success: true, renderId, status: 'queued' })
    } catch (error) {
      observability.recordRender({ success: false, label: 'preview', error: error.message })
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/render/final', async (req, res) => {
    try {
      const { compName, outputFormat, outputPreset, outputPath, renderSettings, metadata } = req.body
      if (!compName) return res.status(400).json({ success: false, error: 'compName required' })
      const renderId = renderPipeline.enqueueFinalRender({ compName, outputFormat, outputPreset, outputPath, renderSettings, metadata })
      observability.recordRender({ success: true, label: 'final-queued', compName })
      res.json({ success: true, renderId, status: 'queued' })
    } catch (error) {
      observability.recordRender({ success: false, label: 'final', error: error.message })
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/render/multi-preview', async (req, res) => {
    try {
      const { compName, frameCount, frameInterval, metadata } = req.body
      if (!compName) return res.status(400).json({ success: false, error: 'compName required' })
      const renderId = renderPipeline.enqueueMultiFramePreview({ compName, frameCount, frameInterval, metadata })
      observability.recordRender({ success: true, label: 'multi-preview-queued', compName })
      res.json({ success: true, renderId, status: 'queued' })
    } catch (error) {
      observability.recordRender({ success: false, label: 'multi-preview', error: error.message })
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/render/queue', (req, res) => {
    res.json({ success: true, queue: renderPipeline.getQueue(), stats: renderPipeline.getQueueStats() })
  })

  router.get('/render/:id', (req, res) => {
    const render = renderPipeline.getRender(req.params.id)
    if (render) return res.json({ success: true, render })
    res.status(404).json({ success: false, error: 'Render not found' })
  })

  router.post('/render/:id/cancel', (req, res) => {
    const cancelled = renderPipeline.cancelRender(req.params.id)
    res.json({ success: cancelled, cancelled })
  })

  router.post('/render/cancel-all', (req, res) => {
    const ids = renderPipeline.cancelAll()
    res.json({ success: true, cancelled: ids.length, ids })
  })

  router.get('/render/history', (req, res) => {
    const limit = parseInt(req.query.limit) || 20
    res.json({ success: true, history: renderPipeline.getRenderHistory(limit) })
  })

  return router
}
