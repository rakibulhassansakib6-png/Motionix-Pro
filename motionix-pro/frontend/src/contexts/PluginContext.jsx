import React, { createContext, useContext, useReducer, useCallback, useEffect } from 'react'
import { useLiveSyncContext } from './LiveSyncContext'

const PluginContext = createContext(null)

const SETTINGS_VERSION = 1
const SETTINGS_MAX_AGE_MS = 86400000 * 7

function loadSettings() {
  try {
    const saved = localStorage.getItem('motionix_settings')
    if (saved) {
      const parsed = JSON.parse(saved)
      if (parsed._version !== SETTINGS_VERSION) return {}
      if (parsed._savedAt && Date.now() - parsed._savedAt > SETTINGS_MAX_AGE_MS) {
        try { localStorage.removeItem('motionix_settings') } catch {}
        return {}
      }
      return parsed
    }
  } catch {
    try { localStorage.removeItem('motionix_settings') } catch {}
  }
  return {}
}

const persisted = loadSettings()

const initialState = {
  stage: 1,
  prompt: '',
  references: [],
  images: [],
  urls: [],
  analysis: null,
  designPreview: null,
  motionPreview: null,
  pipelineStatus: 'idle',
  isGenerating: false,
  isConnected: false,
  mockMode: false,
  aeReachable: false,
  executionAllowed: false,
  showSettings: false,
  stageHistory: [],
  previewCache: {},
  pipelineProgress: {
    reference_collection: 'pending',
    design_research: 'pending',
    motion_planning: 'pending',
    preview_generation: 'pending',
    timeline_build: 'pending'
  },
  permissions: {
    internetAccess: 'limited',
    websiteScraping: false,
    fileSystemAccess: 'project-only',
    aiAutonomy: 'assisted',
    browserAccess: false,
    autoDownload: false
  },
  cinematicSettings: {
    intensity: 0.5,
    motionStyle: 'balanced',
    cameraStyle: 'smooth',
    transitionStyle: 'cinematic',
    pacingStyle: 'cinematic',
    energyLevel: 0.5,
    cameraDepth: 0.5,
    transitionSpeed: 0.5,
    typography: 'sans-serif',
    easing: 'ease_in_out',
    aiAuto: false
  },
  chatMessages: [
    { role: 'assistant', text: 'Creative engine ready. Describe your vision and I\'ll craft the direction, motion, and cinematic language.', timestamp: Date.now() }
  ],
  streamActive: false,
  creativeDirection: null,
  chatScenes: [],
  motionPlan: null,
  chatReasoning: [],
  referenceAnalysis: null,
  cinematicReferenceAnalysis: null,
  previewAnalysis: null,
  cinematicUnderstanding: null,
  creativeMemoryProfile: null,
  taskRouting: null,
  providerSettings: {
    activeProvider: 'google',
    activeModel: 'gemini-2.5-flash',
    apiKey: '',
    baseUrl: '',
    ...persisted.providerSettings
  },
  runtimeSettings: {
    previewQuality: 'proxy',
    maxConcurrentTasks: 3,
    canvasWidth: 1920,
    canvasHeight: 1080,
    autoSave: true,
    ...persisted.runtimeSettings
  },
  errors: [],
  executionStatus: 'idle',
  executionProgress: 0,
  executionLog: [],
  executionError: null,
  executionResult: null,
  liveSync: {
    enabled: false,
    pollingInterval: 3000,
    lastSyncState: null,
    compositionChanges: [],
    connected: false
  },
  renderPipeline: {
    queue: [],
    stats: { queued: 0, rendering: 0, completed: 0, failed: 0, total: 0 },
    history: []
  },
  observability: {
    metrics: null,
    health: null,
    latency: null
  }
}

function pluginReducer(state, action) {
  switch (action.type) {
    case 'SET_STAGE':
      return { ...state, stage: action.payload }
    case 'SET_PROMPT':
      return { ...state, prompt: action.payload }
    case 'ADD_REFERENCES':
      return { ...state, references: [...state.references, ...action.payload] }
    case 'REMOVE_REFERENCE':
      return { ...state, references: state.references.filter((_, i) => i !== action.payload) }
    case 'ADD_IMAGES':
      return { ...state, images: [...state.images, ...action.payload] }
    case 'SET_PERMISSION':
      return { ...state, permissions: { ...state.permissions, [action.payload.key]: action.payload.value } }
    case 'SET_CINEMATIC':
      return { ...state, cinematicSettings: { ...state.cinematicSettings, [action.payload.key]: action.payload.value } }
    case 'SET_CHAT_MESSAGES':
      return { ...state, chatMessages: action.payload }
    case 'SET_STREAM_ACTIVE':
      return { ...state, streamActive: action.payload }
    case 'SET_CREATIVE_DIRECTION':
      return { ...state, creativeDirection: action.payload }
    case 'SET_CHAT_SCENES':
      return { ...state, chatScenes: action.payload }
    case 'SET_MOTION_PLAN':
      return { ...state, motionPlan: action.payload }
    case 'SET_CHAT_REASONING':
      return { ...state, chatReasoning: action.payload }
    case 'SET_REFERENCE_ANALYSIS':
      return { ...state, referenceAnalysis: action.payload }
    case 'SET_CINEMATIC_REFERENCE_ANALYSIS':
      return { ...state, cinematicReferenceAnalysis: action.payload }
    case 'SET_PREVIEW_ANALYSIS':
      return { ...state, previewAnalysis: action.payload }
    case 'SET_CINEMATIC_UNDERSTANDING':
      return { ...state, cinematicUnderstanding: action.payload }
    case 'SET_CREATIVE_MEMORY':
      return { ...state, creativeMemoryProfile: action.payload }
    case 'SET_TASK_ROUTING':
      return { ...state, taskRouting: action.payload }
    case 'SET_PROVIDER':
      return { ...state, providerSettings: { ...state.providerSettings, [action.payload.key]: action.payload.value } }
    case 'START_GENERATION':
      return { ...state, isGenerating: true, pipelineStatus: 'running', errors: [] }
    case 'GENERATION_COMPLETE':
      return { ...state, isGenerating: false, pipelineStatus: 'completed', ...action.payload }
    case 'GENERATION_ERROR':
      return { ...state, isGenerating: false, pipelineStatus: 'error', errors: [action.payload] }
    case 'SET_ANALYSIS':
      return { ...state, analysis: action.payload }
    case 'SET_DESIGN_PREVIEW':
      return { ...state, designPreview: action.payload }
    case 'SET_MOTION_PREVIEW':
      return { ...state, motionPreview: action.payload }
    case 'SET_PIPELINE_PROGRESS':
      return { ...state, pipelineProgress: { ...state.pipelineProgress, [action.payload.stage]: action.payload.status } }
    case 'CACHE_PREVIEW':
      return { ...state, previewCache: { ...state.previewCache, [action.payload.key]: action.payload.preview } }
    case 'STORE_STAGE':
      return { ...state, stageHistory: [...state.stageHistory, { stage: state.stage, designPreview: state.designPreview, motionPreview: state.motionPreview, pipelineProgress: state.pipelineProgress }] }
    case 'GO_BACK_STAGE': {
      const history = [...state.stageHistory]
      const prev = history.pop()
      return {
        ...state,
        stage: Math.max(1, state.stage - 1),
        stageHistory: history,
        designPreview: prev ? prev.designPreview : state.designPreview,
        motionPreview: prev ? prev.motionPreview : state.motionPreview,
        pipelineProgress: prev ? prev.pipelineProgress : state.pipelineProgress
      }
    }
    case 'SET_CONNECTED':
      return { ...state, isConnected: action.payload }
    case 'SET_AE_CONNECTION':
      return {
        ...state,
        isConnected: !!action.payload.connected,
        mockMode: !!action.payload.mockMode,
        aeReachable: !!action.payload.aeReachable,
        executionAllowed: !!action.payload.executionAllowed
      }
    case 'TOGGLE_SETTINGS':
      return { ...state, showSettings: !state.showSettings }
    case 'SET_RUNTIME_SETTINGS':
      return { ...state, runtimeSettings: { ...state.runtimeSettings, [action.payload.key]: action.payload.value } }
    case 'SAVE_SETTINGS':
      try {
        localStorage.setItem('motionix_settings', JSON.stringify({
          _version: SETTINGS_VERSION,
          _savedAt: Date.now(),
          providerSettings: state.providerSettings,
          runtimeSettings: state.runtimeSettings
        }))
      } catch {}
      return state
    case 'LOAD_SETTINGS': {
      const settings = loadSettings()
      return {
        ...state,
        providerSettings: { ...state.providerSettings, ...settings.providerSettings },
        runtimeSettings: { ...state.runtimeSettings, ...settings.runtimeSettings }
      }
    }
    case 'SET_EXECUTION_STATUS':
      return {
        ...state,
        executionStatus: action.payload.status || 'idle',
        executionProgress: action.payload.progress ?? state.executionProgress,
        executionLog: action.payload.log || state.executionLog,
        executionError: action.payload.error || null
      }
    case 'SET_EXECUTION_RESULT':
      return { ...state, executionResult: action.payload, executionStatus: 'completed', executionProgress: 100 }
    case 'SET_LIVE_SYNC':
      return { ...state, liveSync: { ...state.liveSync, ...action.payload } }
    case 'SET_LIVE_SYNC_STATE':
      return { ...state, liveSync: { ...state.liveSync, lastSyncState: action.payload } }
    case 'SET_COMPOSITION_CHANGES':
      return { ...state, liveSync: { ...state.liveSync, compositionChanges: action.payload } }
    case 'SET_RENDER_QUEUE':
      return { ...state, renderPipeline: { ...state.renderPipeline, queue: action.payload } }
    case 'SET_RENDER_STATS':
      return { ...state, renderPipeline: { ...state.renderPipeline, stats: action.payload } }
    case 'SET_RENDER_HISTORY':
      return { ...state, renderPipeline: { ...state.renderPipeline, history: action.payload } }
    case 'SET_OBSERVABILITY_METRICS':
      return { ...state, observability: { ...state.observability, metrics: action.payload } }
    case 'SET_OBSERVABILITY_HEALTH':
      return { ...state, observability: { ...state.observability, health: action.payload } }
    case 'SET_OBSERVABILITY_LATENCY':
      return { ...state, observability: { ...state.observability, latency: action.payload } }
    case 'RESET':
      return {
        ...initialState,
        isConnected: state.isConnected,
        mockMode: state.mockMode,
        aeReachable: state.aeReachable,
        executionAllowed: state.executionAllowed,
        providerSettings: state.providerSettings,
        runtimeSettings: state.runtimeSettings,
        showSettings: state.showSettings
      }
    default:
      return state
  }
}

export function PluginProvider({ children }) {
  const [state, dispatch] = useReducer(pluginReducer, initialState)
  const liveSyncCtx = useLiveSyncContext()

  useEffect(() => {
    dispatch({ type: 'SET_LIVE_SYNC', payload: { connected: liveSyncCtx.isConnected } })
  }, [liveSyncCtx.isConnected])

  const updatePrompt = useCallback((val) => dispatch({ type: 'SET_PROMPT', payload: val }), [])
  const addReferences = useCallback((refs) => dispatch({ type: 'ADD_REFERENCES', payload: refs }), [])
  const removeReference = useCallback((i) => dispatch({ type: 'REMOVE_REFERENCE', payload: i }), [])
  const updatePermission = useCallback((key, val) => dispatch({ type: 'SET_PERMISSION', payload: { key, value: val } }), [])
  const updateCinematic = useCallback((key, val) => dispatch({ type: 'SET_CINEMATIC', payload: { key, value: val } }), [])
  const updateProvider = useCallback((key, val) => dispatch({ type: 'SET_PROVIDER', payload: { key, value: val } }), [])
  const toggleSettings = useCallback(() => dispatch({ type: 'TOGGLE_SETTINGS' }), [])
  const updateRuntime = useCallback((key, val) => dispatch({ type: 'SET_RUNTIME_SETTINGS', payload: { key, value: val } }), [])
  const saveSettings = useCallback(() => dispatch({ type: 'SAVE_SETTINGS' }), [])
  const loadSavedSettings = useCallback(() => dispatch({ type: 'LOAD_SETTINGS' }), [])
  const setReferenceAnalysis = useCallback((val) => dispatch({ type: 'SET_REFERENCE_ANALYSIS', payload: val }), [])
  const setCinematicReferenceAnalysis = useCallback((val) => dispatch({ type: 'SET_CINEMATIC_REFERENCE_ANALYSIS', payload: val }), [])
  const setPreviewAnalysis = useCallback((val) => dispatch({ type: 'SET_PREVIEW_ANALYSIS', payload: val }), [])
  const setCinematicUnderstanding = useCallback((val) => dispatch({ type: 'SET_CINEMATIC_UNDERSTANDING', payload: val }), [])
  const setCreativeMemory = useCallback((val) => dispatch({ type: 'SET_CREATIVE_MEMORY', payload: val }), [])
  const setTaskRouting = useCallback((val) => dispatch({ type: 'SET_TASK_ROUTING', payload: val }), [])

  const setLiveSync = useCallback((payload) => dispatch({ type: 'SET_LIVE_SYNC', payload }), [])
  const setLiveSyncState = useCallback((state) => dispatch({ type: 'SET_LIVE_SYNC_STATE', payload: state }), [])
  const setCompositionChanges = useCallback((changes) => dispatch({ type: 'SET_COMPOSITION_CHANGES', payload: changes }), [])
  const setRenderQueue = useCallback((queue) => dispatch({ type: 'SET_RENDER_QUEUE', payload: queue }), [])
  const setRenderStats = useCallback((stats) => dispatch({ type: 'SET_RENDER_STATS', payload: stats }), [])
  const setRenderHistory = useCallback((history) => dispatch({ type: 'SET_RENDER_HISTORY', payload: history }), [])
  const setObservabilityMetrics = useCallback((metrics) => dispatch({ type: 'SET_OBSERVABILITY_METRICS', payload: metrics }), [])
  const setObservabilityHealth = useCallback((health) => dispatch({ type: 'SET_OBSERVABILITY_HEALTH', payload: health }), [])
  const setObservabilityLatency = useCallback((latency) => dispatch({ type: 'SET_OBSERVABILITY_LATENCY', payload: latency }), [])

  return React.createElement(PluginContext.Provider, {
    value: {
      state,
      dispatch,
      actions: {
        updatePrompt,
        addReferences,
        removeReference,
        updatePermission,
        updateCinematic,
        updateProvider,
        toggleSettings,
        updateRuntime,
        saveSettings,
        loadSavedSettings,
        setReferenceAnalysis,
        setCinematicReferenceAnalysis,
        setPreviewAnalysis,
        setCinematicUnderstanding,
        setCreativeMemory,
        setTaskRouting,
        setLiveSync,
        setLiveSyncState,
        setCompositionChanges,
        setRenderQueue,
        setRenderStats,
        setRenderHistory,
        setObservabilityMetrics,
        setObservabilityHealth,
        setObservabilityLatency
      }
    }
  }, children)
}

export function usePlugin() {
  const ctx = useContext(PluginContext)
  if (!ctx) throw new Error('usePlugin must be used within PluginProvider')
  return ctx
}