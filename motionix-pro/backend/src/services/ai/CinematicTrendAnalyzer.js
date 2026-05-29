class CinematicTrendAnalyzer {
  constructor() {
    this.trendDatabase = this._initializeTrendDatabase()
    this.detectionHistory = []
    this.maxHistory = 200
  }

  _initializeTrendDatabase() {
    return {
      styleTrends: [
        { id: 'brutalist-typography', name: 'Brutalist Typography', category: 'typography', emergencePeriod: '2024-Q3', confidence: 0.85, description: 'Raw, oversized typography with industrial aesthetic', characteristics: ['bold_weight', 'tight_tracking', 'asymmetric_layout', 'monospace_influence'] },
        { id: 'glassmorphism-evolution', name: 'Glassmorphism Evolution', category: 'visual', emergencePeriod: '2024-Q2', confidence: 0.8, description: 'Evolved glass effects with chromatic aberration and depth', characteristics: ['backdrop_blur', 'frosted_glass', 'dual_tone', 'depth_layering'] },
        { id: 'kinetic-typography-resurgence', name: 'Kinetic Typography Resurgence', category: 'motion', emergencePeriod: '2024-Q3', confidence: 0.9, description: 'Typographic animation as primary storytelling device', characteristics: ['variable_font_animation', 'morphing_type', 'responsive_scale', 'text_as_hero'] },
        { id: 'retro-futurism', name: 'Retro Futurism', category: 'style', emergencePeriod: '2024-Q1', confidence: 0.75, description: '80s/90s inspired futuristic aesthetics with modern polish', characteristics: ['neon_palette', 'grid_overlays', 'scan_lines', 'chrome_accents', 'synthwave_influence'] },
        { id: 'liquid-morph', name: 'Liquid Morph', category: 'motion', emergencePeriod: '2024-Q2', confidence: 0.85, description: 'Fluid organic transitions between states and elements', characteristics: ['blob_shapes', 'organic_transitions', 'fluid_mesh', 'gradient_flow'] },
        { id: 'micro-interaction-cinema', name: 'Micro-Interaction Cinema', category: 'pacing', emergencePeriod: '2024-Q3', confidence: 0.7, description: 'Ultra-responsive micro-animations in cinematic context', characteristics: ['subtle_responsive', 'hover_states', 'micro_sequencing', 'physics_based'] },
        { id: 'data-motion-poetry', name: 'Data Motion Poetry', category: 'concept', emergencePeriod: '2024-Q3', confidence: 0.8, description: 'Abstract data visualization as artistic motion element', characteristics: ['abstract_data', 'generative_patterns', 'particle_narratives', 'real_time_data'] },
        { id: 'depth-simulation', name: 'Depth Simulation', category: 'visual', emergencePeriod: '2024-Q2', confidence: 0.85, description: 'Multi-layered parallax environments with true depth perception', characteristics: ['true_parallax', 'layer_separation', 'depth_of_field', 'camera_dolly'] },
        { id: 'gradient-mesh-evolution', name: 'Gradient Mesh Evolution', category: 'visual', emergencePeriod: '2024-Q2', confidence: 0.75, description: 'Complex organic gradient meshes replacing flat gradients', characteristics: ['mesh_gradients', 'color_field', 'organic_blend', 'dynamic_hue'] },
        { id: 'glitch-refined', name: 'Refined Glitch', category: 'transition', emergencePeriod: '2024-Q3', confidence: 0.7, description: 'Intentional glitch as polished cinematic transition', characteristics: ['controlled_glitch', 'chromatic_shift', 'digital_artifacts', 'precision_corruption'] },
        { id: 'cinematic-scroll', name: 'Cinematic Scroll Narratives', category: 'concept', emergencePeriod: '2024-Q3', confidence: 0.8, description: 'Scroll-based storytelling with film-like pacing', characteristics: ['scroll_triggered', 'parallax_progression', 'time_remapping', 'narrative_pacing'] },
        { id: 'motion-brand-systems', name: 'Motion Brand Systems', category: 'systems', emergencePeriod: '2024-Q4', confidence: 0.9, description: 'Comprehensive motion languages as brand identity systems', characteristics: ['unified_motion', 'brand_physics', 'signature_moves', 'system_atoms'] }
      ],
      pacingTrends: [
        { id: 'slow-premium', name: 'Slow Premium', description: 'Extended pauses and deliberate pacing for luxury feel', velocity: 0.85 },
        { id: 'rapid-micro', name: 'Rapid Micro-Sequencing', description: 'Fast-paced micro-animation sequences for energy', velocity: 0.75 },
        { id: 'rhythmic-breathing', name: 'Rhythmic Breathing', description: 'Pulsing rhythm with intentional rest moments', velocity: 0.8 },
        { id: 'narrative-pacing', name: 'Narrative-Driven Pacing', description: 'Pacing that follows story beats, not arbitrary timing', velocity: 0.9 }
      ],
      transitionTrends: [
        { id: 'morph-mastery', name: 'Morph Mastery', description: 'Seamless morph transitions between any elements', velocity: 0.85 },
        { id: 'masked-reveals', name: 'Masked Reveals', description: 'Creative masking transitions for element reveals', velocity: 0.8 },
        { id: 'depth-wipes', name: 'Depth Wipes', description: 'Wipe transitions through z-space layers', velocity: 0.7 },
        { id: 'glitch-gate', name: 'Glitch Gate', description: 'Glitch as intentional transition gateway', velocity: 0.75 }
      ],
      colorTrends: [
        { id: 'vibrant-soft', name: 'Vibrant Soft', description: 'High saturation with soft diffusion', hex: '#ff6b9d', velocity: 0.8 },
        { id: 'dark-accent', name: 'Dark with Electric Accents', description: 'Deep backgrounds with neon color pops', hex: '#00f0ff', velocity: 0.9 },
        { id: 'earth-tech', name: 'Earth Tech', description: 'Organic earth tones meeting digital aesthetics', hex: '#6c5ce7', velocity: 0.7 },
        { id: 'mono-chrome', name: 'Chromatic Monochrome', description: 'Single hue with full saturation range', hex: '#c9a96e', velocity: 0.75 }
      ],
      motionArchetypes: [
        { id: 'cinematic-reveal', name: 'Cinematic Reveal', description: 'Slow building reveal with narrative anticipation', energy: 0.4, pace: 'slow' },
        { id: 'energy-burst', name: 'Energy Burst', description: 'Explosive high-energy kinetic motion', energy: 0.9, pace: 'fast' },
        { id: 'elegant-float', name: 'Elegant Float', description: 'Graceful floating with premium suspended feel', energy: 0.25, pace: 'slow' },
        { id: 'rhythmic-pulse', name: 'Rhythmic Pulse', description: 'Beat-synced motion with musical timing', energy: 0.7, pace: 'moderate' },
        { id: 'organic-flow', name: 'Organic Flow', description: 'Nature-inspired fluid continuous motion', energy: 0.35, pace: 'moderate' },
        { id: 'technical-precision', name: 'Technical Precision', description: 'Mechanical precise motion with sharp timing', energy: 0.6, pace: 'moderate' }
      ]
    }
  }

  async analyzeTrendAlignment(creativeDirection, options = {}) {
    const alignment = {
      styleAffinities: this._calculateStyleAffinities(creativeDirection),
      pacingRecommendation: this._recommendPacing(creativeDirection),
      transitionRecommendations: this._recommendTransitions(creativeDirection),
      colorDirection: this._recommendColorTrend(creativeDirection),
      motionArchetypeMatch: this._findArchetypeMatch(creativeDirection),
      emergingStyleSignals: this._detectEmergingSignals(creativeDirection),
      trendScore: 0,
      insights: [],
      analyzedAt: Date.now()
    }

    alignment.trendScore = this._computeTrendScore(alignment)
    alignment.insights = this._generateTrendInsights(alignment, creativeDirection)
    this.detectionHistory.push(alignment)
    if (this.detectionHistory.length > this.maxHistory) this.detectionHistory.shift()
    alignment._sourceType = 'heuristic'
    alignment._nonAIBased = true
    alignment._templateBased = false
    alignment._degraded = false
    alignment._reason = 'Trend analysis uses a static predefined dataset with keyword-based matching — NOT AI generated'
    alignment._heuristicMethod = 'static-dataset'
    alignment._heuristicNote = 'This trend analysis relies entirely on a hardcoded trend database and keyword/rule-based matching. No AI/LLM was involved in generating these trend recommendations.'
    alignment._provenance = {
      _sourceType: 'heuristic',
      _heuristicMethod: 'static-dataset',
      _nonAIBased: true,
      _templateBased: false,
      _degraded: false,
      _reason: 'Trend analysis uses a static predefined dataset with keyword-based matching — NOT AI generated'
    }
    return alignment
  }

  _calculateStyleAffinities(creativeDirection) {
    const direction = (creativeDirection?.style || creativeDirection?.direction || '').toLowerCase()
    const tags = (creativeDirection?.tags || []).join(' ').toLowerCase()
    const combined = direction + ' ' + tags

    return this.trendDatabase.styleTrends.map(trend => {
      const matchingChars = trend.characteristics.filter(c => combined.includes(c) || combined.includes(c.replace(/_/g, ' ')))
      const affinity = matchingChars.length / Math.max(trend.characteristics.length, 1)
      const textMatch = combined.includes(trend.name.toLowerCase().split(' ')[0]) ? 0.3 : 0
      return {
        trendId: trend.id,
        trendName: trend.name,
        category: trend.category,
        affinity: Math.min(affinity + textMatch, 1),
        matchingCharacteristics: matchingChars,
        confidence: trend.confidence
      }
    }).filter(t => t.affinity > 0.1).sort((a, b) => b.affinity - a.affinity).slice(0, 5)
  }

  _recommendPacing(creativeDirection) {
    const style = (creativeDirection?.style || '').toLowerCase()
    const mood = (creativeDirection?.mood || '').toLowerCase()

    if (/luxury|premium|elegant|cinematic|dramatic|epic/.test(style) || /calm|serene|sophisticated/.test(mood)) {
      return { primary: 'slow-premium', secondary: 'narrative-pacing', rationale: 'Premium and cinematic directions benefit from deliberate pacing' }
    }
    if (/kinetic|energetic|dynamic|bold|vibrant/.test(style) || /excit|energ|thrill/.test(mood)) {
      return { primary: 'rapid-micro', secondary: 'rhythmic-breathing', rationale: 'High-energy content needs fast pacing with breathing moments' }
    }
    return { primary: 'narrative-pacing', secondary: 'rhythmic-breathing', rationale: 'Narrative-driven pacing adapts to content requirements' }
  }

  _recommendTransitions(creativeDirection) {
    const style = (creativeDirection?.style || '').toLowerCase()
    const energy = creativeDirection?.energy || 0.5

    if (energy > 0.7) {
      return { primary: 'morph-mastery', secondary: 'glitch-gate', rationale: 'High energy content benefits from fluid morph and glitch transitions' }
    }
    if (/premium|luxury|elegant|minimal/.test(style)) {
      return { primary: 'masked-reveals', secondary: 'depth-wipes', rationale: 'Premium aesthetics need elegant reveal transitions' }
    }
    return { primary: 'morph-mastery', secondary: 'masked-reveals', rationale: 'Morph mastery provides versatility across content types' }
  }

  _recommendColorTrend(creativeDirection) {
    const palette = creativeDirection?.colorPalette || {}
    const mood = (creativeDirection?.mood || '').toLowerCase()

    if (/dark|moody|noir|night/.test(mood)) return this.trendDatabase.colorTrends.find(t => t.id === 'dark-accent')
    if (/tech|digital|futuristic/.test(mood)) return this.trendDatabase.colorTrends.find(t => t.id === 'earth-tech')
    if (/vibrant|bold|colorful/.test(mood)) return this.trendDatabase.colorTrends.find(t => t.id === 'vibrant-soft')
    if (/premium|luxury|elegant/.test(mood)) return this.trendDatabase.colorTrends.find(t => t.id === 'mono-chrome')
    return this.trendDatabase.colorTrends.find(t => t.id === 'dark-accent')
  }

  _findArchetypeMatch(creativeDirection) {
    const style = (creativeDirection?.style || '').toLowerCase()
    const energy = creativeDirection?.energy || (creativeDirection?.motionEnergy || 0.5)
    const pace = creativeDirection?.pace || 'moderate'

    let bestMatch = null
    let bestScore = 0

    for (const archetype of this.trendDatabase.motionArchetypes) {
      const energyDiff = 1 - Math.abs(archetype.energy - energy)
      const paceMatch = archetype.pace === pace ? 1 : Math.abs(['slow', 'moderate', 'fast'].indexOf(archetype.pace) - ['slow', 'moderate', 'fast'].indexOf(pace)) === 1 ? 0.5 : 0
      const textScore = style.includes(archetype.name.toLowerCase().split(' ')[0]) ? 0.5 : 0
      const score = energyDiff * 0.4 + paceMatch * 0.4 + textScore * 0.2
      if (score > bestScore) {
        bestScore = score
        bestMatch = { ...archetype, matchScore: score }
      }
    }
    return bestMatch
  }

  _detectEmergingSignals(creativeDirection) {
    const signals = []
    const text = JSON.stringify(creativeDirection).toLowerCase()
    const emergingPatterns = [
      { signal: 'variable-font-animation', keywords: ['variable font', 'font variation', 'axis animation', 'type animation'], category: 'typography' },
      { signal: 'ai-generated-motion', keywords: ['ai motion', 'generative motion', 'neural animation'], category: 'production' },
      { signal: '3d-typography', keywords: ['3d type', 'three dimensional text', 'volumetric type'], category: 'typography' },
      { signal: 'particle-narrative', keywords: ['particle story', 'particle narrative', 'particle sequence'], category: 'motion' },
      { signal: 'isometric-motion', keywords: ['isometric', '2.5d', 'axonometric'], category: 'visual' },
      { signal: 'grained-textures', keywords: ['grain', 'noise texture', 'film grain', 'analog texture'], category: 'texture' }
    ]

    for (const pattern of emergingPatterns) {
      const matchCount = pattern.keywords.filter(k => text.includes(k)).length
      if (matchCount > 0) {
        signals.push({
          signal: pattern.signal,
          category: pattern.category,
          strength: matchCount / pattern.keywords.length,
          detected: true
        })
      }
    }

    return signals
  }

  _computeTrendScore(alignment) {
    let score = 0.5
    if (alignment.styleAffinities.length > 0) {
      score += Math.min(alignment.styleAffinities.reduce((s, a) => s + a.affinity, 0) * 0.15, 0.3)
    }
    if (alignment.emergingStyleSignals.length > 0) {
      score += Math.min(alignment.emergingStyleSignals.length * 0.05, 0.15)
    }
    if (alignment.motionArchetypeMatch && alignment.motionArchetypeMatch.matchScore > 0.7) {
      score += 0.1
    }
    return Math.min(score, 1)
  }

  _generateTrendInsights(alignment, creativeDirection) {
    const insights = []

    if (alignment.styleAffinities.length > 0) {
      const top = alignment.styleAffinities[0]
      insights.push({ type: 'style-alignment', message: `Direction aligns with trending "${top.trendName}" style (${(top.affinity * 100).toFixed(0)}% match)`, severity: 'positive' })
    }

    if (alignment.emergingStyleSignals.length > 0) {
      for (const signal of alignment.emergingStyleSignals.slice(0, 2)) {
        insights.push({ type: 'emerging-signal', message: `Emerging signal detected: ${signal.signal.replace(/-/g, ' ')} in ${signal.category}`, severity: 'informational' })
      }
    }

    if (alignment.pacingRecommendation) {
      insights.push({ type: 'pacing-trend', message: `Trend-recommended pacing: ${alignment.pacingRecommendation.primary.replace(/-/g, ' ')}`, severity: 'suggestion' })
    }

    if (alignment.motionArchetypeMatch) {
      insights.push({ type: 'archetype-match', message: `Motion archetype match: "${alignment.motionArchetypeMatch.name}" (${(alignment.motionArchetypeMatch.matchScore * 100).toFixed(0)}% alignment)`, severity: 'positive' })
    }

    return insights
  }

  getTrendDatabase() {
    return this.trendDatabase
  }

  getDetectionHistory(count = 20) {
    return this.detectionHistory.slice(-count)
  }

  destroy() {
    this.detectionHistory = []
  }
}

const PREDEFINED_TREND_DATASET = {
  version: '1.0.0',
  lastUpdated: Date.now(),
  sources: ['motion-design-community', 'dribbble-trends', 'behance-motion', 'award-shows', 'industry-analysis']
}

module.exports = { CinematicTrendAnalyzer, PREDEFINED_TREND_DATASET }
