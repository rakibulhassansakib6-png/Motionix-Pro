import { useCallback, useRef, useEffect } from 'react'
import { usePlugin } from '../contexts/PluginContext'
import { useWorkflowStore } from '../stores/useWorkflowStore'
import { Logger } from '../utils/Logger'

const BACKEND_URL = 'http://localhost:3001'
let traceCounter = 0

function nextTraceId() {
  return `fe_${Date.now()}_${(++traceCounter).toString(36)}`
}

export function usePluginBridge() {
  const { state, dispatch } = usePlugin()
  const controllerRef = useRef(null)
  const eventSourceRef = useRef(null)

  const apiCall = useCallback(async (endpoint, method = 'GET', body = null) => {
    const traceId = nextTraceId()
    const controller = new AbortController()
    controllerRef.current = controller
    const options = {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Trace-Id': traceId
      },
      signal: controller.signal
    }
    if (body) options.body = JSON.stringify(body)
    const log = new Logger('Frontend', { traceId })
    log.debug(`${method} ${endpoint}`)
    const start = Date.now()
    try {
      const res = await fetch(`${BACKEND_URL}${endpoint}`, options)
      const duration = Date.now() - start
      if (!res.ok) {
        log.warn(`${method} ${endpoint} ${res.status}`, { duration })
        throw new Error(`API Error: ${res.status}`)
      }
      log.info(`${method} ${endpoint} ${res.status}`, { duration })
      return res.json()
    } catch (err) {
      if (err.name !== 'AbortError') {
        log.error(`${method} ${endpoint} — ${err.message}`, { error: err.stack })
      }
      throw err
    }
  }, [])

  const connectEventStream = useCallback((onEvent) => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close()
    }
    const es = new EventSource(`${BACKEND_URL}/api/ae/events`)
    eventSourceRef.current = es

    es.addEventListener('connected', (e) => {
      try { onEvent?.('connected', JSON.parse(e.data)) } catch {}
    })
    es.addEventListener('generating_jsx', (e) => {
      try { onEvent?.('generating_jsx', JSON.parse(e.data)) } catch {}
    })
    es.addEventListener('creating_composition', (e) => {
      try { onEvent?.('creating_composition', JSON.parse(e.data)) } catch {}
    })
    es.addEventListener('creating_layers', (e) => {
      try { onEvent?.('creating_layers', JSON.parse(e.data)) } catch {}
    })
    es.addEventListener('applying_easing', (e) => {
      try { onEvent?.('applying_easing', JSON.parse(e.data)) } catch {}
    })
    es.addEventListener('generating_snapshot', (e) => {
      try { onEvent?.('generating_snapshot', JSON.parse(e.data)) } catch {}
    })
    es.addEventListener('exporting_preview', (e) => {
      try { onEvent?.('exporting_preview', JSON.parse(e.data)) } catch {}
    })
    es.addEventListener('completed', (e) => {
      try { onEvent?.('completed', JSON.parse(e.data)) } catch {}
    })
    es.addEventListener('error', (e) => {
      try { onEvent?.('error', JSON.parse(e.data)) } catch {}
    })

    es.onerror = () => {
      onEvent?.('sse_error', { type: 'sse_error', data: { message: 'SSE connection error' } })
    }

    return () => {
      es.close()
      eventSourceRef.current = null
    }
  }, [])

  const disconnectEventStream = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close()
      eventSourceRef.current = null
    }
  }, [])

  const generate = useCallback(async () => {
    dispatch({ type: 'START_GENERATION' })
    try {
      dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'reference_collection', status: 'running' } })

      const payload = {
        prompt: state.prompt,
        references: state.references,
        images: state.images.map(i => i.url),
        styles: state.cinematicSettings,
        permissions: state.permissions
      }
      const result = await apiCall('/api/generate/motion', 'POST', payload)

      dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'reference_collection', status: 'completed' } })
      dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'design_research', status: 'completed' } })
      dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'motion_planning', status: 'completed' } })

      if (result.design) {
        dispatch({ type: 'SET_DESIGN_PREVIEW', payload: result.design })
        dispatch({ type: 'CACHE_PREVIEW', payload: { key: 'design_original', preview: { type: 'design', data: result.design } } })
      }
      if (result.motion) {
        dispatch({ type: 'SET_MOTION_PREVIEW', payload: result.motion })
        dispatch({ type: 'CACHE_PREVIEW', payload: { key: 'motion_original', preview: { type: 'motion', data: result.motion } } })
      }

      dispatch({ type: 'GENERATION_COMPLETE', payload: { ...result, design: null, motion: null } })
      dispatch({ type: 'STORE_STAGE' })
      dispatch({ type: 'SET_STAGE', payload: 2 })
      return result
    } catch (err) {
      dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'reference_collection', status: 'error' } })
      dispatch({ type: 'GENERATION_ERROR', payload: err.message })
      throw err
    }
  }, [state.prompt, state.references, state.images, state.cinematicSettings, state.permissions, dispatch, apiCall])

  const approveDesign = useCallback(async () => {
    dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'design_research', status: 'completed' } })
  }, [dispatch])

  const approveMotion = useCallback(async () => {
    dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'motion_planning', status: 'completed' } })
  }, [dispatch])

  const regenerateDesign = useCallback(async () => {
    dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'design_research', status: 'running' } })
    dispatch({ type: 'START_GENERATION' })
    try {
      const result = await apiCall('/api/preview/design', 'POST', {
        prompt: state.prompt,
        regenerate: true
      })
      if (result.design) {
        dispatch({ type: 'SET_DESIGN_PREVIEW', payload: result.design })
        const cacheKey = `design_${Date.now()}`
        dispatch({ type: 'CACHE_PREVIEW', payload: { key: cacheKey, preview: { type: 'design', data: result.design } } })
      }
      dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'design_research', status: 'completed' } })
      dispatch({ type: 'GENERATION_COMPLETE', payload: {} })
    } catch (err) {
      dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'design_research', status: 'error' } })
      dispatch({ type: 'GENERATION_ERROR', payload: err.message })
    }
  }, [state.prompt, dispatch, apiCall])

  const skipStage = useCallback(async () => {
    const nextStage = Math.min(5, state.stage + 1)
    if (state.stage === 2) {
      dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'design_research', status: 'skipped' } })
      dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'motion_planning', status: 'running' } })
    } else if (state.stage === 3) {
      dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'motion_planning', status: 'skipped' } })
      dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'preview_generation', status: 'running' } })
    }
    dispatch({ type: 'SET_STAGE', payload: nextStage })
  }, [state.stage, dispatch])

  const goBackStage = useCallback(() => {
    dispatch({ type: 'GO_BACK_STAGE' })
  }, [dispatch])

  const buildTimeline = useCallback(async () => {
    dispatch({ type: 'START_GENERATION' })
    try {
      const result = await apiCall('/api/generate/timeline', 'POST', {
        prompt: state.prompt,
        design: state.designPreview,
        motion: state.motionPreview
      })
      dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'timeline_build', status: 'completed' } })
      dispatch({ type: 'GENERATION_COMPLETE', payload: result })
      return result
    } catch (err) {
      dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'timeline_build', status: 'error' } })
      dispatch({ type: 'GENERATION_ERROR', payload: err.message })
      throw err
    }
  }, [state.prompt, state.designPreview, state.motionPreview, dispatch, apiCall])

  const syncPreviews = useCallback(async () => {
    try {
      const result = await apiCall('/api/preview/sync', 'POST', {
        design: state.designPreview,
        motion: state.motionPreview
      })
      return result
    } catch {
      return null
    }
  }, [state.designPreview, state.motionPreview, apiCall])

  const cancel = useCallback(() => {
    controllerRef.current?.abort()
    dispatch({ type: 'RESET' })
  }, [dispatch])

  const executeInAE = useCallback(async (scenes, compSettings, onEvent) => {
    if (state.mockMode || !state.executionAllowed) {
      const errorMsg = state.mockMode
        ? 'After Effects not connected — running in preview mode. Open the Motionix Pro panel in After Effects to enable real execution.'
        : 'After Effects plugin not connected. Ensure AE is running with the Motionix Pro panel open.'
      dispatch({ type: 'SET_EXECUTION_STATUS', payload: { status: 'error', error: errorMsg } })
      const store = useWorkflowStore.getState()
      store.setExecutionStatus('error')
      store.addExecutionLog({ message: errorMsg, type: 'error' })
      return { success: false, error: errorMsg }
    }

    dispatch({ type: 'SET_EXECUTION_STATUS', payload: { status: 'running', progress: 0, log: [] } })
    const store = useWorkflowStore.getState()
    store.clearExecutionLog()
    store.setExecutionStatus('running')

    if (onEvent) {
      connectEventStream((eventType, eventData) => {
        onEvent(eventType, eventData)
        const msg = eventData?.data?.message || ''
        store.addExecutionLog({ message: msg, type: eventType, timestamp: Date.now() })
        if (eventType === 'completed') {
          store.setExecutionStatus('completed')
          store.setExecutionProgress(100)
        } else if (eventType === 'error') {
          store.setExecutionStatus('error')
        } else if (eventType === 'generating_snapshot') {
          store.setExecutionProgress(80)
        } else if (eventType === 'creating_layers') {
          store.setExecutionProgress(40)
        } else if (eventType === 'creating_composition') {
          store.setExecutionProgress(25)
        } else if (eventType === 'generating_jsx') {
          store.setExecutionProgress(10)
        }
      })
    }

    try {
      const result = await apiCall('/api/ae/execute', 'POST', { scenes, compSettings })
      if (result.success) {
        dispatch({ type: 'SET_EXECUTION_RESULT', payload: result })
        dispatch({ type: 'SET_EXECUTION_STATUS', payload: { status: 'completed', progress: 100 } })
        if (result.snapshot) {
          store.setAeSnapshot(result.snapshot)
        }
        if (result.comp) {
          store.setAeCompMetadata(result.comp)
        }
        if (result.hierarchy) {
          store.setAeHierarchy(result.hierarchy)
        }
      } else {
        dispatch({ type: 'SET_EXECUTION_STATUS', payload: { status: 'error', error: result.error } })
        store.setExecutionStatus('error')
        store.addExecutionLog({ message: result.error || 'Execution failed', type: 'error' })
      }
      return result
    } catch (err) {
      dispatch({ type: 'SET_EXECUTION_STATUS', payload: { status: 'error', error: err.message } })
      store.setExecutionStatus('error')
      store.addExecutionLog({ message: err.message, type: 'error' })
      throw err
    } finally {
      if (onEvent) {
        disconnectEventStream()
      }
    }
  }, [apiCall, dispatch, connectEventStream, disconnectEventStream])

  const fetchAeSnapshot = useCallback(async (compName) => {
    try {
      const result = await apiCall('/api/ae/snapshot', 'POST', { compName })
      if (result.success) {
        const store = useWorkflowStore.getState()
        store.setAeSnapshot({ id: result.snapshotId, url: result.url })
        store.setAeCompMetadata(result)
        return result
      }
      return null
    } catch (err) {
      console.warn('Snapshot fetch failed:', err.message)
      return null
    }
  }, [apiCall])

  const fetchAeHierarchy = useCallback(async (compName) => {
    try {
      const result = await apiCall('/api/ae/hierarchy', 'POST', { compName })
      if (result.success && result.hierarchy) {
        const store = useWorkflowStore.getState()
        store.setAeHierarchy(result.hierarchy)
        return result.hierarchy
      }
      return null
    } catch (err) {
      console.warn('Hierarchy fetch failed:', err.message)
      return null
    }
  }, [apiCall])

  const fetchPreviewStatus = useCallback(async () => {
    try {
      return await apiCall('/api/preview/status', 'GET')
    } catch {
      return null
    }
  }, [apiCall])

  const checkAEConnection = useCallback(async () => {
    try {
      const result = await apiCall('/api/ae/status', 'GET')
      if (result && typeof result === 'object') {
        dispatch({
          type: 'SET_AE_CONNECTION',
          payload: {
            connected: !!result.connected,
            mockMode: !!result.mockMode,
            aeReachable: !!result.aeReachable,
            executionAllowed: !!result.executionAllowed
          }
        })
        return result.connected && !result.mockMode
      }
      return false
    } catch {
      dispatch({
        type: 'SET_AE_CONNECTION',
        payload: { connected: false, mockMode: false, aeReachable: false, executionAllowed: false }
      })
      return false
    }
  }, [apiCall, dispatch])

  const analyzeReferences = useCallback(async (references) => {
    try {
      const result = await apiCall('/api/ai/references/cinematic-analyze', 'POST', { references })
      return result
    } catch { return null }
  }, [apiCall])

  const analyzePreview = useCallback(async (previewData, context) => {
    try {
      const result = await apiCall('/api/ai/preview/analyze', 'POST', { previewData, context })
      return result
    } catch { return null }
  }, [apiCall])

  const getCinematicUnderstanding = useCallback(async (scenes, context) => {
    try {
      const result = await apiCall('/api/ai/cinematic/understand', 'POST', { scenes, context })
      return result
    } catch { return null }
  }, [apiCall])

  const getTaskRoute = useCallback(async (taskType, options) => {
    try {
      const result = await apiCall('/api/ai/routing/task', 'POST', { taskType, options })
      return result
    } catch { return null }
  }, [apiCall])

  const getCreativeMemory = useCallback(async () => {
    try {
      const result = await apiCall('/api/creative/memory/profile', 'GET')
      return result
    } catch { return null }
  }, [apiCall])

  const updatePreference = useCallback(async (key, value) => {
    try {
      return await apiCall('/api/creative/memory/preferences', 'POST', { key, value })
    } catch { return null }
  }, [apiCall])

  const createStoryboard = useCallback(async (sessionId, metadata) => {
    try {
      return await apiCall('/api/creative/storyboard/create', 'POST', { sessionId, metadata })
    } catch { return null }
  }, [apiCall])

  const addScenesToStoryboard = useCallback(async (storyboardId, scenes) => {
    try {
      return await apiCall('/api/creative/storyboard/add-scenes', 'POST', { storyboardId, scenes })
    } catch { return null }
  }, [apiCall])

  const getStoryboard = useCallback(async (storyboardId) => {
    try {
      return await apiCall(`/api/creative/storyboard/${storyboardId}`, 'GET')
    } catch { return null }
  }, [apiCall])

  const getNarrativeFlow = useCallback(async (storyboardId) => {
    try {
      return await apiCall(`/api/creative/storyboard/${storyboardId}/narrative`, 'GET')
    } catch { return null }
  }, [apiCall])

  const getCompositionState = useCallback(async () => {
    try {
      const result = await apiCall('/api/ae/composition/state', 'GET')
      if (result.success) {
        const store = useWorkflowStore.getState()
        store.setCompositionState(result.state)
        return result.state
      }
      return null
    } catch { return null }
  }, [apiCall])

  const getCompositionDiff = useCallback(async () => {
    try {
      return await apiCall('/api/ae/composition/diff', 'GET')
    } catch { return null }
  }, [apiCall])

  const getCompositionLayers = useCallback(async () => {
    try {
      return await apiCall('/api/ae/composition/layers', 'GET')
    } catch { return null }
  }, [apiCall])

  const getCompositionHistory = useCallback(async (duration) => {
    try {
      return await apiCall(`/api/ae/composition/history?duration=${duration || 60000}`, 'GET')
    } catch { return null }
  }, [apiCall])

  const getSyncState = useCallback(async () => {
    try {
      const result = await apiCall('/api/ae/sync/state', 'GET')
      if (result.success) {
        const store = useWorkflowStore.getState()
        store.setSyncState({
          connected: !!result.syncState,
          polling: result.pollingEnabled,
          lastSync: Date.now(),
          interval: result.syncState?.syncInterval || 3000
        })
        return result
      }
      return null
    } catch { return null }
  }, [apiCall])

  const setSyncPolling = useCallback(async (enabled, interval) => {
    try {
      return await apiCall('/api/ae/sync/polling', 'POST', { enabled, interval })
    } catch { return null }
  }, [apiCall])

  const forceSync = useCallback(async () => {
    try {
      const result = await apiCall('/api/ae/sync/force', 'POST')
      if (result.success) {
        const store = useWorkflowStore.getState()
        store.setCompositionState(result.state)
        return result.state
      }
      return null
    } catch { return null }
  }, [apiCall])

  const executeWithRecovery = useCallback(async (type, data) => {
    try {
      return await apiCall('/api/ae/recovery/execute', 'POST', { type, data })
    } catch { return null }
  }, [apiCall])

  const getRecoveryStatus = useCallback(async () => {
    try {
      return await apiCall('/api/ae/recovery/status', 'GET')
    } catch { return null }
  }, [apiCall])

  const runRecoveryDiagnostics = useCallback(async (requestInfo) => {
    try {
      return await apiCall('/api/ae/recovery/diagnostics', 'POST', requestInfo || {})
    } catch { return null }
  }, [apiCall])

  const enqueuePreviewRender = useCallback(async (compName, metadata) => {
    try {
      return await apiCall('/api/ae/render/preview', 'POST', { compName, metadata })
    } catch { return null }
  }, [apiCall])

  const enqueueFinalRender = useCallback(async (options) => {
    try {
      return await apiCall('/api/ae/render/final', 'POST', options)
    } catch { return null }
  }, [apiCall])

  const enqueueMultiFramePreview = useCallback(async (options) => {
    try {
      return await apiCall('/api/ae/render/multi-preview', 'POST', options)
    } catch { return null }
  }, [apiCall])

  const getRenderQueue = useCallback(async () => {
    try {
      const result = await apiCall('/api/ae/render/queue', 'GET')
      if (result.success) {
        const store = useWorkflowStore.getState()
        store.setRenderQueue(result.queue)
        store.setRenderQueueStats(result.stats)
      }
      return result
    } catch { return null }
  }, [apiCall])

  const getRenderItem = useCallback(async (id) => {
    try {
      return await apiCall(`/api/ae/render/${id}`, 'GET')
    } catch { return null }
  }, [apiCall])

  const cancelRender = useCallback(async (id) => {
    try {
      return await apiCall(`/api/ae/render/${id}/cancel`, 'POST')
    } catch { return null }
  }, [apiCall])

  const cancelAllRenders = useCallback(async () => {
    try {
      return await apiCall('/api/ae/render/cancel-all', 'POST')
    } catch { return null }
  }, [apiCall])

  const getRenderHistory = useCallback(async (limit) => {
    try {
      return await apiCall(`/api/ae/render/history?limit=${limit || 20}`, 'GET')
    } catch { return null }
  }, [apiCall])

  const getLiveState = useCallback(async () => {
    try {
      return await apiCall('/api/live/state', 'GET')
    } catch { return null }
  }, [apiCall])

  const getLiveCompositionState = useCallback(async () => {
    try {
      return await apiCall('/api/live/composition/state', 'GET')
    } catch { return null }
  }, [apiCall])

  const getLiveCompositionChanges = useCallback(async (limit) => {
    try {
      return await apiCall(`/api/live/composition/changes?limit=${limit || 10}`, 'GET')
    } catch { return null }
  }, [apiCall])

  const setLivePolling = useCallback(async (enabled, interval) => {
    try {
      return await apiCall('/api/live/polling', 'POST', { enabled, interval })
    } catch { return null }
  }, [apiCall])

  const forceLiveSync = useCallback(async () => {
    try {
      return await apiCall('/api/live/force', 'POST')
    } catch { return null }
  }, [apiCall])

  const getSystemMetrics = useCallback(async () => {
    try {
      const result = await apiCall('/api/system/metrics', 'GET')
      if (result.success) {
        const store = useWorkflowStore.getState()
        store.setObservabilityMetrics(result.metrics)
        return result.metrics
      }
      return null
    } catch { return null }
  }, [apiCall])

  const getSystemHealth = useCallback(async () => {
    try {
      return await apiCall('/api/system/health', 'GET')
    } catch { return null }
  }, [apiCall])

  const getSystemLatency = useCallback(async (type) => {
    try {
      return await apiCall(`/api/system/latency${type ? `?type=${type}` : ''}`, 'GET')
    } catch { return null }
  }, [apiCall])

  const getSystemTimings = useCallback(async (type, limit) => {
    try {
      const params = new URLSearchParams()
      if (type) params.set('type', type)
      if (limit) params.set('limit', limit)
      return await apiCall(`/api/system/timings?${params.toString()}`, 'GET')
    } catch { return null }
  }, [apiCall])

  const resetSystemMetrics = useCallback(async () => {
    try {
      return await apiCall('/api/system/metrics/reset', 'POST')
    } catch { return null }
  }, [apiCall])

  useEffect(() => {
    return () => {
      disconnectEventStream()
    }
  }, [disconnectEventStream])

  return {
    generate,
    approveDesign,
    approveMotion,
    regenerateDesign,
    skipStage,
    goBackStage,
    buildTimeline,
    syncPreviews,
    executeInAE,
    fetchAeSnapshot,
    fetchAeHierarchy,
    fetchPreviewStatus,
    checkAEConnection,
    connectEventStream,
    disconnectEventStream,
    cancel,
    analyzeReferences,
    analyzePreview,
    getCinematicUnderstanding,
    getTaskRoute,
    getCreativeMemory,
    updatePreference,
    createStoryboard,
    addScenesToStoryboard,
    getStoryboard,
    getNarrativeFlow,
    isGenerating: state.isGenerating,
    getCompositionState,
    getCompositionDiff,
    getCompositionLayers,
    getCompositionHistory,
    getSyncState,
    setSyncPolling,
    forceSync,
    executeWithRecovery,
    getRecoveryStatus,
    runRecoveryDiagnostics,
    enqueuePreviewRender,
    enqueueFinalRender,
    enqueueMultiFramePreview,
    getRenderQueue,
    getRenderItem,
    cancelRender,
    cancelAllRenders,
    getRenderHistory,
    getLiveState,
    getLiveCompositionState,
    getLiveCompositionChanges,
    setLivePolling,
    forceLiveSync,
    getSystemMetrics,
    getSystemHealth,
    getSystemLatency,
    getSystemTimings,
    resetSystemMetrics
  }
}
