const MOTION_BLOCKS = {
  entrance: {
    'fade-in': { opacity: [0, 1], duration: 0.5, easing: 'ease-out' },
    'slide-up': { y: [50, 0], opacity: [0, 1], duration: 0.6, easing: 'ease-out' },
    'slide-left': { x: [100, 0], opacity: [0, 1], duration: 0.5, easing: 'ease-out' },
    'scale-in': { scale: [0, 1], opacity: [0, 1], duration: 0.4, easing: 'ease-out-back' },
    'zoom-blur': { scale: [1.2, 1], blur: [10, 0], duration: 0.7, easing: 'ease-out' },
    'drop-in': { y: [-30, 0], opacity: [0, 1], duration: 0.5, easing: 'bounce-out' },
    'stagger': { opacity: [0, 1], delay: 0.08, duration: 0.4, easing: 'ease-out' },
    'wipe-left': { clipLeft: [100, 0], duration: 0.6, easing: 'ease-in-out' },
    'reveal-up': { clipTop: [100, 0], duration: 0.7, easing: 'ease-in-out' }
  },
  emphasis: {
    'pulse': { scale: [1, 1.05, 1], duration: 0.3, easing: 'ease-in-out' },
    'glow': { glow: [0, 1, 0], duration: 0.8, easing: 'ease-in-out', loop: true },
    'shake': { x: [-5, 5, -3, 3, 0], duration: 0.3, easing: 'linear' },
    'wiggle': { rotation: [-5, 5, -3, 3, 0], duration: 0.4, easing: 'linear' },
    'bounce': { y: [0, -10, 0], scale: [1, 1.02, 1], duration: 0.4, easing: 'bounce-out' },
    'highlight': { brightness: [100, 120, 100], duration: 0.6, easing: 'ease-in-out' }
  },
  exit: {
    'fade-out': { opacity: [1, 0], duration: 0.4, easing: 'ease-in' },
    'slide-down': { y: [0, 50], opacity: [1, 0], duration: 0.4, easing: 'ease-in' },
    'scale-out': { scale: [1, 0.8], opacity: [1, 0], duration: 0.3, easing: 'ease-in' },
    'zoom-out': { scale: [1, 1.5], opacity: [1, 0], blur: [0, 5], duration: 0.5, easing: 'ease-in' }
  },
  transition: {
    'cross-fade': { opacity: [1, 0, 1], duration: 0.5, easing: 'ease-in-out' },
    'slide-cover': { x: [0, -100], duration: 0.5, easing: 'ease-in-out' },
    'push': { x: [0, -100], secondX: [100, 0], duration: 0.5, easing: 'ease-in-out' },
    'wipe': { clipRight: [0, 100], duration: 0.6, easing: 'ease-in-out' },
    'zoom-transition': { scale: [1, 1.5, 1], duration: 0.6, easing: 'ease-in-out' },
    'morph': { morph: [0, 1], duration: 0.7, easing: 'ease-in-out' }
  },
  continuous: {
    'floating': { y: [0, -5, 0], duration: 3.0, easing: 'ease-in-out', loop: true },
    'breathing': { scale: [1, 1.02, 1], duration: 4.0, easing: 'ease-in-out', loop: true },
    'drift': { x: [0, 10, 0], rotation: [0, 1, 0], duration: 5.0, easing: 'ease-in-out', loop: true },
    'parallax': { x: [0, -30, 0], speed: 0.5, duration: 8.0, easing: 'linear', loop: true },
    'rotation': { rotation: [0, 360], duration: 6.0, easing: 'linear', loop: true }
  }
}

class ProceduralMotionPreparation {
  constructor() {
    this.motionBlocks = MOTION_BLOCKS
    this.procedures = new Map()
  }

  prepare(motionProfile) {
    const procedureId = 'motion_proc_' + Date.now()

    const entranceBlocks = this._selectBlocks('entrance', motionProfile)
    const emphasisBlocks = this._selectBlocks('emphasis', motionProfile)
    const exitBlocks = this._selectBlocks('exit', motionProfile)
    const transitionBlocks = this._selectBlocks('transition', motionProfile)
    const continuousBlocks = this._selectBlocks('continuous', motionProfile)

    const timeline = this._buildTimeline(entranceBlocks, emphasisBlocks, exitBlocks, transitionBlocks, continuousBlocks, motionProfile)
    const easingMap = this._buildEasingMap(timeline, motionProfile)
    const parameterOverrides = this._buildParameterOverrides(motionProfile)

    const procedure = {
      id: procedureId,
      blocks: {
        entrance: entranceBlocks,
        emphasis: emphasisBlocks,
        exit: exitBlocks,
        transition: transitionBlocks,
        continuous: continuousBlocks
      },
      timeline,
      easing: easingMap,
      parameterOverrides,
      totalDuration: timeline.reduce((sum, t) => sum + t.duration, 0),
      blockCount: entranceBlocks.length + emphasisBlocks.length + exitBlocks.length + transitionBlocks.length + continuousBlocks.length,
      metadata: {
        generatedAt: Date.now(),
        profile: motionProfile.style || 'custom',
        complexity: motionProfile.complexity || 'moderate'
      }
    }

    this.procedures.set(procedureId, procedure)
    return procedure
  }

  prepareFromStyle(styleProfile) {
    const motionProfile = {
      style: styleProfile.primary || 'contemporary',
      pacing: styleProfile.motionAffinity?.preferredPacing || 'moderate',
      easing: styleProfile.motionAffinity?.preferredEasing || 'ease-in-out',
      complexity: styleProfile.motionAffinity?.complexity || 'moderate',
      animationPotential: styleProfile.motionAffinity?.animationPotential || 0.5
    }
    return this.prepare(motionProfile)
  }

  _selectBlocks(category, motionProfile) {
    const blocks = this.motionBlocks[category]
    if (!blocks) return []
    const pacing = motionProfile.pacing || 'moderate'
    const complexity = motionProfile.complexity || 'moderate'
    const priorityMap = {
      'slow': { 'entrance': ['fade-in', 'slide-up'], 'emphasis': ['glow', 'pulse'], 'exit': ['fade-out'], 'transition': ['cross-fade'], 'continuous': ['floating', 'breathing'] },
      'moderate': { 'entrance': ['slide-up', 'scale-in', 'fade-in'], 'emphasis': ['pulse', 'highlight'], 'exit': ['fade-out', 'slide-down'], 'transition': ['cross-fade', 'wipe'], 'continuous': ['drift', 'floating'] },
      'dynamic': { 'entrance': ['scale-in', 'stagger', 'zoom-blur'], 'emphasis': ['shake', 'bounce', 'pulse'], 'exit': ['slide-down', 'scale-out'], 'transition': ['push', 'slide-cover', 'zoom-transition'], 'continuous': ['parallax', 'rotation'] },
      'rapid': { 'entrance': ['drop-in', 'scale-in'], 'emphasis': ['shake', 'wiggle'], 'exit': ['scale-out', 'zoom-out'], 'transition': ['push', 'wipe'], 'continuous': ['rotation', 'drift'] },
      'cinematic': { 'entrance': ['zoom-blur', 'reveal-up', 'fade-in', 'wipe-left'], 'emphasis': ['glow', 'pulse'], 'exit': ['fade-out', 'zoom-out'], 'transition': ['cross-fade', 'morph', 'wipe'], 'continuous': ['parallax', 'floating'] }
    }
    const priority = priorityMap[pacing] || priorityMap['moderate']
    const preferred = priority[category] || Object.keys(blocks).slice(0, 2)
    const count = complexity === 'complex' ? 3 : complexity === 'simple' ? 1 : 2
    return preferred.slice(0, count).map(name => ({
      name,
      properties: { ...blocks[name] },
      category
    }))
  }

  _buildTimeline(entrance, emphasis, exit, transition, continuous, motionProfile) {
    const timeline = []
    const pacing = motionProfile.pacing || 'moderate'
    const baseDuration = { slow: 1.0, moderate: 0.6, dynamic: 0.4, rapid: 0.25, cinematic: 0.8 }
    const duration = baseDuration[pacing] || 0.6
    let currentTime = 0
    for (const block of entrance) {
      timeline.push({ block: block.name, category: 'entrance', startTime: currentTime, duration: duration * 1.2, properties: block.properties })
      currentTime += duration * 1.4
    }
    for (const block of emphasis) {
      timeline.push({ block: block.name, category: 'emphasis', startTime: currentTime, duration: block.properties.duration || 0.4, properties: block.properties })
      currentTime += 0.2
    }
    for (const block of transition) {
      timeline.push({ block: block.name, category: 'transition', startTime: currentTime, duration: duration * 0.8, properties: block.properties })
      currentTime += duration
    }
    for (const block of continuous) {
      timeline.push({ block: block.name, category: 'continuous', startTime: 0, duration: block.properties.duration || 3.0, properties: block.properties, parallel: true })
    }
    for (const block of exit) {
      const exitStart = currentTime + 0.5
      timeline.push({ block: block.name, category: 'exit', startTime: exitStart, duration: duration * 0.8, properties: block.properties })
      currentTime = exitStart + duration
    }
    return timeline
  }

  _buildEasingMap(timeline, motionProfile) {
    const preferredEasing = motionProfile.easing || 'ease-in-out'
    const easingMap = {}
    for (const entry of timeline) {
      easingMap[entry.block] = preferredEasing
    }
    return easingMap
  }

  _buildParameterOverrides(motionProfile) {
    const overrides = {}
    if (motionProfile.intensity) {
      overrides.scaleMultiplier = 0.5 + motionProfile.intensity * 0.5
      overrides.opacityRange = motionProfile.intensity > 0.7 ? [0, 1] : [0.3, 1]
    }
    return overrides
  }

  getMotionBlocks() {
    return { ...this.motionBlocks }
  }

  getProcedure(procedureId) {
    return this.procedures.get(procedureId) || null
  }

  registerBlock(category, name, properties) {
    if (!this.motionBlocks[category]) this.motionBlocks[category] = {}
    this.motionBlocks[category][name] = properties
  }

  destroy() {
    this.procedures.clear()
  }
}

module.exports = { ProceduralMotionPreparation, MOTION_BLOCKS }
