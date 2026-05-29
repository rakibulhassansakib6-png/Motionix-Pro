const EventEmitter = require('events')
const path = require('path')
const fs = require('fs')

class StoryboardService extends EventEmitter {
  constructor(options = {}) {
    super()
    this.storyboards = new Map()
    this.thumbnailDir = options.thumbnailDir || path.join(process.cwd(), 'data', 'storyboards')
    this._ensureDir()
  }

  _ensureDir() {
    try {
      if (!fs.existsSync(this.thumbnailDir)) {
        fs.mkdirSync(this.thumbnailDir, { recursive: true })
      }
    } catch {}
  }

  createStoryboard(sessionId, metadata = {}) {
    const storyboard = {
      id: sessionId || 'sb_' + Date.now(),
      scenes: [],
      metadata: {
        createdAt: Date.now(),
        updatedAt: Date.now(),
        totalDuration: 0,
        sceneCount: 0,
        status: 'draft',
        ...metadata
      },
      narrative: {
        arc: null,
        emotionalProgression: [],
        pacingProfile: null
      },
      sequence: []
    }
    this.storyboards.set(storyboard.id, storyboard)
    this.emit('storyboard:created', { id: storyboard.id })
    return storyboard.id
  }

  addScene(storyboardId, scene) {
    const sb = this.storyboards.get(storyboardId)
    if (!sb) return null

    const sceneEntry = {
      id: scene.id || `scene_${sb.scenes.length + 1}_${Date.now()}`,
      title: scene.title || `Scene ${sb.scenes.length + 1}`,
      duration: scene.duration || 2,
      order: sb.scenes.length,
      camera: scene.camera || 'Standard',
      transition: scene.transition || 'Cut',
      motion: scene.motion || 'Standard',
      emotion: scene.emotion || 'Neutral',
      pacing: scene.pacing || 'Moderate',
      movement: scene.movement || '',
      thumbnailUrl: null,
      thumbnailReady: false,
      snapshotId: null,
      aeCompName: null,
      metadata: scene.metadata || {},
      createdAt: Date.now()
    }

    sb.scenes.push(sceneEntry)
    sb.sequence.push(sceneEntry.id)
    sb.metadata.sceneCount = sb.scenes.length
    sb.metadata.totalDuration = sb.scenes.reduce((sum, s) => sum + (s.duration || 0), 0)
    sb.metadata.updatedAt = Date.now()

    this.emit('storyboard:scene-added', { storyboardId, sceneId: sceneEntry.id })
    return sceneEntry
  }

  addScenesFromChat(storyboardId, chatScenes) {
    const sb = this.storyboards.get(storyboardId)
    if (!sb) return []

    const added = []
    for (const scene of chatScenes || []) {
      const entry = this.addScene(storyboardId, scene)
      if (entry) added.push(entry)
    }
    return added
  }

  updateSceneThumbnail(storyboardId, sceneId, thumbnailUrl, snapshotId) {
    const sb = this.storyboards.get(storyboardId)
    if (!sb) return false

    const scene = sb.scenes.find(s => s.id === sceneId)
    if (!scene) return false

    scene.thumbnailUrl = thumbnailUrl
    scene.thumbnailReady = true
    scene.snapshotId = snapshotId
    sb.metadata.updatedAt = Date.now()

    this.emit('storyboard:thumbnail-updated', { storyboardId, sceneId, thumbnailUrl })
    return true
  }

  reorderScenes(storyboardId, sceneIds) {
    const sb = this.storyboards.get(storyboardId)
    if (!sb) return false

    const validIds = new Set(sb.scenes.map(s => s.id))
    const newOrder = sceneIds.filter(id => validIds.has(id))
    if (newOrder.length !== sb.scenes.length) return false

    sb.sequence = newOrder
    for (let i = 0; i < newOrder.length; i++) {
      const scene = sb.scenes.find(s => s.id === newOrder[i])
      if (scene) scene.order = i
    }
    sb.metadata.updatedAt = Date.now()

    this.emit('storyboard:reordered', { storyboardId })
    return true
  }

  getSceneSequence(storyboardId) {
    const sb = this.storyboards.get(storyboardId)
    if (!sb) return []
    return sb.sequence
      .map(id => sb.scenes.find(s => s.id === id))
      .filter(Boolean)
      .sort((a, b) => a.order - b.order)
  }

  getNarrativeFlow(storyboardId) {
    const scenes = this.getSceneSequence(storyboardId)
    if (scenes.length === 0) return null

    const emotions = scenes.map(s => s.emotion || 'neutral')
    const pacings = scenes.map(s => s.pacing || 'moderate')
    const durations = scenes.map(s => s.duration || 2)

    const arcTypes = ['establish', 'build', 'climax', 'resolve']
    const detectedArc = []
    for (let i = 0; i < scenes.length; i++) {
      const ratio = (i + 1) / scenes.length
      if (ratio < 0.25) detectedArc.push('establish')
      else if (ratio < 0.5) detectedArc.push('build')
      else if (ratio < 0.75) detectedArc.push('climax')
      else detectedArc.push('resolve')
    }

    return {
      sceneCount: scenes.length,
      totalDuration: durations.reduce((a, b) => a + b, 0),
      emotionalProgression: emotions,
      pacingProfile: pacings,
      narrativeArc: detectedArc,
      arcLabels: scenes.map((s, i) => ({
        scene: s.title,
        phase: detectedArc[i] || 'transition',
        emotion: s.emotion,
        duration: s.duration
      })),
      hasClimax: detectedArc.includes('climax'),
      hasResolution: detectedArc.includes('resolve'),
      emotionalRange: [...new Set(emotions)],
      pacingVariety: [...new Set(pacings)]
    }
  }

  getStoryboardSummary(storyboardId) {
    const sb = this.storyboards.get(storyboardId)
    if (!sb) return null

    const flow = this.getNarrativeFlow(storyboardId)
    const thumbnailsReady = sb.scenes.filter(s => s.thumbnailReady).length
    const thumbnailsTotal = sb.scenes.length

    return {
      id: sb.id,
      sceneCount: sb.metadata.sceneCount,
      totalDuration: sb.metadata.totalDuration,
      status: sb.metadata.status,
      narrativeFlow: flow,
      syncProgress: thumbnailsTotal > 0 ? Math.round(thumbnailsReady / thumbnailsTotal * 100) : 0,
      thumbnailsReady,
      thumbnailsTotal,
      scenes: this.getSceneSequence(storyboardId).map(s => ({
        id: s.id,
        title: s.title,
        duration: s.duration,
        order: s.order,
        thumbnailUrl: s.thumbnailUrl,
        thumbnailReady: s.thumbnailReady,
        emotion: s.emotion,
        pacing: s.pacing
      })),
      createdAt: sb.metadata.createdAt,
      updatedAt: sb.metadata.updatedAt
    }
  }

  setStatus(storyboardId, status) {
    const sb = this.storyboards.get(storyboardId)
    if (!sb) return false
    sb.metadata.status = status
    sb.metadata.updatedAt = Date.now()
    this.emit('storyboard:status-changed', { storyboardId, status })
    return true
  }

  getStoryboard(storyboardId) {
    return this.storyboards.get(storyboardId) || null
  }

  listStoryboards() {
    const result = []
    for (const [id, sb] of this.storyboards) {
      result.push({
        id,
        sceneCount: sb.metadata.sceneCount,
        totalDuration: sb.metadata.totalDuration,
        status: sb.metadata.status,
        updatedAt: sb.metadata.updatedAt
      })
    }
    return result.sort((a, b) => b.updatedAt - a.updatedAt)
  }

  deleteStoryboard(storyboardId) {
    const sb = this.storyboards.get(storyboardId)
    if (!sb) return false
    for (const scene of sb.scenes) {
      if (scene.thumbnailUrl) {
        try {
          const thumbPath = scene.thumbnailUrl.replace(/^\/storyboard-thumbnails\//, '')
          const fullPath = path.join(this.thumbnailDir, path.basename(thumbPath))
          if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath)
        } catch {}
      }
    }
    this.storyboards.delete(storyboardId)
    this.emit('storyboard:deleted', { id: storyboardId })
    return true
  }

  destroy() {
    this.storyboards.clear()
    this.removeAllListeners()
  }
}

module.exports = { StoryboardService }
