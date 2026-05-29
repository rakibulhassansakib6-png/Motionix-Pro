const MOTION_VOCABULARY = {
  pacing: ['static', 'slow', 'moderate', 'dynamic', 'rapid', 'cinematic'],
  easing: ['linear', 'ease-in', 'ease-out', 'ease-in-out', 'bounce', 'elastic', 'spring', 'smooth-premium', 'cinematic'],
  transitions: ['cut', 'fade', 'dissolve', 'slide', 'push', 'wipe', 'zoom', 'morph', 'glitch', '3d-flip', 'radial-wipe'],
  camera: ['static', 'pan', 'tilt', 'dolly', 'track', 'crane', 'orbit', 'parallax', 'handheld', 'cinematic-dolly'],
  layering: ['flat', '2.5d', 'parallax-depth', '3d-space', 'multi-plane'],
  sequencing: ['simultaneous', 'staggered', 'sequential', 'wave', 'cascade', 'orchestrated']
}

const MOTION_LANGUAGE_PATTERNS = [
  { keyword: 'smooth', tokens: [{ type: 'pacing', value: 'moderate' }, { type: 'easing', value: 'smooth-premium' }] },
  { keyword: 'cinematic', tokens: [{ type: 'pacing', value: 'cinematic' }, { type: 'camera', value: 'cinematic-dolly' }, { type: 'easing', value: 'cinematic' }] },
  { keyword: 'bouncy', tokens: [{ type: 'easing', value: 'bounce' }, { type: 'pacing', value: 'dynamic' }] },
  { keyword: 'snappy', tokens: [{ type: 'pacing', value: 'rapid' }, { type: 'easing', value: 'ease-out' }] },
  { keyword: 'fluid', tokens: [{ type: 'easing', value: 'smooth-premium' }, { type: 'pacing', value: 'moderate' }] },
  { keyword: 'dramatic', tokens: [{ type: 'pacing', value: 'cinematic' }, { type: 'camera', value: 'cinematic-dolly' }, { type: 'easing', value: 'ease-in-out' }] },
  { keyword: 'energetic', tokens: [{ type: 'pacing', value: 'rapid' }, { type: 'sequencing', value: 'staggered' }] },
  { keyword: 'graceful', tokens: [{ type: 'pacing', value: 'slow' }, { type: 'easing', value: 'ease-in-out' }, { type: 'camera', value: 'smooth-pan' }] },
  { keyword: 'chaotic', tokens: [{ type: 'pacing', value: 'rapid' }, { type: 'sequencing', value: 'simultaneous' }, { type: 'transitions', value: 'glitch' }] }
]

class MotionLanguagePreparation {
  constructor() {
    this.vocabulary = MOTION_VOCABULARY
    this.patterns = MOTION_LANGUAGE_PATTERNS
    this.preparedSessions = new Map()
  }

  prepare(input) {
    if (typeof input === 'string') {
      return this._prepareFromDescription(input)
    }
    if (input.styleProfile) {
      return this._prepareFromStyle(input.styleProfile, input.additionalContext)
    }
    if (input.references) {
      return this._prepareFromReferences(input.references, input.styleProfile)
    }
    return this._defaultMotionLanguage()
  }

  _prepareFromDescription(description) {
    const lower = description.toLowerCase()
    const tokens = this._tokenizeMotionDescription(lower)
    const properties = this._inferMotionProperties(tokens)
    const language = this._buildMotionLanguage(properties)
    const vocabulary = this._extractVocabulary(language)
    const constraints = this._extractConstraints(lower)
    const confidence = this._calculateConfidence(tokens)

    return {
      description: language.description,
      properties,
      vocabulary,
      constraints,
      structuredSummary: this._generateSummary(properties, vocabulary, constraints),
      confidence,
      preparedAt: Date.now()
    }
  }

  _prepareFromStyle(styleProfile, additionalContext) {
    const motionAffinity = styleProfile.motionAffinity || {}
    const primary = styleProfile.primary || 'contemporary'
    const styleMotionMap = {
      'minimal': { pacing: 'slow', easing: 'ease-out', transitions: ['fade'], complexity: 'simple' },
      'luxury': { pacing: 'cinematic', easing: 'smooth-premium', transitions: ['fade', 'dissolve'], complexity: 'moderate' },
      'organic': { pacing: 'moderate', easing: 'ease-in-out', transitions: ['morph', 'dissolve'], complexity: 'moderate' },
      'futuristic': { pacing: 'dynamic', easing: 'ease-out', transitions: ['glitch', 'zoom', '3d-flip'], complexity: 'complex' },
      'dark': { pacing: 'cinematic', easing: 'ease-in-out', transitions: ['fade', 'wipe'], complexity: 'moderate' },
      'playful': { pacing: 'rapid', easing: 'bounce', transitions: ['slide', 'zoom'], complexity: 'simple' },
      'brutalist': { pacing: 'rapid', easing: 'linear', transitions: ['cut', 'push'], complexity: 'simple' },
      'vintage': { pacing: 'slow', easing: 'ease-in-out', transitions: ['dissolve', 'fade'], complexity: 'moderate' },
      'corporate': { pacing: 'moderate', easing: 'ease-out', transitions: ['cut', 'fade'], complexity: 'simple' }
    }
    const mapped = styleMotionMap[primary] || { pacing: 'moderate', easing: 'ease-in-out', transitions: ['fade'], complexity: 'moderate' }
    const properties = {
      pacing: motionAffinity.preferredPacing || mapped.pacing,
      easing: motionAffinity.preferredEasing || mapped.easing,
      transitions: mapped.transitions,
      camera: this._mapCameraToStyle(primary),
      layering: this._mapLayeringToStyle(primary),
      sequencing: 'staggered',
      complexity: motionAffinity.complexity || mapped.complexity
    }
    const language = this._buildMotionLanguage(properties)

    return {
      description: language.description,
      properties,
      vocabulary: this._extractVocabulary(language),
      constraints: additionalContext?.constraints || [],
      structuredSummary: this._generateSummary(properties, language.vocabulary || [], []),
      confidence: styleProfile.confidence || 0.6,
      preparedAt: Date.now()
    }
  }

  _prepareFromReferences(references, styleProfile) {
    const motionDescriptors = references
      .filter(r => r.motion || r.type === 'motion')
      .map(r => r.motion?.motionType || r.type || '')
      .filter(Boolean)
    const combinedDescription = motionDescriptors.join(' ')
    const base = styleProfile
      ? this._prepareFromStyle(styleProfile)
      : this._prepareFromDescription(combinedDescription)
    if (motionDescriptors.length > 0) {
      base.properties.inferredFromRefs = motionDescriptors
      base.confidence = Math.min(base.confidence + 0.1, 1.0)
    }
    return base
  }

  _tokenizeMotionDescription(text) {
    const tokens = []
    for (const pattern of this.patterns) {
      const regex = new RegExp(pattern.keyword, 'i')
      if (regex.test(text)) {
        tokens.push(...pattern.tokens)
      }
    }
    for (const [category, values] of Object.entries(this.vocabulary)) {
      for (const value of values) {
        if (text.includes(value)) {
          tokens.push({ type: category, value, direct: true })
        }
      }
    }
    return tokens
  }

  _inferMotionProperties(tokens) {
    const properties = {
      pacing: this._mostFrequentValue(tokens, 'pacing') || 'moderate',
      easing: this._mostFrequentValue(tokens, 'easing') || 'ease-in-out',
      transitions: this._collectValues(tokens, 'transitions'),
      camera: this._mostFrequentValue(tokens, 'camera') || 'static',
      layering: this._mostFrequentValue(tokens, 'layering') || 'flat',
      sequencing: this._mostFrequentValue(tokens, 'sequencing') || 'staggered'
    }
    if (properties.transitions.length === 0) properties.transitions = ['fade']
    return properties
  }

  _mostFrequentValue(tokens, type) {
    const matches = tokens.filter(t => t.type === type)
    if (matches.length === 0) return null
    const freq = {}
    matches.forEach(m => { freq[m.value] = (freq[m.value] || 0) + 1 })
    return Object.entries(freq).sort((a, b) => b[1] - a[1])[0][0]
  }

  _collectValues(tokens, type) {
    return [...new Set(tokens.filter(t => t.type === type).map(t => t.value))]
  }

  _buildMotionLanguage(properties) {
    const descriptionParts = []
    descriptionParts.push(`Motion pacing: ${properties.pacing}`)
    descriptionParts.push(`Easing style: ${properties.easing}`)
    if (properties.transitions.length > 0) descriptionParts.push(`Transitions: ${properties.transitions.join(', ')}`)
    descriptionParts.push(`Camera movement: ${properties.camera}`)
    descriptionParts.push(`Depth layering: ${properties.layering}`)
    descriptionParts.push(`Sequence pattern: ${properties.sequencing}`)
    const naturalDesc = this._naturalLanguageDescription(properties)
    return { description: descriptionParts.join('\n'), naturalDescription: naturalDesc, vocabulary: this._extractVocabulary({ properties }) }
  }

  _naturalLanguageDescription(properties) {
    const parts = []
    const pacingDesc = { static: 'no movement', slow: 'slow, graceful movement', moderate: 'balanced, natural movement', dynamic: 'energetic, lively movement', rapid: 'fast, snappy movement', cinematic: 'cinematic, film-like movement' }
    parts.push(`The animation features ${pacingDesc[properties.pacing] || 'balanced movement'}`)
    if (properties.transitions.length > 0) parts.push(`with ${properties.transitions.join('-style ')} transitions`)
    parts.push(`using ${properties.easing} easing`)
    if (properties.camera !== 'static') parts.push(`with ${properties.camera} camera movement`)
    return parts.join(' ')
  }

  _extractVocabulary(input) {
    const available = {}
    for (const [category, values] of Object.entries(this.vocabulary)) {
      available[category] = [...values]
    }
    return available
  }

  _extractConstraints(text) {
    const constraints = []
    if (/no motion|static|still|without animation/i.test(text)) constraints.push('no-motion')
    if (/subtle|minimal|micro/i.test(text)) constraints.push('minimal-motion')
    if (/complex|elaborate|detailed/i.test(text)) constraints.push('complex-motion')
    if (/2d|flat/i.test(text)) constraints.push('2d-only')
    if (/3d|depth|parallax/i.test(text)) constraints.push('3d-enabled')
    return constraints
  }

  _mapCameraToStyle(primary) {
    const map = { minimal: 'smooth-pan', luxury: 'cinematic-dolly', organic: 'floating', futuristic: 'dynamic-orbit', dark: 'cinematic-dolly', playful: 'handheld', corporate: 'smooth-pan' }
    return map[primary] || 'static'
  }

  _mapLayeringToStyle(primary) {
    const map = { minimal: 'flat', luxury: 'parallax-depth', organic: 'multi-plane', futuristic: '3d-space', dark: 'parallax-depth', playful: '2.5d', corporate: 'flat' }
    return map[primary] || 'flat'
  }

  _generateSummary(properties, vocabulary, constraints) {
    return {
      motionSignature: `${properties.pacing}-${properties.easing}`,
      primaryPacing: properties.pacing,
      easingStyle: properties.easing,
      transitionCount: properties.transitions.length,
      hasCameraMovement: properties.camera !== 'static',
      depthLayers: properties.layering,
      constraints,
      complexity: properties.complexity || 'moderate'
    }
  }

  _calculateConfidence(tokens) {
    if (tokens.length === 0) return 0.3
    return Math.min(0.5 + tokens.length * 0.05, 0.95)
  }

  _defaultMotionLanguage() {
    return this._prepareFromDescription('cinematic smooth')
  }

  getVocabulary() {
    return { ...this.vocabulary }
  }

  getPatterns() {
    return [...this.patterns]
  }

  registerPattern(keyword, tokens) {
    this.patterns.push({ keyword, tokens })
  }

  destroy() {
    this.preparedSessions.clear()
  }
}

module.exports = { MotionLanguagePreparation, MOTION_VOCABULARY, MOTION_LANGUAGE_PATTERNS }
