class StyleAnalysisEngine {
  constructor() {
    this.styleProfiles = new Map()
    this.cache = new Map()
    this.cacheTtl = 300000
    this.styleTaxonomy = {
      categories: ['minimal', 'brutalist', 'futuristic', 'vintage', 'organic', 'luxury', 'playful', 'dark', 'corporate', 'artisanal'],
      dimensions: ['complexity', 'formality', 'warmth', 'density', 'contrast', 'rhythm', 'texture', 'depth']
    }
  }

  async analyze(input) {
    if (typeof input === 'string') {
      return await this._analyzeFromText(input)
    }
    if (input.references || input.description) {
      return await this._analyzeFromContext(input)
    }
    if (input.styleProfile) {
      return await this._expandProfile(input.styleProfile)
    }
    return this._defaultProfile()
  }

  async _analyzeFromText(text) {
    const cacheKey = `text_${text.slice(0, 100)}`
    const cached = this._checkCache(cacheKey)
    if (cached) return cached

    const primary = this._detectPrimaryStyle(text)
    const attributes = this._extractAttributes(text, primary)
    const dimensions = this._scoreDimensions(text, primary)
    const visualLanguage = this._buildVisualLanguage(text, attributes)
    const motionAffinity = this._analyzeMotionAffinity(text, primary)

    const profile = {
      primary,
      secondary: this._detectSecondaryStyle(text, primary),
      confidence: this._calculateConfidence(text),
      attributes,
      dimensions,
      visualLanguage,
      motionAffinity,
      recommendations: this._generateRecommendations(primary, attributes),
      analyzedAt: Date.now()
    }
    this._cacheResult(cacheKey, profile)
    return profile
  }

  async _analyzeFromContext(context) {
    const refAnalysis = context.references
      ? await this._analyzeFromText(context.references.map(r => r.title || r.caption || '').join(' '))
      : null
    const descAnalysis = context.description
      ? await this._analyzeFromText(context.description)
      : null
    if (refAnalysis && descAnalysis) {
      return this._fuseProfiles([refAnalysis, descAnalysis])
    }
    return refAnalysis || descAnalysis || this._defaultProfile()
  }

  async _expandProfile(profile) {
    if (!profile || !profile.primary) return this._defaultProfile()
    return {
      ...profile,
      visualLanguage: this._buildVisualLanguage(profile.primary, profile.attributes || []),
      motionAffinity: this._analyzeMotionAffinity(profile.primary, profile.primary),
      recommendations: this._generateRecommendations(profile.primary, profile.attributes || []),
      expanded: true,
      analyzedAt: Date.now()
    }
  }

  _detectPrimaryStyle(text) {
    const lower = text.toLowerCase()
    if (/minimal|clean|simple|white.?space|airy/i.test(lower)) return 'minimal'
    if (/brutalist|bold|raw|industrial|unpolished/i.test(lower)) return 'brutalist'
    if (/futuristic|sci.?fi|neon|cyber|holographic/i.test(lower)) return 'futuristic'
    if (/vintage|retro|classic|nostalgic|old.?school/i.test(lower)) return 'vintage'
    if (/organic|natural|fluid|biophilic|earthy|flowing/i.test(lower)) return 'organic'
    if (/luxury|premium|elegant|high.?end|sophisticated/i.test(lower)) return 'luxury'
    if (/playful|fun|whimsical|colorful|quirky|joyful/i.test(lower)) return 'playful'
    if (/dark|gothic|moody|dramatic|shadowy|noir/i.test(lower)) return 'dark'
    if (/corporate|business|professional|enterprise|formal/i.test(lower)) return 'corporate'
    if (/artisanal|handmade|craft|bespoke|artisan/i.test(lower)) return 'artisanal'
    if (/tech|digital|startup|modern|sleek|innovative/i.test(lower)) return 'modern-tech'
    return 'contemporary'
  }

  _detectSecondaryStyle(text, primary) {
    const lower = text.toLowerCase()
    const candidates = this.styleTaxonomy.categories.filter(c => c !== primary)
    const scores = candidates.map(c => ({ category: c, score: this._matchCategory(lower, c) }))
    scores.sort((a, b) => b.score - a.score)
    return scores[0]?.score > 0.3 ? scores[0].category : null
  }

  _matchCategory(text, category) {
    const patterns = {
      'minimal': [/minimal|clean|simple/i, 0.8],
      'brutalist': [/brutal|bold|raw/i, 0.8],
      'futuristic': [/futur|sci.?fi|neon|cyber/i, 0.8],
      'vintage': [/vintage|retro|classic/i, 0.8],
      'organic': [/organic|natural|fluid/i, 0.8],
      'luxury': [/luxury|premium|elegant/i, 0.8],
      'playful': [/playful|fun|whimsical/i, 0.8],
      'dark': [/dark|moody|dramatic/i, 0.8],
      'corporate': [/corporate|business|professional/i, 0.8],
      'artisanal': [/artisan|handmade|craft/i, 0.8]
    }
    const match = patterns[category]
    if (!match) return 0
    return match[0].test(text) ? match[1] : 0
  }

  _extractAttributes(text, primary) {
    const lower = text.toLowerCase()
    const attrs = { colors: [], typography: [], textures: [], shapes: [], lighting: [], mood: [] }
    if (/gradient|vibrant|neon|pastel|monochrome|duotone/i.test(lower)) attrs.colors.push('gradient-heavy')
    if (/dark|black|night/i.test(lower)) attrs.colors.push('dark-palette')
    if (/light|white|bright/i.test(lower)) attrs.colors.push('light-palette')
    if (/gold|metallic|precious/i.test(lower)) attrs.colors.push('metallic-accents')
    if (/serif|elegant|classic/i.test(lower)) attrs.typography.push('serif-elegant')
    if (/sans.?serif|modern|clean|geometric/i.test(lower)) attrs.typography.push('sans-modern')
    if (/display|decorative|bold|headline/i.test(lower)) attrs.typography.push('display-bold')
    if (/grain|noise|texture|rough|paper/i.test(lower)) attrs.textures.push('grain-texture')
    if (/smooth|glass|polished|reflective/i.test(lower)) attrs.textures.push('glass-smooth')
    if (/organic|fluid|blob|curved|wavy/i.test(lower)) attrs.shapes.push('organic-fluid')
    if (/geometric|sharp|angular|grid|modular/i.test(lower)) attrs.shapes.push('geometric-precise')
    if (/dramatic|directional|hard/i.test(lower)) attrs.lighting.push('dramatic-directional')
    if (/soft|diffuse|ambient|glow/i.test(lower)) attrs.lighting.push('soft-ambient')
    if (/cinematic|film|dramatic/i.test(lower)) attrs.mood.push('cinematic-dramatic')
    if (/calm|serene|peaceful|tranquil/i.test(lower)) attrs.mood.push('calm-serene')
    if (/energetic|dynamic|lively|vibrant/i.test(lower)) attrs.mood.push('energetic-dynamic')
    if (!attrs.colors.length) attrs.colors.push('neutral-balanced')
    if (!attrs.typography.length) attrs.typography.push(primary === 'luxury' ? 'serif-elegant' : 'sans-modern')
    return attrs
  }

  _scoreDimensions(text, primary) {
    const lower = text.toLowerCase()
    return {
      complexity: /complex|intricate|detailed|rich/i.test(lower) ? 0.8 : /simple|clean|minimal/i.test(lower) ? 0.2 : 0.5,
      formality: /formal|corporate|professional|elegant/i.test(lower) ? 0.8 : /playful|casual|fun|whimsical/i.test(lower) ? 0.2 : 0.5,
      warmth: /warm|gold|sunset|cozy|earthy/i.test(lower) ? 0.8 : /cold|blue|tech|sterile|clinical/i.test(lower) ? 0.2 : 0.5,
      density: /dense|rich|busy|detailed|ornate/i.test(lower) ? 0.8 : /sparse|minimal|empty|clean/i.test(lower) ? 0.2 : 0.5,
      contrast: /high.?contrast|bold|dramatic|stark/i.test(lower) ? 0.8 : /subtle|soft|gentle|low.?contrast/i.test(lower) ? 0.2 : 0.5,
      rhythm: /repetitive|pattern|grid|modular|systematic/i.test(lower) ? 0.8 : /random|organic|asymmetric|free/i.test(lower) ? 0.3 : 0.5,
      texture: /textured|grain|rough|tactile|material/i.test(lower) ? 0.8 : /flat|smooth|clean|polished/i.test(lower) ? 0.2 : 0.5,
      depth: /3d|depth|layered|parallax|dimensional/i.test(lower) ? 0.8 : /flat|2d|surface|minimal/i.test(lower) ? 0.2 : 0.5
    }
  }

  _buildVisualLanguage(text, attributes) {
    const lang = []
    if (attributes.colors.includes('gradient-heavy')) lang.push('gradient-rich')
    if (attributes.typography.includes('serif-elegant')) lang.push('editorial')
    if (attributes.typography.includes('sans-modern')) lang.push('functional')
    if (attributes.textures.includes('grain-texture')) lang.push('tactile')
    if (attributes.shapes.includes('organic-fluid')) lang.push('biomorphic')
    if (attributes.shapes.includes('geometric-precise')) lang.push('constructivist')
    return lang.length > 0 ? lang : ['contemporary']
  }

  _analyzeMotionAffinity(text, primary) {
    const lower = text.toLowerCase()
    return {
      naturalFit: primary === 'organic' ? 0.9 : primary === 'minimal' ? 0.6 : 0.7,
      preferredPacing: /fast|energetic|dynamic/i.test(lower) ? 'dynamic' : /slow|graceful|lingering/i.test(lower) ? 'graceful' : 'balanced',
      preferredEasing: /bounce|elastic|spring/i.test(lower) ? 'elastic' : /smooth|fluid/i.test(lower) ? 'smooth' : 'standard',
      complexity: /complex|multi|layered/i.test(lower) ? 'complex' : /simple|subtle/i.test(lower) ? 'simple' : 'moderate',
      animationPotential: /high|rich|dynamic|cinematic/i.test(lower) ? 0.85 : /minimal|subtle|simple/i.test(lower) ? 0.4 : 0.65
    }
  }

  _generateRecommendations(primary, attributes) {
    const recs = []
    if (primary === 'minimal') recs.push('Focus on typography hierarchy and whitespace', 'Use subtle micro-interactions for motion')
    if (primary === 'luxury') recs.push('Use premium color palette with gold/metallic accents', 'Incorporate smooth cinematic transitions')
    if (primary === 'futuristic') recs.push('Leverage neon gradients and holographic effects', 'Use tech-inspired motion with glitch transitions')
    if (primary === 'organic') recs.push('Use fluid morphing transitions and natural easing', 'Incorporate organic shapes and biophilic color palettes')
    if (primary === 'dark') recs.push('Use dramatic lighting and high contrast', 'Incorporate glow effects and deep shadow play')
    if (primary === 'playful') recs.push('Use bright saturated colors with bounce easing', 'Incorporate whimsical micro-animations')
    if (attributes.typography.includes('serif')) recs.push('Pair serif headings with clean sans-serif body text')
    if (attributes.colors.includes('gradient-heavy')) recs.push('Use animated gradients for background depth')
    return recs
  }

  _calculateConfidence(text) {
    const words = text.split(/\s+/).filter(w => w.length > 0).length
    return Math.min(0.4 + words * 0.01, 0.95)
  }

  _defaultProfile() {
    return {
      primary: 'contemporary',
      secondary: null,
      confidence: 0.3,
      attributes: { colors: ['neutral-balanced'], typography: ['sans-modern'], textures: ['smooth'], shapes: ['geometric-precise'], lighting: ['soft-ambient'], mood: ['calm-serene'] },
      dimensions: { complexity: 0.5, formality: 0.5, warmth: 0.5, density: 0.5, contrast: 0.5, rhythm: 0.5, texture: 0.5, depth: 0.5 },
      visualLanguage: ['contemporary'],
      motionAffinity: { naturalFit: 0.5, preferredPacing: 'balanced', preferredEasing: 'standard', complexity: 'moderate', animationPotential: 0.5 },
      recommendations: ['Consider minimal motion approach'],
      analyzedAt: Date.now()
    }
  }

  async _fuseProfiles(profiles) {
    if (profiles.length === 0) return this._defaultProfile()
    if (profiles.length === 1) return profiles[0]
    const primaryWeights = {}
    for (const p of profiles) {
      primaryWeights[p.primary] = (primaryWeights[p.primary] || 0) + (p.confidence || 0.5)
    }
    const fusedPrimary = Object.entries(primaryWeights).sort((a, b) => b[1] - a[1])[0][0]
    const fused = { ...profiles[0], primary: fusedPrimary, fused: true, confidence: Math.min(profiles.reduce((s, p) => s + (p.confidence || 0.5), 0) / profiles.length + 0.1, 1) }
    const allRecs = profiles.flatMap(p => p.recommendations || [])
    fused.recommendations = [...new Set(allRecs)]
    return fused
  }

  getProfile(styleName) {
    return this.styleProfiles.get(styleName) || null
  }

  registerProfile(name, profile) {
    this.styleProfiles.set(name, { ...profile, registered: true, registeredAt: Date.now() })
  }

  _checkCache(key) {
    const cached = this.cache.get(key)
    if (cached && Date.now() - cached.timestamp < this.cacheTtl) return cached.data
    return null
  }

  _cacheResult(key, data) {
    if (this.cache.size > 200) {
      const firstKey = this.cache.keys().next().value
      this.cache.delete(firstKey)
    }
    this.cache.set(key, { data, timestamp: Date.now() })
  }

  destroy() {
    this.styleProfiles.clear()
    this.cache.clear()
  }
}

module.exports = { StyleAnalysisEngine }
