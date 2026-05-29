const path = require('path')
const fs = require('fs')

class PreviewSequenceService {
  constructor(renderPipelineService, snapshotService) {
    this.renderPipeline = renderPipelineService
    this.snapshotService = snapshotService
    this.sequenceCache = new Map()
    this.sequenceDir = null
    this._ensureSequenceDir()
  }

  _ensureSequenceDir() {
    const dir = path.resolve(__dirname, '../../data/preview-sequences')
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    this.sequenceDir = dir
  }

  async generatePreviewSequence(options = {}) {
    const {
      compName = '',
      sceneBreakdown = [],
      frameCount = 24,
      useKeyframes = true,
      priority = 0,
      metadata = {}
    } = options

    if (!compName && sceneBreakdown.length === 0) {
      throw new Error('Either compName or sceneBreakdown is required')
    }

    const sequenceId = 'seq_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)

    if (sceneBreakdown.length > 0) {
      return this._generateFromSceneBreakdown(sequenceId, compName, sceneBreakdown, options)
    }

    return this._generateFromCompTimeline(sequenceId, compName, frameCount, useKeyframes, priority, metadata)
  }

  async _generateFromSceneBreakdown(sequenceId, compName, sceneBreakdown, options) {
    const totalFrames = options.frameCount || 24
    const frames = []
    const timingMarkers = []

    const totalDuration = sceneBreakdown.reduce((s, sc) => s + (sc.duration || 2), 0)
    const framesPerSecond = totalFrames / totalDuration

    for (let i = 0; i < sceneBreakdown.length; i++) {
      const scene = sceneBreakdown[i]
      const sceneDuration = scene.duration || 2
      const sceneFrames = Math.max(1, Math.round(sceneDuration * framesPerSecond))

      const frameInterval = sceneDuration / sceneFrames

      for (let f = 0; f < sceneFrames; f++) {
        const sceneTime = f * frameInterval
        const globalTime = sceneBreakdown.slice(0, i).reduce((s, sc) => s + (sc.duration || 2), 0) + sceneTime

        frames.push({
          frameIndex: frames.length,
          sceneIndex: i,
          sceneName: scene.title || `Scene ${i + 1}`,
          sceneTime: Math.round(sceneTime * 100) / 100,
          globalTime: Math.round(globalTime * 100) / 100,
          motionPhase: this._determineMotionPhase(f, sceneFrames),
          description: this._describeFrameState(scene, sceneTime, sceneDuration)
        })
      }

      timingMarkers.push({
        sceneIndex: i,
        sceneName: scene.title || `Scene ${i + 1}`,
        startFrame: timingMarkers.length > 0 ? timingMarkers[timingMarkers.length - 1].endFrame + 1 : 0,
        endFrame: frames.length - 1,
        startTime: Math.round(sceneBreakdown.slice(0, i).reduce((s, sc) => s + (sc.duration || 2), 0) * 100) / 100,
        endTime: Math.round(sceneBreakdown.slice(0, i + 1).reduce((s, sc) => s + (sc.duration || 2), 0) * 100) / 100,
        duration: sceneDuration,
        camera: scene.camera || 'static',
        transition: scene.transition || 'cut'
      })
    }

    const sequence = {
      sequenceId,
      type: 'scene-breakdown',
      totalFrames: frames.length,
      totalDuration: Math.round(totalDuration * 100) / 100,
      frames,
      timingMarkers,
      sceneCount: sceneBreakdown.length,
      estimatedFps: Math.round(totalFrames / totalDuration),
      generatedAt: Date.now(),
      metadata: options.metadata || {}
    }

    this._cacheSequence(sequenceId, sequence)
    return sequence
  }

  async _generateFromCompTimeline(sequenceId, compName, frameCount, useKeyframes, priority, metadata) {
    const renderId = this.renderPipeline.enqueueMultiFramePreview({
      compName,
      frameCount,
      frameInterval: useKeyframes ? null : compName ? undefined : undefined,
      priority,
      metadata: { ...metadata, sequenceId }
    })

    const sequence = {
      sequenceId,
      type: 'comp-timeline',
      compName,
      totalFrames: frameCount,
      renderId,
      status: 'processing',
      frames: [],
      timingMarkers: [],
      generatedAt: Date.now(),
      metadata
    }

    this._cacheSequence(sequenceId, sequence)
    return sequence
  }

  async generateMotionProgression(creativeDirection, scenes, options = {}) {
    const totalFrames = options.frameCount || 30
    const frames = []
    const progressionStages = ['anticipation', 'impact', 'sustain', 'release']

    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i]
      const sceneDuration = scene.duration || 2
      const sceneFrames = Math.max(4, Math.round((sceneDuration / scenes.reduce((s, sc) => s + (sc.duration || 2), 0)) * totalFrames))

      for (let f = 0; f < sceneFrames; f++) {
        const progress = f / sceneFrames
        const stageIndex = Math.min(Math.floor(progress * progressionStages.length), progressionStages.length - 1)
        const motionPhase = progressionStages[stageIndex]

        frames.push({
          frameIndex: frames.length,
          sceneIndex: i,
          sceneName: scene.title || `Scene ${i + 1}`,
          timeInScene: Math.round((sceneDuration * progress) * 100) / 100,
          progress,
          motionPhase,
          easing: this._getEasingForPhase(motionPhase, creativeDirection),
          cameraState: this._interpolateCamera(scene, progress),
          motionIntensity: this._calculateMotionIntensity(scene, progress),
          description: this._describeAdvancedFrame(scene, motionPhase, progress)
        })
      }
    }

    return {
      sequenceId: 'mp_' + Date.now(),
      totalFrames: frames.length,
      totalDuration: Math.round(scenes.reduce((s, sc) => s + (sc.duration || 2), 0) * 100) / 100,
      frames,
      sceneTiming: scenes.map((sc, i) => ({
        sceneIndex: i,
        name: sc.title,
        duration: sc.duration,
        frameStart: frames.findIndex(f => f.sceneIndex === i),
        frameEnd: frames.reduce((last, f, idx) => f.sceneIndex === i ? idx : last, 0)
      })),
      generatedAt: Date.now()
    }
  }

  _determineMotionPhase(frameIndex, totalFrames) {
    const progress = frameIndex / totalFrames
    if (progress < 0.15) return 'anticipation'
    if (progress < 0.4) return 'impact'
    if (progress < 0.7) return 'sustain'
    if (progress < 0.9) return 'decay'
    return 'resolve'
  }

  _describeFrameState(scene, time, duration) {
    const progress = time / duration
    const motion = scene.motion || 'static'
    const camera = scene.camera || ''

    let phase = 'start'
    if (progress < 0.1) phase = 'entry'
    else if (progress < 0.35) phase = 'build'
    else if (progress < 0.65) phase = 'hold'
    else if (progress < 0.9) phase = 'exit-prep'
    else phase = 'exit'

    return `Frame at ${Math.round(time * 100) / 100}s (${phase} phase): ${motion} ${camera}`
  }

  _describeAdvancedFrame(scene, motionPhase, progress) {
    const emotion = scene.emotion || 'neutral'
    const camera = scene.camera || 'static'
    return `[${motionPhase}] ${scene.title}: ${camera} camera, ${emotion} emotion, ${Math.round(progress * 100)}% through scene`
  }

  _getEasingForPhase(phase, creativeDirection) {
    const easings = {
      'anticipation': 'ease-out',
      'impact': 'ease-in',
      'sustain': 'linear',
      'release': 'ease-in-out'
    }
    return easings[phase] || 'ease-in-out'
  }

  _interpolateCamera(scene, progress) {
    const camera = (scene.camera || '').toLowerCase()
    if (/push.*in|dolly.*in/i.test(camera)) {
      return { zoom: Math.round(progress * 30), progress: Math.round(progress * 100) }
    }
    if (/pull.*out|pull.*back/i.test(camera)) {
      return { zoom: Math.round((1 - progress) * 30), progress: Math.round(progress * 100) }
    }
    if (/pan/i.test(camera)) {
      return { pan: Math.round(progress * 100), progress: Math.round(progress * 100) }
    }
    return { static: true, progress: Math.round(progress * 100) }
  }

  _calculateMotionIntensity(scene, progress) {
    const baseEnergy = scene.energy || 0.5
    const motion = (scene.motion || '')
    if (/burst|explosive|kinetic|rapid/i.test(motion)) {
      return Math.min(baseEnergy + Math.sin(progress * Math.PI) * 0.3, 1)
    }
    if (/slow|gentle|float|drift/i.test(motion)) {
      return Math.max(baseEnergy * (0.5 + progress * 0.5), 0)
    }
    return Math.round((baseEnergy * (0.7 + progress * 0.3)) * 100) / 100
  }

  getSequence(sequenceId) {
    return this.sequenceCache.get(sequenceId) || null
  }

  listSequences() {
    const result = []
    for (const [id, seq] of this.sequenceCache) {
      result.push({
        sequenceId: id,
        type: seq.type,
        totalFrames: seq.totalFrames,
        totalDuration: seq.totalDuration,
        sceneCount: seq.sceneCount,
        generatedAt: seq.generatedAt
      })
    }
    return result.sort((a, b) => (b.generatedAt || 0) - (a.generatedAt || 0))
  }

  async exportSequenceAsJson(sequenceId, outputPath) {
    const sequence = this.sequenceCache.get(sequenceId)
    if (!sequence) throw new Error('Sequence not found')

    const filePath = outputPath || path.join(this.sequenceDir, `${sequenceId}.json`)
    fs.writeFileSync(filePath, JSON.stringify(sequence, null, 2))
    return { filePath, sequenceId }
  }

  _cacheSequence(id, data) {
    if (this.sequenceCache.size > 100) {
      const first = this.sequenceCache.keys().next().value
      this.sequenceCache.delete(first)
    }
    this.sequenceCache.set(id, data)
  }

  destroy() {
    this.sequenceCache.clear()
  }
}

module.exports = { PreviewSequenceService }
