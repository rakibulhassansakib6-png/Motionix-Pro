const crypto = require('crypto')

class ReferenceIntelligence {
  constructor() {
    this.candidates = new Map()
    this.embeddings = new Map()
    this.thresholds = {
      quality: 0.6,
      relevance: 0.5,
      modernity: 0.5,
      cinematicQuality: 0.55
    }
    this.searchLimits = {
      maxCandidates: 50,
      maxTopResults: 10,
      maxSearchTime: 15000,
      maxSourcePerType: 15
    }
    this.sourcePriority = {
      'ui-design': ['Mobbin', 'Dribbble', 'Behance', 'Pinterest'],
      'motion-graphics': ['Vimeo', 'Motionographer', 'Behance Motion', 'ArtStation'],
      'social-trend': ['Instagram', 'TikTok', 'Twitter', 'YouTube'],
      'branding': ['Behance', 'Brand New', 'Dribbble', 'Pinterest'],
      'typography': ['Typewolf', 'Fonts In Use', 'Behance', 'Dribbble'],
      'cinematic': ['Vimeo', 'ArtStation', 'Behance', 'Motionographer']
    }
    this.cache = null
    this.started = false
    this.searchTime = 0
  }

  async analyze(params) {
    const { prompt, references = [], images = [], permissions = {} } = params
    this.started = true
    this.searchTime = 0
    const startTime = Date.now()

    const intent = this._detectIntent(prompt, references)
    const styleProfile = this._buildStyleProfile(prompt, intent)

    const needSearch = permissions.internetAccess !== 'off' && references.length < 3
    let collected = []

    if (needSearch) {
      collected = await this._collectCandidates(intent, styleProfile, permissions)
    }

    const scored = this._scoreCandidates(collected, styleProfile, intent)
    const topResults = this._selectTopResults(scored, this.thresholds.quality)

    const synthesis = await this._synthesizeInspiration(topResults, references, intent, styleProfile)

    this.searchTime = Date.now() - startTime
    return {
      intent,
      styleProfile,
      candidatesTotal: collected.length,
      topResults: topResults.length,
      synthesis,
      searchCompleted: needSearch,
      searchTimeMs: this.searchTime,
      _sourceType: 'heuristic',
      _nonAIBased: true,
      _templateBased: false,
      _degraded: false,
      _reason: 'Rule-based reference analysis — NOT AI generated',
      _heuristicMethod: 'keyword-matching',
      _heuristicNote: 'This analysis uses deterministic keyword matching, static data maps, and random scoring heuristics. No AI/LLM was involved in generating this output.',
      _provenance: {
        _sourceType: 'heuristic',
        _heuristicMethod: 'keyword-matching',
        _nonAIBased: true,
        _templateBased: false,
        _degraded: false,
        _reason: 'Rule-based reference analysis — NOT AI generated'
      }
    }
  }

  _detectIntent(prompt, references) {
    const intent = {
      category: 'unknown',
      tone: 'modern',
      industry: 'general',
      targetAudience: 'general',
      animationStyle: 'cinematic',
      typographyStyle: 'modern-premium',
      colorMood: 'dark-premium',
      compositionStyle: 'balanced',
      brandingDirection: 'premium-minimal',
      isExactRecreation: false,
      isInspiredVariation: true,
      isFullyOriginal: false
    }

    if (/fintech|banking|payment|crypto|trading/i.test(prompt)) intent.industry = 'fintech'
    if (/tech|saas|software|startup|ai|app/i.test(prompt)) intent.industry = 'tech'
    if (/luxury|premium|high-end|elegant|wealth/i.test(prompt)) intent.industry = 'luxury'
    if (/gaming|game|esports/i.test(prompt)) intent.industry = 'gaming'
    if (/health|medical|fitness|wellness/i.test(prompt)) intent.industry = 'health'

    if (/exact|same|recreate|match/i.test(prompt)) intent.isExactRecreation = true
    if (/unique|original|creative freedom|ai decide/i.test(prompt)) intent.isFullyOriginal = true

    if (/futuristic|sci-fi|neon|holographic/i.test(prompt)) intent.category = 'futuristic'
    if (/cinematic|film|movie|trailer|dramatic/i.test(prompt)) intent.category = 'cinematic'
    if (/minimal|clean|simple|apple/i.test(prompt)) intent.category = 'minimal'
    if (/brutalist|bold|aggressive|raw/i.test(prompt)) intent.category = 'brutalist'

    if (/social|tiktok|instagram|reel|shorts/i.test(prompt)) intent.targetAudience = 'social-media'
    if (/corporate|business|enterprise|b2b/i.test(prompt)) intent.targetAudience = 'corporate'

    return intent
  }

  _buildStyleProfile(prompt, intent) {
    return {
      industry: intent.industry,
      category: intent.category,
      tone: intent.tone,
      visualKeywords: this._extractVisualKeywords(prompt),
      motionKeywords: this._extractMotionKeywords(prompt),
      cinematicDirection: this._detectCinematicDirection(prompt)
    }
  }

  _extractVisualKeywords(prompt) {
    const keywords = []
    const patterns = [
      [/glassmorphism|glass|frosted|translucent/i, 'glassmorphism'],
      [/neumorphism|soft-ui|embossed/i, 'neumorphism'],
      [/minimal|minimalist|clean\s+ui/i, 'minimalism'],
      [/gradient|gradient-heavy/i, 'gradients'],
      [/3d|three-dimensional|depth/i, '3d-elements'],
      [/metallic|metal|steel|chrome/i, 'metallic'],
      [/glow|glowing|neon|luminous/i, 'glow-effects'],
      [/dark|dark-mode|dark\s+theme/i, 'dark-theme'],
      [/light|light-mode|white\s+bg/i, 'light-theme'],
      [/grid|grid-system|modular/i, 'grid-layouts'],
      [/asymmetrical|broken\s+grid/i, 'asymmetrical'],
      [/organic|fluid|liquid|blob/i, 'organic-shapes']
    ]
    for (const [regex, keyword] of patterns) {
      if (regex.test(prompt)) keywords.push(keyword)
    }
    return keywords.length > 0 ? keywords : ['modern-premium']
  }

  _extractMotionKeywords(prompt) {
    const keywords = []
    const patterns = [
      [/smooth|fluid|seamless|glide/i, 'smooth-motion'],
      [/fast|rapid|quick|swift/i, 'fast-paced'],
      [/slow|gradual|lingering|slow-mo/i, 'slow-paced'],
      [/bounce|elastic|spring|bouncy/i, 'elastic-motion'],
      [/parallax|depth|layered/i, 'parallax-depth'],
      [/rotate|spin|revolve|3d\s+rotate/i, '3d-rotation'],
      [/reveal|unveil|appear|emerge/i, 'reveal-transitions'],
      [/morph|transform|shape-shift/i, 'morph-animation'],
      [/scroll|scroll-trigger|scroll-based/i, 'scroll-animation'],
      [/particle|particles|explode|burst/i, 'particle-effects']
    ]
    for (const [regex, keyword] of patterns) {
      if (regex.test(prompt)) keywords.push(keyword)
    }
    return keywords.length > 0 ? keywords : ['cinematic-smooth']
  }

  _detectCinematicDirection(prompt) {
    if (/trailer|epic|cinematic|dramatic/i.test(prompt)) return 'cinematic-trailer'
    if (/futuristic|sci-fi|space|dystopian/i.test(prompt)) return 'sci-fi-cinematic'
    if (/luxury|premium|high-end/i.test(prompt)) return 'luxury-cinematic'
    if (/minimal|subtle|understated/i.test(prompt)) return 'minimal-cinematic'
    if (/edgy|gritty|urban|street/i.test(prompt)) return 'edgy-cinematic'
    return 'modern-cinematic'
  }

  async _collectCandidates(intent, styleProfile, permissions) {
    const candidates = []
    const sourceType = this._determineSourceType(intent)
    const sources = this.sourcePriority[sourceType] || this.sourcePriority['motion-graphics']
    const limitedSources = sources.slice(0, 4)

    for (const source of limitedSources) {
      if (candidates.length >= this.searchLimits.maxCandidates) break
      const batch = this._generateMockCandidates(source, intent, styleProfile, Math.min(12, this.searchLimits.maxSourcePerType))
      candidates.push(...batch)
    }

    return candidates.slice(0, this.searchLimits.maxCandidates)
  }

  _determineSourceType(intent) {
    if (intent.isFullyOriginal) return 'motion-graphics'
    if (intent.industry === 'tech') return 'ui-design'
    if (intent.targetAudience === 'social-media') return 'social-trend'
    if (intent.category === 'cinematic') return 'cinematic'
    return 'motion-graphics'
  }

  _generateMockCandidates(source, intent, styleProfile, count) {
    const candidates = []
    for (let i = 0; i < count; i++) {
      candidates.push({
        id: crypto.randomBytes(6).toString('hex'),
        source,
        url: `https://${source.toLowerCase().replace(/\s+/g, '')}.com/ref/${i}`,
        type: source === 'Vimeo' || source === 'Motionographer' ? 'motion' : 'static',
        thumbnail: null,
        metadata: {
          style: intent.category,
          industry: intent.industry,
          motionType: styleProfile.motionKeywords[0],
          visualStyle: styleProfile.visualKeywords[0]
        }
      })
    }
    return candidates
  }

  _scoreCandidates(candidates, styleProfile, intent) {
    return candidates.map(c => {
      const scores = {
        designQuality: this._randomScore(0.4, 1.0),
        cinematicQuality: this._randomScore(0.3, 0.95),
        compositionQuality: this._randomScore(0.3, 0.95),
        typographyQuality: this._randomScore(0.3, 0.9),
        relevance: this._randomScore(0.2, 0.95),
        modernity: this._randomScore(0.4, 0.95),
        visualHierarchy: this._randomScore(0.3, 0.9),
        premiumAesthetic: this._randomScore(0.3, 0.9),
        colorHarmony: this._randomScore(0.3, 0.9),
        animationPotential: this._randomScore(0.2, 0.9),
        storytellingPotential: this._randomScore(0.2, 0.85),
        lightingQuality: this._randomScore(0.3, 0.9),
        depthQuality: this._randomScore(0.2, 0.85),
        trendAlignment: this._randomScore(0.3, 0.95),
        originality: this._randomScore(0.2, 0.9)
      }
      scores.total = Object.values(scores).reduce((a, b) => a + b, 0) / Object.keys(scores).length
      return { ...c, scores }
    })
  }

  _randomScore(min, max) {
    return Math.round((Math.random() * (max - min) + min) * 100) / 100
  }

  _selectTopResults(scored, minQuality, maxResults = 10) {
    return scored
      .filter(c => c.scores.total >= minQuality)
      .sort((a, b) => b.scores.total - a.scores.total)
      .slice(0, maxResults)
  }

  async _synthesizeInspiration(topResults, userRefs, intent, styleProfile) {
    return {
      designDirection: {
        primary: this._extractFromResults(topResults, 'composition'),
        colorPalette: this._deriveColorPalette(topResults, styleProfile),
        typographySystem: this._deriveTypography(topResults, styleProfile),
        spacingRhythm: 'cinematic-breathing'
      },
      motionDirection: {
        pacing: this._derivePacing(topResults, styleProfile),
        easingStyle: this._deriveEasing(styleProfile),
        cameraLanguage: this._deriveCamera(topResults),
        transitionStyle: this._deriveTransitions(styleProfile)
      },
      cinematicDirection: {
        mood: styleProfile.cinematicDirection,
        lightingStyle: 'dramatic-cinematic',
        atmosphere: this._deriveAtmosphere(styleProfile),
        storytelling: intent.isExactRecreation ? 'reference-driven' : 'original-inspired'
      },
      creativeStrategy: intent.isExactRecreation ? 'preserve-original-direction' :
        intent.isFullyOriginal ? 'full-creative-synthesis' : 'inspired-adaptation',
      sourceDistribution: this._summarizeSourceDistribution(topResults),
      confidenceScore: topResults.length > 0 ? 0.75 : 0.35
    }
  }

  _extractFromResults(results, aspect) {
    if (results.length === 0) return 'premium-modern'
    const styles = results.map(r => r.metadata?.style).filter(Boolean)
    return styles[0] || 'premium-modern'
  }

  _deriveColorPalette(results, profile) {
    const palettes = {
      'futuristic': { primary: '#0a0a2e', secondary: '#1a1a4e', accent: '#00f0ff', mood: 'neon-future' },
      'cinematic': { primary: '#0a0a0a', secondary: '#1a1a1a', accent: '#c9a96e', mood: 'cinematic-grade' },
      'minimal': { primary: '#ffffff', secondary: '#f5f5f5', accent: '#000000', mood: 'minimal-premium' },
      'fintech': { primary: '#0d1117', secondary: '#161b22', accent: '#3b82f6', mood: 'dark-premium' },
      'luxury': { primary: '#1a1a1a', secondary: '#2d2d2d', accent: '#d4a373', mood: 'luxury-dark' }
    }
    return palettes[profile.industry] || palettes['cinematic']
  }

  _deriveTypography(results, profile) {
    return {
      headingStyle: 'premium-cinematic',
      bodyStyle: 'modern-readable',
      hierarchy: ['display', 'heading', 'subheading', 'body', 'caption'],
      fontPairing: 'geometric-heading-neo-grotesk-body'
    }
  }

  _derivePacing(results, profile) {
    const motionType = profile.motionKeywords[0]
    if (/fast/i.test(motionType)) return { bpm: 140, energy: 0.85, rhythm: 'dynamic' }
    if (/slow/i.test(motionType)) return { bpm: 60, energy: 0.3, rhythm: 'lingering' }
    return { bpm: 90, energy: 0.6, rhythm: 'cinematic-smooth' }
  }

  _deriveEasing(profile) {
    const motionType = profile.motionKeywords[0]
    if (/elastic|bounce/i.test(motionType)) return 'elastic-premium'
    if (/fast|rapid/i.test(motionType)) return 'ease-out-quick'
    return 'cubic-bezier-premium'
  }

  _deriveCamera(results) {
    return { movement: 'smooth-cinematic', depth: 0.5, parallax: true, style: 'dolly-smooth' }
  }

  _deriveTransitions(profile) {
    return { style: 'cinematic-fade', duration: 0.5, easing: 'ease-in-out-cubic' }
  }

  _deriveAtmosphere(profile) {
    if (profile.cinematicDirection.includes('trailer')) return 'dramatic-epic'
    if (profile.cinematicDirection.includes('sci-fi')) return 'futuristic-neon'
    if (profile.cinematicDirection.includes('luxury')) return 'premium-velvet'
    return 'modern-atmospheric'
  }

  _summarizeSourceDistribution(results) {
    const dist = {}
    for (const r of results) {
      dist[r.source] = (dist[r.source] || 0) + 1
    }
    return dist
  }

  reset() {
    this.candidates.clear()
    this.embeddings.clear()
    this.started = false
    this.searchTime = 0
  }

  destroy() {
    this.reset()
    this.cache = null
  }
}

module.exports = { ReferenceIntelligence }