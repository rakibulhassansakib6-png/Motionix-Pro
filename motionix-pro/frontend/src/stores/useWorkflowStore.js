import { create } from 'zustand'

const defaultScene = (id) => ({
  id: id || 1,
  name: `Scene ${id || 1}`,
  duration: 2.0,
  active: id === 1 || !id,
  motionType: 'cinematic_weighted',
  transitionType: 'crossfade',
  easing: 'ease_in_out',
  speed: 0.5,
  intensity: 0.5,
  cameraZoom: 0,
  cameraPan: 0,
  cameraDepth: 0.5,
  cameraShake: 0,
  cinematicIntensity: 0.5,
  opacity: 1,
  scale: 1,
  blur: 0,
  positionX: 0,
  positionY: 0,
  timingOffset: 0,
  fontCategory: 'sans-serif',
  fontWeight: 600,
  tracking: 0,
  cinematicPreset: 'cinematic',
  layers: [
    { id: `${id || 1}_text_1`, type: 'text', label: 'Title Text', x: 0, y: -40, fontSize: 48 },
    { id: `${id || 1}_text_2`, type: 'text', label: 'Subtitle', x: 0, y: 40, fontSize: 24 }
  ]
})

const defaultTimelineTrack = (id, label, type) => ({
  id, label, type,
  clips: []
})

const generateId = () => Math.random().toString(36).slice(2, 8)

const initialState = {
  scenes: [defaultScene(1)],
  activeSceneId: 1,
  compositionAspect: '16:9',
  zoomLevel: 1,
  showSafeFrames: true,
  playPreview: false,
  timelineDuration: 10,
  timelineCurrentTime: 0,
  timelineTracks: [
    defaultTimelineTrack('scenes', 'Scenes', 'scene'),
    defaultTimelineTrack('text', 'Text', 'text'),
    defaultTimelineTrack('camera', 'Camera', 'camera'),
    defaultTimelineTrack('transitions', 'Transitions', 'transition'),
    defaultTimelineTrack('effects', 'Effects', 'effect')
  ],
  snapEnabled: true,
  autoPacing: false,
  rippleTiming: false,
  cinematicPacing: false,
  previewExportFormat: 'ae',
  previewAnalysis: {
    pacing: 'Balanced (0.65)',
    cinematicNotes: 'Dynamic camera movements complement the narrative arc',
    readability: 'High contrast — text elements remain legible',
    timing: '~12s total duration across 4 scenes'
  },
  executionStage: null,
  executionProgress: 0,
  executionStatus: 'idle',
  executionLog: [],
  aeSnapshot: null,
  aeSnapshotUrl: null,
  aeHierarchy: null,
  aeCompName: null,
  aeCompWidth: null,
  aeCompHeight: null,
  aeCompDuration: null,
  aeCompFrameRate: null,
  aeLayerCount: 0,
  aeKeyframeCount: 0,
  sceneThumbnails: [],
  storyboardId: null,
  storyboardStatus: 'idle',
  storyboardSyncProgress: 0,
  narrativeFlow: null,
  previewReady: false,
  previewTimestamp: null,
  syncState: { connected: false, polling: false, lastSync: null, interval: 3000 },
  compositionState: null,
  renderQueue: [],
  renderQueueStats: { queued: 0, rendering: 0, completed: 0, failed: 0, total: 0 },
  observabilityMetrics: null
}

export const useWorkflowStore = create((set, get) => ({
  ...initialState,

  setActiveScene: (id) => set(state => ({
    activeSceneId: id,
    scenes: state.scenes.map(s => ({ ...s, active: s.id === id }))
  })),

  setScenes: (newScenes) => set({
    scenes: newScenes,
    activeSceneId: newScenes.length > 0 ? newScenes[0].id : 1
  }),

  addScene: () => set(state => {
    const newId = state.scenes.length + 1
    return {
      scenes: [
        ...state.scenes.map(s => ({ ...s, active: false })),
        defaultScene(newId)
      ],
      activeSceneId: newId
    }
  }),

  removeScene: (id) => set(state => {
    if (state.scenes.length <= 1) return state
    const filtered = state.scenes.filter(s => s.id !== id)
    const wasActive = id === state.activeSceneId
    return {
      scenes: filtered.map((s, i) => ({
        ...s,
        active: wasActive ? i === 0 : s.active,
        id: i + 1
      })),
      activeSceneId: wasActive ? filtered[0]?.id : state.activeSceneId
    }
  }),

  reorderScene: (fromIdx, toIdx) => set(state => {
    const scenes = [...state.scenes]
    const [moved] = scenes.splice(fromIdx, 1)
    scenes.splice(toIdx, 0, moved)
    return {
      scenes: scenes.map((s, i) => ({ ...s, id: i + 1 }))
    }
  }),

  updateScene: (id, updates) => set(state => ({
    scenes: state.scenes.map(s => s.id === id ? { ...s, ...updates } : s)
  })),

  updateActiveScene: (updates) => set(state => ({
    scenes: state.scenes.map(s => s.id === state.activeSceneId ? { ...s, ...updates } : s)
  })),

  addLayerToScene: (sceneId, layer) => set(state => ({
    scenes: state.scenes.map(s => s.id === sceneId ? {
      ...s,
      layers: [...(s.layers || []), { id: generateId(), ...layer }]
    } : s)
  })),

  setCompositionAspect: (aspect) => set({ compositionAspect: aspect }),
  setZoomLevel: (zoom) => set({ zoomLevel: zoom }),
  setShowSafeFrames: (show) => set({ showSafeFrames: show }),
  togglePlayPreview: () => set(state => ({ playPreview: !state.playPreview })),

  setTimelineDuration: (duration) => set({ timelineDuration: duration }),
  setTimelineCurrentTime: (time) => set({ timelineCurrentTime: time }),

  addTimelineClip: (trackId, clip) => set(state => ({
    timelineTracks: state.timelineTracks.map(t =>
      t.id === trackId ? { ...t, clips: [...t.clips, { id: generateId(), ...clip }] } : t
    )
  })),

  updateTimelineClip: (trackId, clipId, updates) => set(state => ({
    timelineTracks: state.timelineTracks.map(t =>
      t.id === trackId ? {
        ...t,
        clips: t.clips.map(c => c.id === clipId ? { ...c, ...updates } : c)
      } : t
    )
  })),

  setSnapEnabled: (v) => set({ snapEnabled: v }),
  setAutoPacing: (v) => set({ autoPacing: v }),
  setRippleTiming: (v) => set({ rippleTiming: v }),
  setCinematicPacing: (v) => set({ cinematicPacing: v }),

  setPreviewExportFormat: (format) => set({ previewExportFormat: format }),
  setPreviewAnalysis: (analysis) => set({ previewAnalysis: analysis }),

  setExecutionStage: (stage) => set({ executionStage: stage }),
  setExecutionProgress: (progress) => set({ executionProgress: progress }),
  setExecutionStatus: (status) => set({ executionStatus: status }),
  addExecutionLog: (entry) => set(state => ({
    executionLog: [...state.executionLog, { id: generateId(), timestamp: Date.now(), ...entry }]
  })),
  clearExecutionLog: () => set({ executionLog: [] }),

  setAeSnapshot: (snapshot) => set({
    aeSnapshot: snapshot,
    aeSnapshotUrl: snapshot?.url || null,
    previewReady: !!snapshot,
    previewTimestamp: Date.now()
  }),
  setAeHierarchy: (hierarchy) => set({ aeHierarchy: hierarchy }),
  setAeCompMetadata: (meta) => set({
    aeCompName: meta.compName || null,
    aeCompWidth: meta.compWidth || null,
    aeCompHeight: meta.compHeight || null,
    aeCompDuration: meta.compDuration || null,
    aeCompFrameRate: meta.frameRate || meta.compFrameRate || null,
    aeLayerCount: meta.layerCount || 0,
    aeKeyframeCount: meta.keyframeCount || 0
  }),
  setSceneThumbnails: (thumbs) => set({ sceneThumbnails: thumbs }),
  addSceneThumbnail: (thumb) => set(state => ({
    sceneThumbnails: [...state.sceneThumbnails, thumb]
  })),
  setPreviewReady: (ready) => set({ previewReady: ready }),

  setStoryboardId: (id) => set({ storyboardId: id }),
  setStoryboardStatus: (status) => set({ storyboardStatus: status }),
  setStoryboardSyncProgress: (progress) => set({ storyboardSyncProgress: progress }),
  setNarrativeFlow: (flow) => set({ narrativeFlow: flow }),
  syncSceneToStoryboard: (sceneId, thumbData) => set(state => ({
    sceneThumbnails: [
      ...state.sceneThumbnails.filter(t => t.sceneId !== sceneId),
      { sceneId, ...thumbData, syncedAt: Date.now() }
    ],
    storyboardSyncProgress: Math.min(100, Math.round((state.sceneThumbnails.length + 1) / Math.max(state.scenes.length, 1) * 100))
  })),
  syncScenesToStoryboard: (storyboardId) => set(state => ({
    storyboardId,
    storyboardStatus: 'syncing',
    storyboardSyncProgress: 0
  })),
  markStoryboardSynced: () => set({ storyboardStatus: 'synced', storyboardSyncProgress: 100 }),

  setSyncState: (syncState) => set({ syncState }),
  setCompositionState: (state) => set({ compositionState: state }),
  setRenderQueue: (queue) => set({ renderQueue: queue }),
  setRenderQueueStats: (stats) => set({ renderQueueStats: stats }),
  setObservabilityMetrics: (metrics) => set({ observabilityMetrics: metrics }),

  resetWorkflow: () => set(initialState)
}))
