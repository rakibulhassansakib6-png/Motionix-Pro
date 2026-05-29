class CreativeDirectorService {
  constructor(providerManager) {
    this.providerManager = providerManager
    this._providerManagerUnused = true
    this.directionHistory = []
    this.maxHistory = 100
  }

  async proposeDirections(prompt, context = {}) {
    const { styleProfile, references, mood, constraints } = context
    const sessionId = 'dir_' + Date.now()

    const directions = await this._generateDirections(prompt, styleProfile, mood, constraints)
    const compared = this._compareDirections(directions)
    const tradeoffs = this._analyzeTradeoffs(directions)
    const recommendation = this._recommendDirection(directions, compared, context)

    const result = {
      sessionId,
      prompt,
      directions,
      comparison: compared,
      tradeoffs,
      recommendation,
      directionCount: directions.length,
      generatedAt: Date.now()
    }

    this.directionHistory.push(result)
    if (this.directionHistory.length > this.maxHistory) this.directionHistory.shift()
    return result
  }

  async _generateDirections(prompt, styleProfile, mood, constraints) {
    const directions = []

    const directionArchetypes = [
      {
        name: 'Premium Minimal Cinematic Reveal',
        style: 'premium-elegant',
        pacing: 'slow-cinematic',
        energy: 0.25,
        description: 'Slow-building cinematic reveal with premium minimal aesthetics. Uses elegant typography, generous negative space, and deliberate pacing to create sophisticated brand presence.',
        tone: 'sophisticated, exclusive, deliberate',
        useCase: 'Luxury brands, high-end product launches, premium service announcements'
      },
      {
        name: 'High-Energy Rhythmic Typography',
        style: 'bold-vibrant',
        pacing: 'fast-dynamic',
        energy: 0.85,
        description: 'Dynamic kinetic typography driven by rhythmic pacing. Bold typography, vibrant colors, and energetic transitions create excitement and youthful energy.',
        tone: 'energetic, playful, confident',
        useCase: 'Youth brands, entertainment, sports, music, social media campaigns'
      },
      {
        name: 'Atmospheric Emotional Storytelling',
        style: 'cinematic-epic',
        pacing: 'moderate-balanced',
        energy: 0.6,
        description: 'Narrative-driven atmospheric storytelling with emotional arc. Uses cinematic camera language, emotional pacing, and rich visual depth to tell compelling stories.',
        tone: 'emotional, epic, immersive',
        useCase: 'Film trailers, brand storytelling, nonprofit campaigns, product narratives'
      },
      {
        name: 'Tech-Futuristic Precision Motion',
        style: 'tech-futuristic',
        pacing: 'fast-dynamic',
        energy: 0.8,
        description: 'Precision motion with futuristic tech aesthetics. Glitch transitions, geometric typography, and technical camera movements create cutting-edge digital feel.',
        tone: 'innovative, precise, futuristic',
        useCase: 'Tech products, SaaS launches, gaming, digital platforms, AR/VR experiences'
      },
      {
        name: 'Editorial Sophisticated Narrative',
        style: 'editorial-sophisticated',
        pacing: 'moderate-balanced',
        energy: 0.35,
        description: 'Editorial-style motion with sophisticated typographic hierarchy. Clean composition, thoughtful pacing, and refined visual language convey authority and trust.',
        tone: 'authoritative, refined, trustworthy',
        useCase: 'Corporate communications, thought leadership, editorial content, financial services'
      },
      {
        name: 'Organic Fluid Brand Experience',
        style: 'organic-natural',
        pacing: 'moderate-balanced',
        energy: 0.4,
        description: 'Fluid organic motion with natural aesthetics. Morph transitions, flowing camera movements, and organic color palettes create warm, authentic brand experiences.',
        tone: 'warm, authentic, natural',
        useCase: 'Lifestyle brands, wellness, food & beverage, sustainable products, hospitality'
      }
    ]

    for (const archetype of directionArchetypes) {
      directions.push({
        id: `direction_${archetype.name.toLowerCase().replace(/\s+/g, '-')}`,
        name: archetype.name,
        style: archetype.style,
        pacing: archetype.pacing,
        energy: archetype.energy,
        description: archetype.description,
        tone: archetype.tone,
        useCase: archetype.useCase,
        suitability: this._calculateSuitability(archetype, prompt, styleProfile, mood),
        keyElements: this._getKeyElements(archetype.style),
        motionSignature: this._getMotionSignature(archetype.style),
        typographyDirection: this._getTypographyDirection(archetype.style),
        colorDirection: this._getColorDirection(archetype.style),
        cameraLanguage: this._getCameraLanguage(archetype.style),
        transitionStyle: this._getTransitionStyle(archetype.style),
        estimatedComplexity: this._estimateComplexity(archetype.style)
      })
    }

    return directions.sort((a, b) => b.suitability.overall - a.suitability.overall)
  }

  _calculateSuitability(archetype, prompt, styleProfile, mood) {
    let score = 0.5
    const promptLower = (prompt || '').toLowerCase()
    const moodLower = (mood || '').toLowerCase()
    const styleStr = styleProfile ? JSON.stringify(styleProfile).toLowerCase() : ''

    const styleKeywords = {
      'premium-elegant': ['luxury', 'premium', 'elegant', 'high-end', 'sophisticated', 'exclusive', 'refined'],
      'bold-vibrant': ['bold', 'energetic', 'vibrant', 'fun', 'playful', 'colorful', 'youthful', 'dynamic'],
      'cinematic-epic': ['cinematic', 'dramatic', 'epic', 'story', 'narrative', 'emotional', 'atmospheric', 'powerful'],
      'tech-futuristic': ['tech', 'futuristic', 'digital', 'innovation', 'cutting-edge', 'modern', 'sci-fi'],
      'editorial-sophisticated': ['corporate', 'professional', 'editorial', 'sophisticated', 'authority', 'trust'],
      'organic-natural': ['organic', 'natural', 'authentic', 'warm', 'earthy', 'sustainable', 'flowing']
    }

    const keywords = styleKeywords[archetype.style] || []
    for (const kw of keywords) {
      if (promptLower.includes(kw)) score += 0.08
      if (moodLower.includes(kw)) score += 0.1
      if (styleStr.includes(kw)) score += 0.12
    }

    if (promptLower.includes(archetype.style.replace('-', ' '))) score += 0.2

    const confidence = Math.min(score, 1)

    return {
      overall: Math.round(confidence * 100) / 100,
      promptRelevance: Math.round((keywords.filter(k => promptLower.includes(k)).length / Math.max(keywords.length, 1)) * 100) / 100,
      moodAlignment: Math.round((keywords.filter(k => moodLower.includes(k)).length / Math.max(keywords.length, 1)) * 100) / 100,
      styleMatch: styleProfile ? Math.round((keywords.filter(k => styleStr.includes(k)).length / Math.max(keywords.length, 1)) * 100) / 100 : 0
    }
  }

  _compareDirections(directions) {
    if (directions.length < 2) return { summary: 'Single direction — no comparison needed' }

    const dimensions = ['energy', 'pace', 'complexity', 'formality', 'warmth']
    const comparisonMatrix = []

    for (let i = 0; i < directions.length; i++) {
      for (let j = i + 1; j < directions.length; j++) {
        const a = directions[i]
        const b = directions[j]
        const contrast = {}
        for (const dim of dimensions) {
          const aVal = this._getDimensionValue(a, dim)
          const bVal = this._getDimensionValue(b, dim)
          contrast[dim] = {
            a: aVal,
            b: bVal,
            difference: Math.round(Math.abs(aVal - bVal) * 100) / 100
          }
        }
        comparisonMatrix.push({
          a: a.name,
          b: b.name,
          contrast,
          overallContrast: Math.round(Object.values(contrast).reduce((s, c) => s + c.difference, 0) / dimensions.length * 100) / 100
        })
      }
    }

    const sorted = [...directions].sort((a, b) => b.suitability.overall - a.suitability.overall)
    return {
      comparisonMatrix,
      ranking: sorted.map((d, i) => ({ rank: i + 1, name: d.name, score: d.suitability.overall })),
      summary: `${sorted[0].name} ranks highest based on ${this._getDimensionSummary(sorted[0], sorted[1])}`
    }
  }

  _getDimensionValue(direction, dimension) {
    const map = {
      'energy': direction.energy || 0.5,
      'pace': { 'slow-cinematic': 0.25, 'moderate-balanced': 0.5, 'fast-dynamic': 0.8, 'rhythmic-pulse': 0.65 }[direction.pacing] || 0.5,
      'complexity': this._estimateComplexity(direction.style),
      'formality': { 'editorial-sophisticated': 0.9, 'premium-elegant': 0.85, 'cinematic-epic': 0.6, 'tech-futuristic': 0.5, 'organic-natural': 0.3, 'bold-vibrant': 0.2 }[direction.style] || 0.5,
      'warmth': { 'organic-natural': 0.85, 'premium-elegant': 0.6, 'bold-vibrant': 0.5, 'cinematic-epic': 0.4, 'editorial-sophisticated': 0.3, 'tech-futuristic': 0.15 }[direction.style] || 0.5
    }
    return map[dimension] || 0.5
  }

  _analyzeTradeoffs(directions) {
    if (directions.length < 2) return []

    const tradeoffs = []
    const pairs = [
      ['Premium Minimal Cinematic Reveal', 'High-Energy Rhythmic Typography'],
      ['Atmospheric Emotional Storytelling', 'Tech-Futuristic Precision Motion'],
      ['Editorial Sophisticated Narrative', 'Organic Fluid Brand Experience']
    ]

    for (const [a, b] of pairs) {
      const dirA = directions.find(d => d.name === a)
      const dirB = directions.find(d => d.name === b)
      if (!dirA || !dirB) continue

      tradeoffs.push({
        optionA: {
          name: dirA.name,
          style: dirA.style,
          gain: `${dirA.style === 'premium-elegant' ? 'Strong brand authority with premium positioning' :
            dirA.style === 'cinematic-epic' ? 'Emotional depth and narrative resonance' :
            dirA.style === 'editorial-sophisticated' ? 'Professional credibility and trust' : 'Authentic emotional connection'}`,
          loss: `${dirA.energy < 0.4 ? 'Lower visual energy may not capture attention in fast-scrolling contexts' :
            dirA.pacing === 'slow-cinematic' ? 'May feel too slow for short-form content platforms' : 'Requires more production complexity'}`
        },
        optionB: {
          name: dirB.name,
          style: dirB.style,
          gain: `${dirB.style === 'bold-vibrant' ? 'Maximum attention capture with high energy' :
            dirB.style === 'tech-futuristic' ? 'Cutting-edge innovation perception' :
            dirB.style === 'organic-natural' ? 'Warm approachable brand personality' : 'Distinctive visual language'}`,
          loss: `${dirB.energy > 0.7 ? 'May feel overwhelming for premium/subtle brand contexts' :
            dirB.energy > 0.6 ? 'Higher production costs and complexity' : 'May not stand out in competitive contexts'}`
        },
        creativeTradeoff: `${dirA.name} prioritizes ${dirA.energy < 0.4 ? 'refinement and restraint' : 'emotional resonance'} while ${dirB.name} prioritizes ${dirB.energy > 0.7 ? 'energy and attention capture' : 'authentic connection'}`
      })
    }

    return tradeoffs
  }

  _recommendDirection(directions, comparison, context) {
    if (directions.length === 0) return null

    const topDirections = directions.slice(0, 3)

    return {
      primary: {
        name: topDirections[0].name,
        style: topDirections[0].style,
        confidence: topDirections[0].suitability.overall,
        reasoning: this._generateRecommendationReasoning(topDirections[0], context)
      },
      alternatives: topDirections.slice(1).map(d => ({
        name: d.name,
        style: d.style,
        confidence: d.suitability.overall,
        whenToUse: d.energy > 0.7 ? 'When audience energy and attention capture are primary goals' :
          d.energy < 0.3 ? 'When brand sophistication and premium positioning matter most' :
          'When balanced emotional connection and narrative are needed'
      })),
      creativeRationale: this._generateCreativeRationale(topDirections, context)
    }
  }

  _generateRecommendationReasoning(direction, context) {
    const prompt = (context.prompt || '').toLowerCase()
    const parts = []

    if (direction.suitability.promptRelevance > 0.3) {
      parts.push(`Strong alignment with creative brief`)
    }
    if (direction.suitability.moodAlignment > 0.3) {
      parts.push(`matches intended mood direction`)
    }
    if (direction.energy < 0.4) {
      parts.push('premium pacing suits high-attention viewing environments')
    } else if (direction.energy > 0.7) {
      parts.push('dynamic energy captures audience attention effectively')
    } else {
      parts.push('balanced energy provides narrative versatility')
    }

    return parts.join(', ')
  }

  _generateCreativeRationale(topDirections, context) {
    if (topDirections.length < 2) return 'Single direction identified based on creative brief alignment.'

    const primary = topDirections[0]
    const secondary = topDirections[1]

    return `${primary.name} offers the strongest ${primary.suitability.overall > 0.6 ? 'alignment' : 'potential'} with your creative brief. ${secondary.name} provides a compelling alternative with ${secondary.energy > 0.6 ? 'higher energy' : 'different emotional tone'} if audience response data suggests adjustment.`
  }

  _getKeyElements(style) {
    const map = {
      'premium-elegant': ['negative_space', 'refined_typography', 'subtle_texture', 'warm_lighting', 'depth_layering'],
      'bold-vibrant': ['color_contrast', 'kinetic_type', 'dynamic_shapes', 'pattern_overlays', 'gradient_meshes'],
      'cinematic-epic': ['depth_composition', 'atmospheric_lighting', 'emotional_pacing', 'camera_movement', 'narrative_elements'],
      'tech-futuristic': ['geometric_grids', 'neon_accents', 'glitch_texture', 'holographic_elements', 'precision_lines'],
      'editorial-sophisticated': ['typographic_hierarchy', 'clean_grid', 'white_space', 'refined_palette', 'structured_layout'],
      'organic-natural': ['fluid_shapes', 'organic_textures', 'warm_gradients', 'natural_motion', 'soft_lighting']
    }
    return map[style] || ['balanced_composition', 'clean_typography', 'coherent_color']
  }

  _getMotionSignature(style) {
    const map = {
      'premium-elegant': 'Slow deliberate float with controlled camera drift and gentle parallax depth',
      'bold-vibrant': 'Dynamic kinetic bursts with elastic easing and rapid-paced rhythmic timing',
      'cinematic-epic': 'Push-in reveals with emotional pacing, orbital camera work, and dramatic depth shifts',
      'tech-futuristic': 'Precision mechanical motion with glitch accents, morph transitions, and technical timing',
      'editorial-sophisticated': 'Clean reveal motion with subtle parallax, refined easing, and structured timing',
      'organic-natural': 'Fluid morphing motion with organic easing, gentle floating, and natural acceleration'
    }
    return map[style] || 'Balanced motion with smooth easing'
  }

  _getTypographyDirection(style) {
    const map = {
      'premium-elegant': 'Serif editorial with generous tracking and refined weight hierarchy',
      'bold-vibrant': 'Bold display with tight tracking, variable font animation, and kinetic treatment',
      'cinematic-epic': 'Modern sans-serif with cinematic weight, dramatic scale contrast, and atmospheric treatment',
      'tech-futuristic': 'Tech grotesk with tight spacing, geometric precision, and digital treatment',
      'editorial-sophisticated': 'Classic serif or refined sans with clear hierarchy and editorial layout',
      'organic-natural': 'Organic handwritten or soft sans with natural rhythm and warm character'
    }
    return map[style] || 'Clean contemporary typography'
  }

  _getColorDirection(style) {
    const map = {
      'premium-elegant': 'Monochromatic dark with warm metallic accents and rich shadow depth',
      'bold-vibrant': 'High-saturation complementary palette with vibrant accent pops',
      'cinematic-epic': 'Teal-orange cinematic grade with atmospheric color and emotional temperature shifts',
      'tech-futuristic': 'Dark backgrounds with electric cyan and magenta neon accents',
      'editorial-sophisticated': 'Neutral refined palette with accent color for hierarchy',
      'organic-natural': 'Earth tones with warm organic gradients and natural color harmony'
    }
    return map[style] || 'Balanced professional palette'
  }

  _getCameraLanguage(style) {
    const map = {
      'premium-elegant': 'Slow dolly push-ins with gentle pan reveals and controlled drift',
      'bold-vibrant': 'Dynamic whip pans, Dutch angles, and energetic tracking shots',
      'cinematic-epic': 'Cinematic push-ins, orbital reveals, crane shots, and dramatic depth transitions',
      'tech-futuristic': 'Precision tracking, glitch camera jumps, and technical pan movements',
      'editorial-sophisticated': 'Subtle parallax slides, clean pans, and structured camera movement',
      'organic-natural': 'Floating camera with fluid organic movement and gentle depth transitions'
    }
    return map[style] || 'Balanced camera with moderate movement'
  }

  _getTransitionStyle(style) {
    const map = {
      'premium-elegant': 'Soft fades and elegant light leak transitions',
      'bold-vibrant': 'Dynamic wipes, energetic slides, and morph transitions',
      'cinematic-epic': 'Cinematic dissolves, dramatic wipes, and emotional fade transitions',
      'tech-futuristic': 'Glitch cuts, morph transitions, and digital displacement effects',
      'editorial-sophisticated': 'Clean crossfades and dissolve transitions',
      'organic-natural': 'Fluid morph transitions and organic dissolve blends'
    }
    return map[style] || 'Standard crossfades and cuts'
  }

  _estimateComplexity(style) {
    const map = {
      'premium-elegant': 0.4,
      'bold-vibrant': 0.7,
      'cinematic-epic': 0.8,
      'tech-futuristic': 0.75,
      'editorial-sophisticated': 0.5,
      'organic-natural': 0.45
    }
    return map[style] || 0.5
  }

  _getDimensionSummary(direction, alternative) {
    const diffs = []
    if (direction.energy !== alternative.energy) {
      diffs.push(`${direction.energy > alternative.energy ? 'higher' : 'lower'} energy (${direction.energy} vs ${alternative.energy})`)
    }
    if (direction.pacing !== alternative.pacing) {
      diffs.push(`${direction.pacing} pacing vs ${alternative.pacing}`)
    }
    return diffs.join(', ') || 'similar characteristics'
  }

  getDirectionHistory(count = 20) {
    return this.directionHistory.slice(-count).map(d => ({
      sessionId: d.sessionId,
      prompt: d.prompt,
      directionCount: d.directionCount,
      primaryDirection: d.directions[0]?.name,
      topConfidence: d.directions[0]?.suitability?.overall,
      generatedAt: d.generatedAt
    }))
  }

  destroy() {
    this.directionHistory = []
  }
}

module.exports = { CreativeDirectorService }
