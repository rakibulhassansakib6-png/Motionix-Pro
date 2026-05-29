const ANIMATION_PATTERNS = {
  entrance: [
    { name: 'fade-in', properties: { opacity: [0, 1], duration: [0.3, 1.0], easing: 'ease-out' } },
    { name: 'slide-up', properties: { y: [50, 0], opacity: [0, 1], duration: [0.4, 0.8], easing: 'ease-out' } },
    { name: 'scale-in', properties: { scale: [0.8, 1], opacity: [0, 1], duration: [0.3, 0.6], easing: 'ease-out' } },
    { name: 'stagger-fade', properties: { opacity: [0, 1], stagger: [0.05, 0.15], duration: [0.3, 0.5], easing: 'ease-out' } },
    { name: 'reveal-left', properties: { clipPath: ['0% 100%'], duration: [0.5, 1.2], easing: 'ease-in-out' } },
    { name: 'zoom-blur', properties: { scale: [1.2, 1], blur: [10, 0], duration: [0.5, 1.0], easing: 'ease-out' } },
    { name: 'drop-in', properties: { y: [-30, 0], opacity: [0, 1], bounce: true, duration: [0.5, 0.8], easing: 'bounce' } }
  ],
  emphasis: [
    { name: 'pulse', properties: { scale: [1, 1.05, 1], duration: [0.2, 0.5], easing: 'ease-in-out', loop: false } },
    { name: 'glow', properties: { glowIntensity: [0, 1, 0], duration: [0.5, 1.5], easing: 'ease-in-out', loop: true } },
    { name: 'wiggle', properties: { rotation: [-5, 5], duration: [0.1, 0.3], easing: 'linear', loop: false } },
    { name: 'shake', properties: { x: [-3, 3], duration: [0.05, 0.1], easing: 'linear', loop: false, iterations: 3 } },
    { name: 'highlight', properties: { brightness: [1, 1.2, 1], duration: [0.3, 0.8], easing: 'ease-in-out' } }
  ],
  exit: [
    { name: 'fade-out', properties: { opacity: [1, 0], duration: [0.2, 0.6], easing: 'ease-in' } },
    { name: 'slide-down', properties: { y: [0, 50], opacity: [1, 0], duration: [0.3, 0.5], easing: 'ease-in' } },
    { name: 'scale-out', properties: { scale: [1, 0.8], opacity: [1, 0], duration: [0.2, 0.4], easing: 'ease-in' } }
  ],
  transition: [
    { name: 'cross-fade', properties: { opacity: [1, 0, 1], duration: [0.3, 0.8], easing: 'ease-in-out' } },
    { name: 'slide-cover', properties: { x: [0, -100], duration: [0.4, 0.7], easing: 'ease-in-out' } },
    { name: 'push', properties: { x: [0, -100, -100], secondX: [100, 0], duration: [0.4, 0.7], easing: 'ease-in-out' } },
    { name: 'morph', properties: { shapeTransform: true, duration: [0.5, 1.0], easing: 'ease-in-out' } },
    { name: 'radial-wipe', properties: { clipPath: ['circle(0%)', 'circle(100%)'], duration: [0.5, 1.2], easing: 'ease-in-out' } }
  ],
  continuous: [
    { name: 'floating', properties: { y: [0, -5, 0], duration: [2, 4], easing: 'ease-in-out', loop: true } },
    { name: 'breathing', properties: { scale: [1, 1.02, 1], duration: [3, 5], easing: 'ease-in-out', loop: true } },
    { name: 'drift', properties: { x: [0, 10, 0], rotation: [0, 2, 0], duration: [4, 8], easing: 'ease-in-out', loop: true } },
    { name: 'parallax-drift', properties: { x: [0, -20, 0], speed: 0.5, duration: [6, 12], easing: 'linear', loop: true } }
  ]
}

// HEURISTIC_SERVICE — deterministic pattern-matching system, NOT AI
class AnimationPatternInference {
  constructor() {
    this.patterns = ANIMATION_PATTERNS
    this.inferenceCache = new Map()
  }

  infer(context) {
    if (context.motionLanguage) {
      return this._inferFromMotionLanguage(context.motionLanguage, context)
    }
    if (context.styleProfile) {
      return this._inferFromStyleProfile(context.styleProfile, context)
    }
    if (context.description) {
      return this._inferFromDescription(context.description, context)
    }
    return this._defaultInference()
  }

  _inferFromMotionLanguage(motionLang, context) {
    const patterns = { entrance: [], emphasis: [], exit: [], transition: [], continuous: [] }
    const pacing = motionLang.properties?.pacing || 'moderate'
    const easing = motionLang.properties?.easing || 'ease-in-out'
    const transitions = motionLang.properties?.transitions || ['fade']

    patterns.entrance = this._selectEntrancePatterns(pacing, easing)
    patterns.emphasis = this._selectEmphasisPatterns(motionLang)
    patterns.exit = this._selectExitPatterns(pacing, easing)
    patterns.transition = this._selectTransitionPatterns(transitions)
    patterns.continuous = this._selectContinuousPatterns(motionLang)

    return {
      patterns,
      timing: this._inferTiming(pacing, easing),
      hierarchy: this._buildHierarchy(patterns),
      totalDuration: this._estimateTotalDuration(patterns),
      confidence: motionLang.confidence || 0.7,
      metadata: { source: 'motion-language', patternsCount: Object.values(patterns).flat().length }
    }
  }

  _inferFromStyleProfile(styleProfile, context) {
    const motionLang = {
      properties: {
        pacing: styleProfile.motionAffinity?.preferredPacing || 'moderate',
        easing: styleProfile.motionAffinity?.preferredEasing || 'ease-in-out',
        transitions: ['fade'],
        complexity: styleProfile.motionAffinity?.complexity || 'moderate'
      },
      confidence: styleProfile.confidence || 0.5
    }
    return this._inferFromMotionLanguage(motionLang, context)
  }

  _inferFromDescription(description, context) {
    const lower = description.toLowerCase()
    const patterns = { entrance: [], emphasis: [], exit: [], transition: [], continuous: [] }
    if (/fade/i.test(lower)) patterns.entrance.push(this._findPattern('entrance', 'fade-in'))
    if (/slide/i.test(lower)) patterns.entrance.push(this._findPattern('entrance', 'slide-up'))
    if (/scale|zoom/i.test(lower)) patterns.entrance.push(this._findPattern('entrance', 'scale-in'))
    if (/stagger|sequential/i.test(lower)) patterns.entrance.push(this._findPattern('entrance', 'stagger-fade'))
    if (/bounce|elastic/i.test(lower)) patterns.entrance.push(this._findPattern('entrance', 'drop-in'))
    if (/pulse|beat/i.test(lower)) patterns.emphasis.push(this._findPattern('emphasis', 'pulse'))
    if (/glow/i.test(lower)) patterns.emphasis.push(this._findPattern('emphasis', 'glow'))
    if (/shake|wiggle/i.test(lower)) patterns.emphasis.push(this._findPattern('emphasis', 'shake'))
    if (/float|hover/i.test(lower)) patterns.continuous.push(this._findPattern('continuous', 'floating'))
    if (/parallax/i.test(lower)) patterns.continuous.push(this._findPattern('continuous', 'parallax-drift'))
    if (patterns.entrance.length === 0) patterns.entrance.push(this._findPattern('entrance', 'fade-in'))
    if (patterns.transition.length === 0 && /cinematic|dissolve/i.test(lower)) {
      patterns.transition.push(this._findPattern('transition', 'cross-fade'))
    }
    return {
      patterns,
      timing: { entranceDelay: 0.2, elementStagger: 0.08, sceneDuration: 3.0 },
      hierarchy: this._buildHierarchy(patterns),
      totalDuration: this._estimateTotalDuration(patterns),
      confidence: 0.6,
      metadata: { source: 'description' }
    }
  }

  _selectEntrancePatterns(pacing, easing) {
    const map = {
      'slow': ['fade-in', 'slide-up'],
      'moderate': ['slide-up', 'scale-in', 'fade-in'],
      'dynamic': ['scale-in', 'stagger-fade', 'zoom-blur'],
      'rapid': ['drop-in', 'scale-in'],
      'cinematic': ['reveal-left', 'zoom-blur', 'fade-in']
    }
    const selected = map[pacing] || ['fade-in']
    return selected.slice(0, 2).map(name => this._findPattern('entrance', name)).filter(Boolean)
  }

  _selectEmphasisPatterns(motionLang) {
    const pacing = motionLang.properties?.pacing || 'moderate'
    const complexity = motionLang.properties?.complexity || 'moderate'
    const selected = ['pulse']
    if (complexity === 'complex' || pacing === 'cinematic') selected.push('glow')
    if (pacing === 'rapid' || pacing === 'dynamic') selected.push('shake')
    return selected.slice(0, 2).map(name => this._findPattern('emphasis', name)).filter(Boolean)
  }

  _selectExitPatterns(pacing, easing) {
    const map = {
      'slow': ['fade-out'],
      'moderate': ['fade-out', 'slide-down'],
      'dynamic': ['slide-down', 'scale-out'],
      'rapid': ['slide-down'],
      'cinematic': ['fade-out']
    }
    const selected = map[pacing] || ['fade-out']
    return selected.slice(0, 1).map(name => this._findPattern('exit', name)).filter(Boolean)
  }

  _selectTransitionPatterns(transitions) {
    const map = {
      'fade': 'cross-fade',
      'dissolve': 'cross-fade',
      'slide': 'slide-cover',
      'push': 'push',
      'morph': 'morph',
      'wipe': 'radial-wipe',
      'glitch': 'cross-fade'
    }
    const selected = transitions.slice(0, 2).map(t => map[t]).filter(Boolean)
    if (selected.length === 0) selected.push('cross-fade')
    return [...new Set(selected)].map(name => this._findPattern('transition', name)).filter(Boolean)
  }

  _selectContinuousPatterns(motionLang) {
    const pacing = motionLang.properties?.pacing || 'moderate'
    const camera = motionLang.properties?.camera || 'static'
    const selected = []
    if (camera !== 'static' || pacing === 'cinematic') selected.push('parallax-drift')
    selected.push('floating')
    return selected.slice(0, 2).map(name => this._findPattern('continuous', name)).filter(Boolean)
  }

  _findPattern(category, name) {
    const patterns = this.patterns[category]
    if (!patterns) return null
    const found = patterns.find(p => p.name === name)
    return found ? { ...found, category } : null
  }

  _inferTiming(pacing, easing) {
    const timingMap = {
      'slow': { entranceDelay: 0.3, elementStagger: 0.15, sceneDuration: 5.0, transitionDuration: 0.8 },
      'moderate': { entranceDelay: 0.15, elementStagger: 0.08, sceneDuration: 3.0, transitionDuration: 0.5 },
      'dynamic': { entranceDelay: 0.1, elementStagger: 0.05, sceneDuration: 2.0, transitionDuration: 0.4 },
      'rapid': { entranceDelay: 0.05, elementStagger: 0.03, sceneDuration: 1.5, transitionDuration: 0.3 },
      'cinematic': { entranceDelay: 0.4, elementStagger: 0.12, sceneDuration: 4.0, transitionDuration: 0.7 }
    }
    return timingMap[pacing] || timingMap['moderate']
  }

  _buildHierarchy(patterns) {
    const all = []
    for (const [category, pats] of Object.entries(patterns)) {
      for (const p of pats) {
        all.push({ category, name: p.name, order: this._categoryOrder(category) })
      }
    }
    all.sort((a, b) => a.order - b.order)
    return all
  }

  _categoryOrder(category) {
    const order = { entrance: 0, emphasis: 1, transition: 2, continuous: 3, exit: 4 }
    return order[category] || 99
  }

  _estimateTotalDuration(patterns) {
    let total = 0
    for (const [, pats] of Object.entries(patterns)) {
      for (const p of pats) {
        const maxDuration = p.properties?.duration ? p.properties.duration[1] || p.properties.duration[0] : 0.5
        total += maxDuration
      }
    }
    return total
  }

  _defaultInference() {
    return {
      patterns: {
        entrance: [this._findPattern('entrance', 'fade-in')],
        emphasis: [this._findPattern('emphasis', 'pulse')],
        exit: [this._findPattern('exit', 'fade-out')],
        transition: [this._findPattern('transition', 'cross-fade')],
        continuous: [this._findPattern('continuous', 'floating')]
      },
      timing: { entranceDelay: 0.2, elementStagger: 0.08, sceneDuration: 3.0, transitionDuration: 0.5 },
      hierarchy: [],
      totalDuration: 2.0,
      confidence: 0.4,
      metadata: { source: 'default' }
    }
  }

  getPatternLibrary() {
    return { ...this.patterns }
  }

  registerPattern(category, pattern) {
    if (!this.patterns[category]) this.patterns[category] = []
    this.patterns[category].push(pattern)
  }

  destroy() {
    this.inferenceCache.clear()
  }
}

module.exports = { AnimationPatternInference, ANIMATION_PATTERNS }
