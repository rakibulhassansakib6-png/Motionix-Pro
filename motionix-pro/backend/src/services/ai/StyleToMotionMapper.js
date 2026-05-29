const STYLE_MOTION_MAP = {
  'minimal': { pacing: 'slow', easing: 'ease-out', transitions: ['fade'], camera: 'smooth-pan', layering: 'flat', complexity: 'simple', sequencing: 'sequential', motionSignature: 'subtle-elegant' },
  'luxury': { pacing: 'cinematic', easing: 'smooth-premium', transitions: ['cross-fade', 'dissolve'], camera: 'cinematic-dolly', layering: 'parallax-depth', complexity: 'moderate', sequencing: 'staggered', motionSignature: 'premium-smooth' },
  'futuristic': { pacing: 'dynamic', easing: 'ease-out', transitions: ['glitch', 'zoom', 'push'], camera: 'dynamic-orbit', layering: '3d-space', complexity: 'complex', sequencing: 'orchestrated', motionSignature: 'tech-forward' },
  'organic': { pacing: 'moderate', easing: 'ease-in-out', transitions: ['morph', 'dissolve'], camera: 'floating', layering: 'multi-plane', complexity: 'moderate', sequencing: 'wave', motionSignature: 'fluid-natural' },
  'dark': { pacing: 'cinematic', easing: 'ease-in-out', transitions: ['cross-fade', 'radial-wipe'], camera: 'cinematic-dolly', layering: 'parallax-depth', complexity: 'moderate', sequencing: 'staggered', motionSignature: 'moody-cinematic' },
  'playful': { pacing: 'rapid', easing: 'bounce', transitions: ['slide', 'zoom', 'drop'], camera: 'handheld', layering: '2.5d', complexity: 'simple', sequencing: 'cascade', motionSignature: 'bouncy-whimsical' },
  'brutalist': { pacing: 'rapid', easing: 'linear', transitions: ['cut', 'push'], camera: 'static', layering: 'flat', complexity: 'simple', sequencing: 'simultaneous', motionSignature: 'bold-direct' },
  'vintage': { pacing: 'slow', easing: 'ease-in-out', transitions: ['dissolve', 'fade'], camera: 'smooth-pan', layering: 'flat', complexity: 'moderate', sequencing: 'sequential', motionSignature: 'nostalgic-warm' },
  'corporate': { pacing: 'moderate', easing: 'ease-out', transitions: ['cut', 'fade'], camera: 'smooth-pan', layering: 'flat', complexity: 'simple', sequencing: 'sequential', motionSignature: 'professional-clean' },
  'futuristic-tech': { pacing: 'dynamic', easing: 'ease-out', transitions: ['glitch', 'zoom', '3d-flip'], camera: 'dynamic-orbit', layering: '3d-space', complexity: 'complex', sequencing: 'orchestrated', motionSignature: 'tech-innovative' },
  'contemporary': { pacing: 'moderate', easing: 'ease-in-out', transitions: ['fade', 'cross-fade'], camera: 'smooth-pan', layering: '2.5d', complexity: 'moderate', sequencing: 'staggered', motionSignature: 'modern-balanced' }
}

const STYLE_DIMENSION_MAP = {
  complexity: { simple: 0.2, moderate: 0.5, complex: 0.8 },
  pacing: { slow: 0.3, moderate: 0.5, dynamic: 0.7, rapid: 0.85, cinematic: 0.6 },
  depth: { flat: 0.1, '2.5d': 0.4, 'parallax-depth': 0.6, 'multi-plane': 0.7, '3d-space': 0.85 }
}

// HEURISTIC_SERVICE — deterministic static-map system, NOT AI
class StyleToMotionMapper {
  constructor() {
    this.styleMotionMap = STYLE_MOTION_MAP
    this.dimensionMap = STYLE_DIMENSION_MAP
    this.mappingCache = new Map()
    this.motionTemplates = new Map()
    this._registerTemplates()
  }

  _registerTemplates() {
    this.registerMotionTemplate('cinematic-intro', {
      description: 'Cinematic opening with slow reveals and depth',
      patterns: { entrance: ['zoom-blur', 'reveal-left'], transition: ['cross-fade'], continuous: ['parallax-drift'] },
      timing: { entranceDelay: 0.4, elementStagger: 0.12, sceneDuration: 4.0 }
    })
    this.registerMotionTemplate('product-showcase', {
      description: 'Clean product reveal with precise motion',
      patterns: { entrance: ['slide-up', 'scale-in'], emphasis: ['pulse'], transition: ['fade'] },
      timing: { entranceDelay: 0.2, elementStagger: 0.08, sceneDuration: 2.5 }
    })
    this.registerMotionTemplate('energetic-reveal', {
      description: 'Fast-paced energetic reveal with dynamic motion',
      patterns: { entrance: ['drop-in', 'stagger-fade'], emphasis: ['shake', 'wiggle'], transition: ['push', 'slide-cover'] },
      timing: { entranceDelay: 0.05, elementStagger: 0.03, sceneDuration: 1.5 }
    })
    this.registerMotionTemplate('elegant-presentation', {
      description: 'Smooth elegant presentation with premium feel',
      patterns: { entrance: ['fade-in', 'slide-up'], emphasis: ['pulse'], transition: ['cross-fade'], continuous: ['floating'] },
      timing: { entranceDelay: 0.3, elementStagger: 0.1, sceneDuration: 3.5 }
    })
  }

  map(styleInput) {
    if (typeof styleInput === 'string') {
      return this._mapFromStyleName(styleInput)
    }
    if (styleInput.primary) {
      return this._mapFromStyleProfile(styleInput)
    }
    if (styleInput.styleAnalysis) {
      return this._mapFromAnalysis(styleInput.styleAnalysis)
    }
    return this._mapFromStyleName('contemporary')
  }

  _mapFromStyleName(styleName) {
    const lower = styleName.toLowerCase()
    const exactMatch = this.styleMotionMap[lower]
    if (exactMatch) return this._buildMapping(styleName, exactMatch)

    for (const [style, mapping] of Object.entries(this.styleMotionMap)) {
      if (lower.includes(style)) return this._buildMapping(style, mapping)
    }
    return this._buildMapping('contemporary', this.styleMotionMap['contemporary'])
  }

  _mapFromStyleProfile(profile) {
    const primary = profile.primary || 'contemporary'
    const baseMapping = this.styleMotionMap[primary] || this.styleMotionMap['contemporary']
    const mapping = { ...baseMapping }

    if (profile.motionAffinity) {
      if (profile.motionAffinity.preferredPacing) mapping.pacing = profile.motionAffinity.preferredPacing
      if (profile.motionAffinity.preferredEasing) mapping.easing = profile.motionAffinity.preferredEasing
      if (profile.motionAffinity.animationPotential) mapping.animationPotential = profile.motionAffinity.animationPotential
    }
    if (profile.dimensions) {
      mapping.styleDimensions = {
        complexity: this._quantifyDimension(profile.dimensions.complexity, 'complexity'),
        energy: this._quantifyDimension(profile.dimensions.contrast, 'pacing'),
        depth: this._quantifyDimension(profile.dimensions.depth, 'depth')
      }
    }
    return this._buildMapping(primary, mapping, { fromProfile: true, confidence: profile.confidence || 0.6 })
  }

  _mapFromAnalysis(analysis) {
    const styleName = analysis.primary || 'contemporary'
    return this._mapFromStyleName(styleName)
  }

  _buildMapping(styleName, mapping, metadata = {}) {
    const motionProfile = {
      style: styleName,
      motionSignature: mapping.motionSignature || 'custom',
      pacing: { primary: mapping.pacing, description: this._describePacing(mapping.pacing) },
      easing: { primary: mapping.easing, description: this._describeEasing(mapping.easing) },
      transitions: mapping.transitions.map(t => ({ type: t, duration: this._transitionDuration(t) })),
      camera: { movement: mapping.camera, description: this._describeCamera(mapping.camera) },
      layering: { depth: mapping.layering, description: this._describeLayering(mapping.layering) },
      complexity: mapping.complexity,
      sequencing: mapping.sequencing,
      animationPrinciples: this._principlesForStyle(styleName),
      recommendedTemplate: this._recommendTemplate(mapping),
      temporalProfile: this._buildTemporalProfile(mapping),
      spatialProfile: this._buildSpatialProfile(mapping)
    }

    return {
      motionProfile,
      alternatives: this._generateAlternatives(styleName, mapping),
      timing: this._deriveTiming(mapping),
      confidence: metadata.confidence || 0.75,
      metadata: {
        source: metadata.fromProfile ? 'style-profile' : 'style-name',
        mappedAt: Date.now(),
        ...metadata
      }
    }
  }

  _describePacing(pacing) {
    const desc = {
      'slow': 'Deliberate, measured movement with generous timing',
      'moderate': 'Balanced, natural pacing with comfortable rhythm',
      'dynamic': 'Energetic, engaging movement with varied tempo',
      'rapid': 'Fast, snappy movement with quick succession',
      'cinematic': 'Film-inspired pacing with dramatic timing and pauses'
    }
    return desc[pacing] || 'Balanced moderate pacing'
  }

  _describeEasing(easing) {
    const desc = {
      'ease-out': 'Smooth deceleration for natural-feeling stops',
      'ease-in-out': 'Gradual acceleration and deceleration for organic motion',
      'ease-in': 'Gradual acceleration for impactful entrances',
      'smooth-premium': 'Ultra-smooth, premium feel with refined curves',
      'bounce': 'Playful overshoot with elastic return',
      'linear': 'Constant velocity for mechanical or technical feel'
    }
    return desc[easing] || 'Smooth ease-in-out'
  }

  _describeCamera(camera) {
    const desc = {
      'smooth-pan': 'Gentle horizontal or vertical camera movement',
      'cinematic-dolly': 'Professional dolly movement for cinematic depth',
      'dynamic-orbit': 'Dynamic orbiting camera for 360-degree interest',
      'floating': 'Weightless, floating camera movement',
      'handheld': 'Subtle handheld feel for intimate authenticity',
      'static': 'Fixed camera position for stability',
      'parallax': 'Multi-plane parallax movement for depth illusion'
    }
    return desc[camera] || 'Smooth controlled camera movement'
  }

  _describeLayering(layering) {
    const desc = {
      'flat': 'Single-layer 2D composition',
      '2.5d': 'Pseudo-3D with depth separation between layers',
      'parallax-depth': 'Multi-layer parallax for rich depth illusion',
      'multi-plane': 'Multiple depth planes with independent movement',
      '3d-space': 'True 3D spatial composition with depth'
    }
    return desc[layering] || 'Standard 2.5D layering'
  }

  _transitionDuration(type) {
    const durations = {
      'fade': 0.4, 'cross-fade': 0.6, 'dissolve': 0.5,
      'slide': 0.4, 'push': 0.5, 'zoom': 0.5,
      'glitch': 0.2, 'morph': 0.7, 'radial-wipe': 0.6,
      'drop': 0.4, 'cut': 0.1, '3d-flip': 0.6
    }
    return durations[type] || 0.4
  }

  _principlesForStyle(style) {
    const base = ['easing', 'timing', 'anticipation']
    const styleSpecific = {
      'minimal': ['subtlety', 'restraint', 'whitespace'],
      'luxury': ['exaggeration', 'appeal', 'refinement'],
      'futuristic': ['staging', 'exaggeration', 'secondary-action'],
      'organic': ['arcs', 'follow-through', 'secondary-action'],
      'playful': ['squash-stretch', 'exaggeration', 'appeal'],
      'dark': ['staging', 'timing', 'atmosphere']
    }
    const specific = styleSpecific[style] || ['balance', 'timing']
    return [...new Set([...base, ...specific])]
  }

  _recommendTemplate(mapping) {
    const templates = this.motionTemplates
    const scores = []
    for (const [name, tmpl] of templates) {
      let score = 0
      const tmplPacing = tmpl.timing.entranceDelay
      const mapPacing = this._pacingToDelay(mapping.pacing)
      score += 1 - Math.abs(tmplPacing - mapPacing)
      if (tmpl.description.includes(mapping.motionSignature?.split('-')[0] || '')) score += 0.3
      scores.push({ name, score, template: tmpl })
    }
    scores.sort((a, b) => b.score - a.score)
    return scores[0] ? scores[0].name : 'elegant-presentation'
  }

  _buildTemporalProfile(mapping) {
    const delays = {
      slow: 0.3, moderate: 0.15, dynamic: 0.1, rapid: 0.05, cinematic: 0.4
    }
    const durations = {
      slow: 4.0, moderate: 2.5, dynamic: 1.8, rapid: 1.2, cinematic: 3.5
    }
    const elementDelay = delays[mapping.pacing] || 0.2
    const baseDuration = durations[mapping.pacing] || 2.5
    return {
      baseDuration,
      elementStagger: elementDelay * 0.5,
      sectionBreak: baseDuration * 0.3,
      transitionOverlap: this._transitionDuration(mapping.transitions[0]) * 0.3
    }
  }

  _buildSpatialProfile(mapping) {
    return {
      depthLayers: this._layeringDepth(mapping.layering),
      cameraMotion: mapping.camera !== 'static',
      parallaxIntensity: this._parallaxIntensity(mapping.layering),
      dimensionSupport: mapping.layering === '3d-space' ? 'full-3d' : mapping.layering === 'flat' ? '2d' : '2.5d'
    }
  }

  _layeringDepth(layering) {
    const depths = { flat: 1, '2.5d': 2, 'parallax-depth': 3, 'multi-plane': 4, '3d-space': 5 }
    return depths[layering] || 2
  }

  _parallaxIntensity(layering) {
    const intensities = { flat: 0, '2.5d': 0.3, 'parallax-depth': 0.6, 'multi-plane': 0.7, '3d-space': 0.9 }
    return intensities[layering] || 0.3
  }

  _deriveTiming(mapping) {
    const timing = {
      entranceDelay: this._pacingToDelay(mapping.pacing),
      elementStagger: this._pacingToDelay(mapping.pacing) * 0.5,
      sceneDuration: this._pacingToDuration(mapping.pacing),
      transitionDuration: this._transitionDuration(mapping.transitions[0])
    }
    if (mapping.complexity === 'complex') timing.sceneDuration *= 1.5
    if (mapping.complexity === 'simple') timing.sceneDuration *= 0.7
    return timing
  }

  _pacingToDelay(pacing) {
    const map = { slow: 0.3, moderate: 0.15, dynamic: 0.1, rapid: 0.05, cinematic: 0.4 }
    return map[pacing] || 0.15
  }

  _pacingToDuration(pacing) {
    const map = { slow: 4.0, moderate: 2.5, dynamic: 1.8, rapid: 1.2, cinematic: 3.5 }
    return map[pacing] || 2.5
  }

  _quantifyDimension(value, dimension) {
    if (typeof value === 'number') return value
    const dimensionMap = this.dimensionMap[dimension]
    if (!dimensionMap) return 0.5
    return dimensionMap[value] || 0.5
  }

  _generateAlternatives(styleName, baseMapping) {
    const alternatives = []
    const altMap = {
      'minimal': ['contemporary', 'corporate'],
      'luxury': ['minimal', 'dark'],
      'futuristic': ['contemporary', 'dark'],
      'organic': ['contemporary', 'minimal'],
      'playful': ['energetic', 'colorful'],
      'dark': ['cinematic', 'moody'],
      'corporate': ['minimal', 'professional']
    }
    const alts = altMap[styleName] || ['contemporary']
    for (const alt of alts) {
      const altMapping = this.styleMotionMap[alt]
      if (altMapping) {
        alternatives.push({
          style: alt,
          motionSignature: altMapping.motionSignature,
          keyDifference: `More ${altMapping.pacing} pacing with ${altMapping.easing} easing`
        })
      }
    }
    return alternatives
  }

  registerMotionTemplate(name, template) {
    this.motionTemplates.set(name, template)
  }

  getStyleMotionMap() {
    return { ...this.styleMotionMap }
  }

  getMotionTemplates() {
    const result = {}
    for (const [name, tmpl] of this.motionTemplates) {
      result[name] = tmpl
    }
    return result
  }

  destroy() {
    this.mappingCache.clear()
    this.motionTemplates.clear()
  }
}

module.exports = { StyleToMotionMapper, STYLE_MOTION_MAP, STYLE_DIMENSION_MAP }
