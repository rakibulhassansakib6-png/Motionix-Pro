const MOOD_STYLE_MAP = {
  'mysterious': { style: 'dark-noir', colors: ['#0a0a0a', '#1a1a2e', '#16213e', '#c9a96e'], lighting: 'low-key-dramatic', texture: 'smoke-shadow', motion: 'slow-cinematic' },
  'energetic': { style: 'dynamic-vibrant', colors: ['#ff6d00', '#ff9100', '#ffd600', '#000000'], lighting: 'bright-punchy', texture: 'grain-dynamic', motion: 'fast-energetic' },
  'calm': { style: 'minimal-serene', colors: ['#f8f9fa', '#e9ecef', '#dee2e6', '#84a98c'], lighting: 'soft-diffuse', texture: 'smooth-matte', motion: 'slow-graceful' },
  'luxurious': { style: 'premium-elegant', colors: ['#1a1a1a', '#2d2d2d', '#d4a373', '#ffffff'], lighting: 'dramatic-gold', texture: 'velvet-metal', motion: 'cinematic-smooth' },
  'playful': { style: 'whimsical-colorful', colors: ['#f72585', '#b5179e', '#7209b7', '#4cc9f0'], lighting: 'bright-studio', texture: 'glossy-smooth', motion: 'bouncy-elastic' },
  'futuristic': { style: 'tech-neon', colors: ['#0d0221', '#3c096c', '#00f5d4', '#ff6d00'], lighting: 'neon-glow', texture: 'glass-holographic', motion: 'fast-glitch' },
  'romantic': { style: 'soft-romantic', colors: ['#fff0f3', '#ffb3c6', '#ff8fab', '#fb6f92'], lighting: 'soft-warm', texture: 'soft-velvet', motion: 'slow-graceful' },
  'aggressive': { style: 'brutal-bold', colors: ['#000000', '#8d0801', '#bf0603', '#ffffff'], lighting: 'harsh-top', texture: 'rough-industrial', motion: 'rapid-sharp' },
  'nostalgic': { style: 'vintage-warm', colors: ['#8d6e63', '#a1887f', '#efebe9', '#d7ccc8'], lighting: 'warm-incandescent', texture: 'aged-film', motion: 'slow-lingering' },
  'corporate': { style: 'professional-clean', colors: ['#0f172a', '#1e293b', '#3b82f6', '#e2e8f0'], lighting: 'clean-studio', texture: 'smooth-matte', motion: 'moderate-precise' },
  'dark': { style: 'dark-premium', colors: ['#0a0a0a', '#1a1a1a', '#333333', '#e94560'], lighting: 'low-key-rim', texture: 'shadow-dark', motion: 'cinematic-dramatic' },
  'light': { style: 'light-airy', colors: ['#ffffff', '#f8fafc', '#e2e8f0', '#94a3b8'], lighting: 'bright-ambient', texture: 'clean-smooth', motion: 'gentle-subtle' },
  'warm': { style: 'warm-cozy', colors: ['#2b2d42', '#8d99ae', '#d4a373', '#fefae0'], lighting: 'warm-golden', texture: 'natural-organic', motion: 'slow-comfortable' },
  'cold': { style: 'cool-icy', colors: ['#0f172a', '#1e293b', '#38bdf8', '#e0f2fe'], lighting: 'cool-blue', texture: 'ice-glass', motion: 'smooth-crisp' },
  'dramatic': { style: 'cinematic-epic', colors: ['#0a0a0a', '#1a1a2e', '#c9a96e', '#ffffff'], lighting: 'dramatic-directional', texture: 'smoke-atmospheric', motion: 'cinematic-epic' }
}

const MOOD_KEYWORDS = {
  'mysterious': ['mysterious', 'enigmatic', 'shadowy', 'hidden', 'secret', 'veiled', 'occult', 'cryptic'],
  'energetic': ['energetic', 'dynamic', 'vibrant', 'lively', 'electric', 'pumped', 'high-energy', 'intense'],
  'calm': ['calm', 'peaceful', 'serene', 'tranquil', 'still', 'quiet', 'placid', 'soothing'],
  'luxurious': ['luxurious', 'premium', 'opulent', 'lavish', 'sumptuous', 'high-end', 'exclusive', 'refined'],
  'playful': ['playful', 'fun', 'whimsical', 'quirky', 'cheerful', 'joyful', 'lighthearted', 'bouncy'],
  'futuristic': ['futuristic', 'sci-fi', 'tech', 'neon', 'cyber', 'digital', 'innovative', 'cutting-edge'],
  'romantic': ['romantic', 'tender', 'passionate', 'loving', 'affectionate', 'intimate', 'dreamy'],
  'aggressive': ['aggressive', 'intense', 'fierce', 'powerful', 'forceful', 'explosive', 'raw', 'brutal'],
  'nostalgic': ['nostalgic', 'vintage', 'retro', 'classic', 'old-school', 'throwback', 'memories'],
  'corporate': ['corporate', 'professional', 'business', 'enterprise', 'formal', 'polished', 'clean'],
  'dark': ['dark', 'gothic', 'moody', 'shadowy', 'noir', 'black', 'gloomy', 'somber'],
  'light': ['light', 'bright', 'airy', 'clean', 'fresh', 'pure', 'white', 'luminous'],
  'warm': ['warm', 'cozy', 'comfortable', 'inviting', 'welcoming', 'homely', 'golden', 'sunset'],
  'cold': ['cold', 'icy', 'cool', 'frozen', 'arctic', 'glacial', 'steel', 'metallic'],
  'dramatic': ['dramatic', 'cinematic', 'epic', 'grand', 'spectacular', 'theatrical', 'striking']
}

// HEURISTIC_SERVICE — deterministic keyword-matching system, NOT AI
class MoodToStyleTranslator {
  constructor() {
    this.moodStyleMap = MOOD_STYLE_MAP
    this.moodKeywords = MOOD_KEYWORDS
    this.translationCache = new Map()
  }

  translate(mood, context = {}) {
    if (typeof mood === 'string') {
      return this._translateFromText(mood, context)
    }
    if (Array.isArray(mood)) {
      return this._translateFromMultiple(mood, context)
    }
    if (mood.primary && typeof mood.primary === 'string') {
      return this._translateFromText(mood.primary, { ...context, secondaryMoods: mood.secondary })
    }
    return this._translateFromText('neutral', context)
  }

  _translateFromText(text, context) {
    const lower = text.toLowerCase()
    const primary = this._detectPrimaryMood(lower)
    const secondary = context.secondaryMoods
      ? this._detectSecondaryMoods(context.secondaryMoods, primary)
      : this._detectSecondaryMoodsFromText(lower, primary)
    const style = this._lookupStyle(primary)

    const translation = {
      inputMood: text,
      primary,
      secondary,
      confidence: this._calculateConfidence(lower, primary),
      visualStyle: {
        ...style,
        fusedWithSecondary: secondary.length > 0 ? this._fuseWithSecondary(style, secondary) : undefined
      },
      motionTranslation: {
        style: style.motion,
        interpretation: this._interpretMotion(primary, style.motion),
        secondaryInfluences: secondary.map(s => ({ mood: s, influence: this._motionInfluence(s) }))
      },
      colorPsychology: this._interpretColorPsychology(primary, style.colors),
      recommendations: this._generateRecommendations(primary, secondary, style),
      moodVectors: this._generateMoodVectors(primary, secondary),
      translatedAt: Date.now()
    }
    this._cacheResult(text, translation)
    return translation
  }

  _translateFromMultiple(moods, context) {
    if (moods.length === 0) return this._translateFromText('neutral', context)
    if (moods.length === 1) return this._translateFromText(moods[0], context)

    const translations = moods.map(m => this._translateFromText(m, context))
    const fused = this._fuseMoodTranslations(translations)
    return fused
  }

  _detectPrimaryMood(text) {
    const scores = {}
    for (const [mood, keywords] of Object.entries(this.moodKeywords)) {
      scores[mood] = keywords.filter(kw => text.includes(kw)).length
    }
    const best = Object.entries(scores).sort((a, b) => b[1] - a[1])
    return best[0][1] > 0 ? best[0][0] : this._inferMoodFromContext(text)
  }

  _inferMoodFromContext(text) {
    if (/future|tech|digital|innovation|ai|space/i.test(text)) return 'futuristic'
    if (/love|heart|passion|intimate|tender/i.test(text)) return 'romantic'
    if (/power|strength|force|explosive|raw/i.test(text)) return 'aggressive'
    if (/peace|zen|meditation|harmony|balance/i.test(text)) return 'calm'
    if (/money|wealth|expensive|exclusive|prestige/i.test(text)) return 'luxurious'
    if (/fun|happy|joy|play|colorful/i.test(text)) return 'playful'
    if (/dark|noir|gothic|shadow|gloom/i.test(text)) return 'dark'
    if (/clean|simple|pure|white|minimal/i.test(text)) return 'light'
    if (/warm|sunset|golden|cozy|comfort/i.test(text)) return 'warm'
    if (/cold|ice|blue|steel|sharp/i.test(text)) return 'cold'
    if (/cinematic|epic|grand|drama|film/i.test(text)) return 'dramatic'
    if (/old|vintage|retro|memories|past/i.test(text)) return 'nostalgic'
    if (/corporate|business|professional|formal/i.test(text)) return 'corporate'
    return 'calm'
  }

  _detectSecondaryMoods(secondaryInput, primary) {
    if (!secondaryInput) return []
    const inputs = Array.isArray(secondaryInput) ? secondaryInput : [secondaryInput]
    return inputs
      .map(m => typeof m === 'string' ? this._detectPrimaryMood(m.toLowerCase()) : m)
      .filter(m => m !== primary)
      .slice(0, 2)
  }

  _detectSecondaryMoodsFromText(text, primary) {
    const secondary = []
    for (const [mood, keywords] of Object.entries(this.moodKeywords)) {
      if (mood === primary) continue
      const matches = keywords.filter(kw => text.includes(kw)).length
      if (matches > 0) secondary.push({ mood, score: matches / keywords.length })
    }
    return secondary.sort((a, b) => b.score - a.score).slice(0, 2).map(s => s.mood)
  }

  _lookupStyle(primary) {
    const style = this.moodStyleMap[primary]
    if (style) return { ...style }
    return {
      style: 'neutral-contemporary',
      colors: ['#1a1a2e', '#16213e', '#0f3460', '#e94560'],
      lighting: 'balanced-ambient',
      texture: 'smooth-neutral',
      motion: 'moderate-balanced'
    }
  }

  _fuseWithSecondary(style, secondary) {
    if (!secondary || secondary.length === 0) return undefined
    const influences = secondary.slice(0, 2).map(s => {
      const secStyle = this.moodStyleMap[s]
      return secStyle ? { mood: s, colors: secStyle.colors.slice(0, 2), texture: secStyle.texture } : null
    }).filter(Boolean)
    return { fusedColors: [...new Set(influences.flatMap(i => i.colors))], textureBlend: influences.map(i => i.texture).join('-'), secondaryInfluences: influences }
  }

  _interpretMotion(primary, motionStyle) {
    const interpretations = {
      'slow-cinematic': 'Graceful, deliberate movement with emotional weight',
      'fast-energetic': 'Dynamic, high-energy movement with impact',
      'slow-graceful': 'Elegant, flowing movement with smooth transitions',
      'cinematic-smooth': 'Film-quality movement with premium feel',
      'bouncy-elastic': 'Playful, lively movement with personality',
      'fast-glitch': 'Tech-forward, edgy movement with digital character',
      'rapid-sharp': 'Aggressive, impactful movement with precision',
      'slow-lingering': 'Reflective, nostalgic movement with warmth',
      'moderate-precise': 'Professional, controlled movement with accuracy',
      'cinematic-dramatic': 'Epic, impactful movement with dramatic timing',
      'gentle-subtle': 'Soft, understated movement with elegance',
      'slow-comfortable': 'Warm, inviting movement with natural flow',
      'smooth-crisp': 'Clean, precise movement with cool elegance',
      'cinematic-epic': 'Grand, cinematic movement with sweeping scope',
      'moderate-balanced': 'Well-paced movement with balanced energy'
    }
    return interpretations[motionStyle] || 'Balanced, purposeful movement'
  }

  _motionInfluence(secondaryMood) {
    const influence = {
      'energetic': 'increases speed and impact',
      'calm': 'softens and slows motion',
      'luxurious': 'adds smoothness and premium feel',
      'playful': 'adds bounce and personality',
      'dramatic': 'adds weight and timing'
    }
    return influence[secondaryMood] || 'subtle modification'
  }

  _interpretColorPsychology(primary, colors) {
    return {
      primary: colors[0],
      psychology: this._colorMeaning(primary),
      accentMeaning: this._accentMeaning(primary, colors[colors.length - 1])
    }
  }

  _colorMeaning(mood) {
    const meanings = {
      'mysterious': 'Depth, intrigue, the unknown',
      'energetic': 'Action, excitement, dynamism',
      'calm': 'Peace, tranquility, stability',
      'luxurious': 'Wealth, exclusivity, refinement',
      'playful': 'Joy, creativity, lightheartedness',
      'futuristic': 'Innovation, progress, technology',
      'romantic': 'Love, tenderness, emotion',
      'aggressive': 'Power, intensity, determination',
      'nostalgic': 'Memory, warmth, sentiment',
      'corporate': 'Trust, professionalism, reliability',
      'dark': 'Sophistication, mystery, depth',
      'light': 'Clarity, purity, openness',
      'warm': 'Comfort, security, approachability',
      'cold': 'Logic, precision, clarity',
      'dramatic': 'Impact, grandeur, significance'
    }
    return meanings[mood] || 'Balanced sophistication'
  }

  _accentMeaning(mood, accent) {
    return `Accent color ${accent} adds ${mood === 'calm' ? 'a touch of vitality' : mood === 'energetic' ? 'intensity' : mood === 'luxurious' ? 'warmth and value' : 'visual interest'}`
  }

  _generateRecommendations(primary, secondary, style) {
    const recs = []
    const mainRecs = {
      'mysterious': 'Use shadow play and reveal animations. Keep colors dark with strategic accent lighting.',
      'energetic': 'Use dynamic motion with fast transitions. Bright accent colors on dark backgrounds.',
      'calm': 'Use slow, gentle animations with generous whitespace. Soft color gradients.',
      'luxurious': 'Use cinematic motion with gold accents. Premium transitions with slow reveals.',
      'playful': 'Use bouncy easing and bright colors. Organic shapes and whimsical micro-interactions.',
      'futuristic': 'Use glitch transitions and neon glow. Tech-inspired motion with precision.',
      'dramatic': 'Use epic camera movements and dramatic timing. High contrast with atmospheric effects.'
    }
    if (mainRecs[primary]) recs.push(mainRecs[primary])
    if (secondary.length > 0) {
      recs.push(`Blend with ${secondary.join(' and ')} influences for depth`)
    }
    recs.push(`Texture direction: ${style.texture}`)
    recs.push(`Lighting approach: ${style.lighting}`)
    return recs
  }

  _generateMoodVectors(primary, secondary) {
    const vectors = {
      'mysterious': { arousal: -0.3, valence: -0.2, dominance: 0.1, energy: 0.2 },
      'energetic': { arousal: 0.9, valence: 0.7, dominance: 0.6, energy: 0.9 },
      'calm': { arousal: -0.7, valence: 0.6, dominance: -0.3, energy: -0.6 },
      'luxurious': { arousal: -0.1, valence: 0.5, dominance: 0.4, energy: 0.1 },
      'playful': { arousal: 0.6, valence: 0.8, dominance: 0.2, energy: 0.7 },
      'futuristic': { arousal: 0.5, valence: 0.3, dominance: 0.5, energy: 0.6 },
      'dramatic': { arousal: 0.4, valence: -0.3, dominance: 0.7, energy: 0.5 },
      'dark': { arousal: -0.5, valence: -0.6, dominance: 0.3, energy: 0.1 },
      'light': { arousal: -0.4, valence: 0.7, dominance: -0.2, energy: -0.3 },
      'warm': { arousal: -0.2, valence: 0.7, dominance: 0.1, energy: 0.0 },
      'cold': { arousal: -0.3, valence: 0.1, dominance: 0.3, energy: -0.2 },
      'nostalgic': { arousal: -0.4, valence: 0.4, dominance: -0.2, energy: -0.3 },
      'corporate': { arousal: -0.3, valence: 0.3, dominance: 0.4, energy: 0.0 },
      'romantic': { arousal: 0.3, valence: 0.8, dominance: -0.1, energy: 0.2 },
      'aggressive': { arousal: 0.8, valence: -0.5, dominance: 0.8, energy: 0.9 }
    }
    const base = vectors[primary] || { arousal: 0, valence: 0, dominance: 0, energy: 0 }
    if (secondary.length > 0) {
      for (const sec of secondary) {
        const secVec = vectors[sec]
        if (secVec) {
          base.arousal = (base.arousal + secVec.arousal) / 2
          base.valence = (base.valence + secVec.valence) / 2
        }
      }
    }
    return base
  }

  _fuseMoodTranslations(translations) {
    if (translations.length === 0) return this._translateFromText('neutral')
    if (translations.length === 1) return translations[0]
    const primaryMoods = translations.map(t => t.primary)
    const moodCounts = {}
    primaryMoods.forEach(m => { moodCounts[m] = (moodCounts[m] || 0) + 1 })
    const dominantMood = Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0][0]
    return translations.find(t => t.primary === dominantMood) || translations[0]
  }

  _calculateConfidence(text, primary) {
    const keywords = this.moodKeywords[primary]
    if (!keywords) return 0.4
    const matches = keywords.filter(kw => text.includes(kw)).length
    return Math.min(0.4 + matches * 0.15, 0.95)
  }

  _cacheResult(text, translation) {
    const key = text.slice(0, 100)
    if (this.translationCache.size > 100) {
      const first = this.translationCache.keys().next().value
      this.translationCache.delete(first)
    }
    this.translationCache.set(key, { data: translation, timestamp: Date.now() })
  }

  getMoodStyleMap() {
    return { ...this.moodStyleMap }
  }

  getMoodKeywords() {
    return { ...this.moodKeywords }
  }

  registerMood(mood, config) {
    this.moodStyleMap[mood] = config.style
    this.moodKeywords[mood] = config.keywords
  }

  destroy() {
    this.translationCache.clear()
  }
}

module.exports = { MoodToStyleTranslator, MOOD_STYLE_MAP, MOOD_KEYWORDS }
