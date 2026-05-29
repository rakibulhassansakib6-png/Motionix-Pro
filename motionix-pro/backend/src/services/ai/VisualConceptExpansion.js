class VisualConceptExpansion {
  constructor() {
    this.expansionSessions = new Map()
    this.cache = new Map()
    this.defaultConfig = {
      maxVariations: 3,
      includeMoodboard: true,
      includeColorPalette: true,
      includeMotionDirection: true,
      expansionDepth: 'moderate'
    }
  }

  async expand(concept, config = {}) {
    const cfg = { ...this.defaultConfig, ...config }
    const conceptText = typeof concept === 'string' ? concept : concept.description || concept.prompt || ''
    const baseProfile = concept.styleProfile || {}

    const visualLanguage = this._expandVisualLanguage(conceptText, baseProfile, cfg)
    const colorSystem = this._expandColorSystem(conceptText, baseProfile, cfg)
    const typography = this._expandTypography(conceptText, baseProfile, cfg)
    const composition = this._expandComposition(conceptText, baseProfile, cfg)
    const motionDirection = cfg.includeMotionDirection ? this._expandMotionDirection(conceptText, baseProfile) : null
    const variations = this._generateVariations(conceptText, baseProfile, cfg)
    const moodboard = cfg.includeMoodboard ? this._generateMoodboard(conceptText, visualLanguage, colorSystem) : null

    return {
      id: `expansion_${Date.now()}`,
      originalConcept: conceptText,
      expansion: {
        visualLanguage,
        colorSystem,
        typography,
        composition,
        motionDirection
      },
      variations,
      moodboard,
      confidence: 0.7,
      metadata: {
        depth: cfg.expansionDepth,
        variationsCount: variations.length,
        expandedAt: Date.now()
      }
    }
  }

  async expandWithReferences(concept, references, config = {}) {
    const base = await this.expand(concept, config)
    const refInsights = this._extractReferenceInsights(references)
    const fused = this._fuseWithReferenceInsights(base, refInsights)
    return {
      ...fused,
      referenceInformed: true,
      referenceCount: references.length,
      confidence: Math.min(base.confidence + 0.1, 1.0)
    }
  }

  _expandVisualLanguage(concept, styleProfile, config) {
    const lower = concept.toLowerCase()
    const base = styleProfile.primary || this._inferPrimary(lower)
    const keywords = styleProfile.visualKeywords || this._extractKeywords(lower)
    const language = {
      primary: base,
      keywords,
      aesthetic: this._inferAesthetic(base, lower),
      texturePalette: this._inferTextures(base, lower),
      shapeLanguage: this._inferShapes(base, lower),
      lightingStyle: this._inferLighting(base, lower),
      designPrinciples: this._inferPrinciples(base)
    }
    if (config.expansionDepth === 'deep') {
      language.historicalReferences = this._inferHistoricalRefs(base)
      language.culturalContext = this._inferCulturalContext(base)
    }
    return language
  }

  _expandColorSystem(concept, styleProfile, config) {
    const lower = concept.toLowerCase()
    const mood = styleProfile.colorMood || this._inferColorMood(lower)
    return {
      mood,
      palette: this._generatePalette(mood),
      harmony: this._inferHarmony(lower),
      contrast: this._inferColorContrast(lower),
      gradients: this._generateGradients(mood),
      usage: {
        primary: '60% of visual area',
        secondary: '30% of visual area',
        accent: '10% of visual area'
      },
      psychology: this._colorPsychology(mood)
    }
  }

  _expandTypography(concept, styleProfile, config) {
    const lower = concept.toLowerCase()
    const style = styleProfile.typography || this._inferTypographyStyle(lower)
    return {
      style,
      hierarchy: ['Display', 'Heading', 'Subheading', 'Body', 'Caption', 'Meta'],
      pairing: this._suggestPairing(style),
      scale: this._generateScale(style),
      treatment: this._inferTreatment(style, lower),
      animationFriendly: true
    }
  }

  _expandComposition(concept, styleProfile, config) {
    const lower = concept.toLowerCase()
    return {
      layout: this._inferLayout(lower),
      grid: this._inferGrid(lower),
      depth: this._inferDepth(lower),
      framing: this._inferFraming(lower),
      hierarchy: this._inferHierarchy(lower),
      balance: this._inferBalance(lower),
      whitespace: this._inferWhitespace(lower)
    }
  }

  _expandMotionDirection(concept, styleProfile) {
    const lower = concept.toLowerCase()
    return {
      pacing: this._inferPacing(lower),
      easing: this._inferEasing(lower),
      transitions: this._inferTransitions(lower),
      camera: this._inferCamera(lower),
      complexity: /complex|intricate|detailed|rich/i.test(lower) ? 'complex' : /simple|minimal|subtle/i.test(lower) ? 'simple' : 'moderate',
      animationPrinciples: this._applyAnimationPrinciples(styleProfile.primary || this._inferPrimary(lower))
    }
  }

  _generateVariations(concept, styleProfile, config) {
    const count = Math.min(config.maxVariations, 5)
    const base = styleProfile.primary || this._inferPrimary(concept.toLowerCase())
    const variations = []
    const variationStyles = this._getVariationStyles(base, count)
    for (let i = 0; i < variationStyles.length; i++) {
      const vs = variationStyles[i]
      variations.push({
        name: `Variation ${i + 1}: ${vs.name}`,
        style: vs.style,
        description: vs.description,
        keyDifference: vs.difference,
        confidence: 0.7 - i * 0.1,
        motionAdaptation: vs.motionStyle
      })
    }
    return variations
  }

  _generateMoodboard(concept, visualLanguage, colorSystem) {
    return {
      colorSwatches: colorSystem.palette.map(c => ({ hex: c, weight: 'primary' })),
      styleKeywords: visualLanguage.keywords,
      textureSuggestions: visualLanguage.texturePalette,
      referenceDirection: `${visualLanguage.primary} ${visualLanguage.aesthetic}`,
      visualThemes: this._extractThemes(concept)
    }
  }

  _inferPrimary(lower) {
    if (/minimal|clean|simple/i.test(lower)) return 'minimal'
    if (/futuristic|tech|sci-fi|neon/i.test(lower)) return 'futuristic'
    if (/organic|natural|fluid|biophilic/i.test(lower)) return 'organic'
    if (/luxury|premium|elegant|high-end/i.test(lower)) return 'luxury'
    if (/brutalist|bold|raw|industrial/i.test(lower)) return 'brutalist'
    if (/vintage|retro|classic|nostalgic/i.test(lower)) return 'vintage'
    if (/playful|fun|colorful|whimsical/i.test(lower)) return 'playful'
    if (/dark|moody|dramatic|gothic/i.test(lower)) return 'dark'
    if (/corporate|business|professional/i.test(lower)) return 'corporate'
    return 'contemporary'
  }

  _extractKeywords(lower) {
    const keywords = []
    if (/gradient/i.test(lower)) keywords.push('gradients')
    if (/glassmorphism|glass/i.test(lower)) keywords.push('glassmorphism')
    if (/neumorphism/i.test(lower)) keywords.push('neumorphism')
    if (/3d|depth|dimensional/i.test(lower)) keywords.push('three-dimensional')
    if (/particle|dot|grain/i.test(lower)) keywords.push('particle-effects')
    if (/typography|type/i.test(lower)) keywords.push('typography-heavy')
    if (/grid|modular|system/i.test(lower)) keywords.push('grid-system')
    if (/asymmetric|broken/i.test(lower)) keywords.push('asymmetric')
    if (keywords.length === 0) keywords.push('modern')
    return keywords
  }

  _inferAesthetic(primary, lower) {
    const map = {
      'minimal': 'clean-functional',
      'futuristic': 'sleek-innovative',
      'organic': 'flowing-natural',
      'luxury': 'refined-opulent',
      'brutalist': 'bold-raw',
      'vintage': 'warm-nostalgic',
      'playful': 'vibrant-whimsical',
      'dark': 'moody-atmospheric',
      'corporate': 'polished-professional',
      'contemporary': 'modern-clean'
    }
    return map[primary] || 'contemporary-clean'
  }

  _inferTextures(primary, lower) {
    const map = {
      'minimal': ['smooth-matte', 'subtle-grain'],
      'futuristic': ['glass', 'reflective', 'holographic'],
      'organic': ['natural-fiber', 'organic-paper', 'stone'],
      'luxury': ['velvet', 'brushed-metal', 'marble'],
      'brutalist': ['raw-concrete', 'rough-texture', 'industrial'],
      'vintage': ['aged-paper', 'grainy-film', 'distressed'],
      'playful': ['glossy', 'iridescent', 'rubber'],
      'dark': ['smoke', 'shadow', 'velvet-dark'],
      'corporate': ['smooth-matte', 'brushed-aluminum']
    }
    return map[primary] || ['smooth', 'matte']
  }

  _inferShapes(primary, lower) {
    const map = {
      'minimal': ['geometric', 'rectilinear'],
      'futuristic': ['angular', 'dynamic', 'faceted'],
      'organic': ['curvilinear', 'biomorphic', 'flowing'],
      'luxury': ['ornate', 'curved', 'symmetrical'],
      'brutalist': ['blocky', 'angular', 'monolithic'],
      'vintage': ['rounded', 'decorative', 'ornamental'],
      'playful': ['rounded', 'organic', 'irregular'],
      'dark': ['angular', 'sharp', 'gothic']
    }
    return map[primary] || ['geometric']
  }

  _inferLighting(primary, lower) {
    const map = {
      'minimal': 'soft-diffuse-natural',
      'futuristic': 'neon-holographic-tech',
      'organic': 'warm-natural-dappled',
      'luxury': 'dramatic-directional-gold',
      'brutalist': 'harsh-industrial-top-down',
      'vintage': 'warm-incandescent-soft',
      'playful': 'bright-colorful-studio',
      'dark': 'low-key-dramatic-shadow'
    }
    return map[primary] || 'soft-ambient'
  }

  _inferPrinciples(primary) {
    const base = ['hierarchy', 'balance', 'contrast', 'unity']
    if (primary === 'minimal') base.push('whitespace', 'simplicity')
    if (primary === 'luxury') base.push('rhythm', 'emphasis')
    if (primary === 'brutalist') base.push('raw-honesty', 'function')
    return base
  }

  _inferHistoricalRefs(primary) {
    const map = {
      'minimal': 'Swiss Design, Bauhaus, International Style',
      'futuristic': 'Cyberpunk, Synthwave, Vaporwave',
      'organic': 'Art Nouveau, Biophilic Design',
      'luxury': 'Art Deco, Baroque, Rococo',
      'brutalist': 'Brutalist Architecture, Soviet Design',
      'vintage': 'Mid-Century Modern, Art Deco',
      'dark': 'German Expressionism, Film Noir'
    }
    return map[primary] || 'Contemporary Design'
  }

  _inferCulturalContext(primary) {
    const map = {
      'minimal': 'Japanese, Scandinavian',
      'futuristic': 'East Asian Tech Culture',
      'organic': 'Nordic, Japanese',
      'luxury': 'European Classical',
      'brutalist': 'Eastern European, British',
      'vintage': 'American Mid-Century'
    }
    return map[primary] || 'Global Contemporary'
  }

  _inferColorMood(lower) {
    if (/dark|black|night|shadow|moody/i.test(lower)) return 'dark-premium'
    if (/neon|vibrant|bright|saturated|electric/i.test(lower)) return 'vibrant-neon'
    if (/pastel|soft|muted|gentle|delicate/i.test(lower)) return 'soft-pastel'
    if (/warm|gold|sunset|earthy|amber/i.test(lower)) return 'warm-earth'
    if (/cool|blue|ocean|icy|steel|tech/i.test(lower)) return 'cool-tech'
    if (/light|white|clean|bright|airy/i.test(lower)) return 'light-clean'
    if (/monochrome|black.?white|grayscale/i.test(lower)) return 'monochrome'
    return 'neutral-balanced'
  }

  _generatePalette(mood) {
    const palettes = {
      'dark-premium': ['#0a0a0a', '#1a1a2e', '#16213e', '#e2b714', '#ffffff'],
      'vibrant-neon': ['#0d0221', '#3c096c', '#5a189a', '#ff6d00', '#00f5d4'],
      'soft-pastel': ['#f8f9fa', '#e9ecef', '#dee2e6', '#f72585', '#b5179e'],
      'warm-earth': ['#2b2d42', '#8d99ae', '#d4a373', '#ccd5ae', '#fefae0'],
      'cool-tech': ['#0f172a', '#1e293b', '#3b82f6', '#06b6d4', '#e2e8f0'],
      'light-clean': ['#ffffff', '#f8fafc', '#e2e8f0', '#64748b', '#0f172a'],
      'monochrome': ['#000000', '#333333', '#666666', '#999999', '#ffffff'],
      'neutral-balanced': ['#1a1a2e', '#16213e', '#0f3460', '#e94560', '#ffffff']
    }
    return palettes[mood] || palettes['neutral-balanced']
  }

  _inferHarmony(lower) {
    if (/complementary|contrast|opposite/i.test(lower)) return 'complementary'
    if (/analogous|similar|harmonious/i.test(lower)) return 'analogous'
    if (/triadic|three|vibrant/i.test(lower)) return 'triadic'
    if (/monochrome|single|one.?color/i.test(lower)) return 'monochromatic'
    return 'complementary-analogous'
  }

  _inferColorContrast(lower) {
    if (/high.?contrast|bold|dramatic|stark/i.test(lower)) return 'high'
    if (/subtle|soft|gentle|low/i.test(lower)) return 'low'
    return 'medium'
  }

  _generateGradients(mood) {
    const gradients = {
      'dark-premium': ['linear-gradient(135deg, #0a0a0a, #1a1a2e)', 'linear-gradient(135deg, #16213e, #0f3460)'],
      'vibrant-neon': ['linear-gradient(135deg, #0d0221, #3c096c)', 'linear-gradient(135deg, #5a189a, #ff6d00)'],
      'warm-earth': ['linear-gradient(135deg, #2b2d42, #8d99ae)', 'linear-gradient(135deg, #d4a373, #ccd5ae)'],
      'cool-tech': ['linear-gradient(135deg, #0f172a, #1e293b)', 'linear-gradient(135deg, #3b82f6, #06b6d4)']
    }
    return gradients[mood] || ['linear-gradient(135deg, #1a1a2e, #16213e)']
  }

  _colorPsychology(mood) {
    const map = {
      'dark-premium': 'Power, sophistication, depth',
      'vibrant-neon': 'Energy, innovation, urgency',
      'soft-pastel': 'Calm, gentleness, approachability',
      'warm-earth': 'Stability, comfort, reliability',
      'cool-tech': 'Trust, logic, professionalism',
      'light-clean': 'Clarity, openness, purity',
      'monochrome': 'Timelessness, focus, authority'
    }
    return map[mood] || 'Balance, harmony, neutrality'
  }

  _inferTypographyStyle(lower) {
    if (/serif|elegant|classic|editorial|traditional/i.test(lower)) return 'serif-elegant'
    if (/sans.?serif|modern|clean|geometric|minimal/i.test(lower)) return 'sans-geometric'
    if (/display|decorative|bold|headline|dramatic/i.test(lower)) return 'display-bold'
    if (/mono|monospace|code|tech|typewriter/i.test(lower)) return 'mono-tech'
    if (/script|handwritten|cursive|calligraphy/i.test(lower)) return 'script-elegant'
    return 'sans-geometric'
  }

  _suggestPairing(style) {
    const pairs = {
      'serif-elegant': 'Display serif headings + clean sans-serif body',
      'sans-geometric': 'Geometric sans headings + neutral sans body',
      'display-bold': 'Bold display headings + minimal sans body',
      'mono-tech': 'Monospace headings + clean sans body',
      'script-elegant': 'Script headings + serif body'
    }
    return pairs[style] || 'Sans-serif headings + serif body'
  }

  _generateScale(style) {
    const base = 16
    return {
      h1: base * 3.5,
      h2: base * 2.5,
      h3: base * 1.75,
      h4: base * 1.25,
      body: base,
      small: base * 0.75,
      unit: 'px',
      scale: 'major-third'
    }
  }

  _inferTreatment(style, lower) {
    const treatments = []
    if (/uppercase|caps|all.?caps/i.test(lower)) treatments.push('uppercase')
    if (/letter.?spacing|spaced|wide/i.test(lower)) treatments.push('extended-letter-spacing')
    treatments.push('standard-kerning')
    return treatments
  }

  _inferLayout(lower) {
    if (/grid|modular|card|column/i.test(lower)) return 'grid-based'
    if (/full.?screen|hero|full.?bleed/i.test(lower)) return 'full-bleed'
    if (/split|divided|two.?column/i.test(lower)) return 'split-composition'
    if (/asymmetric|asymmetrical|broken/i.test(lower)) return 'asymmetric-dynamic'
    if (/centered|symmetrical|balanced/i.test(lower)) return 'centered-symmetrical'
    return 'balanced-grid'
  }

  _inferGrid(lower) {
    if (/12.?col|12col|column|grid/i.test(lower)) return '12-column'
    if (/modular|block|card/i.test(lower)) return 'modular-grid'
    if (/free|organic|asymmetric|broken/i.test(lower)) return 'free-form'
    return '8-column'
  }

  _inferDepth(lower) {
    if (/3d|parallax|depth|layered|dimensional/i.test(lower)) return 'multi-layered-deep'
    if (/flat|2d|surface|minimal|clean/i.test(lower)) return 'flat-shallow'
    return 'moderate-layered'
  }

  _inferFraming(lower) {
    if (/close.?up|detail|macro|intimate/i.test(lower)) return 'close-up'
    if (/wide|establishing|landscape|expansive/i.test(lower)) return 'wide'
    if (/portrait|vertical|tall|mobile/i.test(lower)) return 'portrait'
    if (/dynamic|angled|dutch|canted/i.test(lower)) return 'dynamic-angled'
    return 'standard-balanced'
  }

  _inferHierarchy(lower) {
    if (/typography|type.?heavy|display|headline|text/i.test(lower)) return 'type-dominant'
    if (/image|visual|photo|hero|video/i.test(lower)) return 'image-dominant'
    if (/minimal|clean|sparse|simple/i.test(lower)) return 'minimal-sparse'
    if (/complex|rich|dense|detailed/i.test(lower)) return 'rich-dense'
    return 'balanced-hierarchy'
  }

  _inferBalance(lower) {
    if (/symmetrical|even|balanced|formal/i.test(lower)) return 'symmetrical'
    if (/asymmetric|dynamic|offset|tension/i.test(lower)) return 'asymmetric-dynamic'
    if (/radial|circular|centered|spiral/i.test(lower)) return 'radial'
    return 'balanced'
  }

  _inferWhitespace(lower) {
    if (/generous|plenty|ample|lots?.?of/i.test(lower)) return 'generous'
    if (/tight|cramped|dense|compact|minimal/i.test(lower)) return 'tight-minimal'
    return 'moderate'
  }

  _inferPacing(lower) {
    if (/fast|rapid|quick|snappy|energetic|dynamic/i.test(lower)) return 'dynamic-fast'
    if (/slow|gradual|lingering|graceful|cine/i.test(lower)) return 'cinematic-slow'
    if (/moderate|balanced|steady|consistent/i.test(lower)) return 'moderate'
    return 'moderate-cinematic'
  }

  _inferEasing(lower) {
    if (/bounce|elastic|spring|playful|energetic/i.test(lower)) return 'elastic-bounce'
    if (/smooth|fluid|graceful|cine|premium/i.test(lower)) return 'smooth-ease-in-out'
    if (/linear|constant|mechanical|robotic/i.test(lower)) return 'linear'
    return 'ease-out-premium'
  }

  _inferTransitions(lower) {
    const transitions = []
    if (/cinematic|film|dissolve|fade/i.test(lower)) transitions.push('cinematic-fade')
    if (/slide|push|move|reveal/i.test(lower)) transitions.push('slide-reveal')
    if (/morph|transform|shape/i.test(lower)) transitions.push('morph-transform')
    if (/glitch|digital|tech/i.test(lower)) transitions.push('glitch-transition')
    if (transitions.length === 0) transitions.push('cross-fade')
    return transitions
  }

  _inferCamera(lower) {
    if (/dolly|track|follow|smooth|cine/i.test(lower)) return 'cinematic-dolly'
    if (/orbit|360|rotate|spin|around/i.test(lower)) return 'orbital-rotate'
    if (/handheld|camera|real|vérité|shake/i.test(lower)) return 'handheld-verite'
    if (/zoom|push.?in|pull.?out|focus/i.test(lower)) return 'zoom-push'
    return 'smooth-pan-tilt'
  }

  _applyAnimationPrinciples(primary) {
    const principles = ['easing', 'timing', 'anticipation', 'follow-through']
    if (primary === 'minimal') principles.push('subtlety', 'restraint')
    if (primary === 'luxury') principles.push('exaggeration', 'appeal')
    if (primary === 'organic') principles.push('arcs', 'secondary-action')
    if (primary === 'futuristic') principles.push('staging', 'exaggeration')
    return principles
  }

  _getVariationStyles(base, count) {
    const allVariations = [
      { name: 'Premium Minimal', style: 'minimal-luxury', description: 'Clean, refined, whitespace-driven with premium accents', difference: 'Emphasis on restraint and quality over quantity', motionStyle: 'Subtle, smooth, slow-paced' },
      { name: 'Bold Maximalist', style: 'bold-maximal', description: 'Rich, layered, textured with dramatic elements', difference: 'Emphasis on visual richness and depth', motionStyle: 'Dynamic, complex, layered' },
      { name: 'Tech Forward', style: 'futuristic-tech', description: 'Sleek, digital-native with tech aesthetics', difference: 'Emphasis on innovation and digital feel', motionStyle: 'Fast, precise, tech-inspired' },
      { name: 'Organic Natural', style: 'organic-fluid', description: 'Natural, flowing, biomorphic with organic textures', difference: 'Emphasis on natural forms and fluidity', motionStyle: 'Fluid, morphing, slow-paced' },
      { name: 'Dramatic Cinematic', style: 'cinematic-epic', description: 'Film-inspired with dramatic lighting and depth', difference: 'Emphasis on storytelling and atmosphere', motionStyle: 'Cinematic, dramatic, timed' }
    ]
    const withoutBase = allVariations.filter(v => !v.style.includes(base))
    return withoutBase.slice(0, count)
  }

  _extractReferenceInsights(references) {
    if (!references || references.length === 0) return []
    return references.slice(0, 5).map(ref => ({
      source: ref.source || ref.url || 'unknown',
      style: ref.style || ref.metadata?.style || 'unknown',
      keyElements: ref.tags || ref.keywords || []
    }))
  }

  _fuseWithReferenceInsights(base, insights) {
    if (insights.length === 0) return base
    const allStyles = [...new Set(insights.map(i => i.style).filter(Boolean))]
    if (allStyles.length > 0 && base.expansion.visualLanguage) {
      base.expansion.visualLanguage.referenceInfluences = allStyles
    }
    return base
  }

  _extractThemes(concept) {
    const lower = concept.toLowerCase()
    const themes = []
    if (/space|cosmos|galaxy|universe|astral/i.test(lower)) themes.push('cosmic-space')
    if (/nature|forest|ocean|earth|planet/i.test(lower)) themes.push('natural-world')
    if (/city|urban|architecture|concrete|street/i.test(lower)) themes.push('urban-architecture')
    if (/tech|digital|code|data|cyber/i.test(lower)) themes.push('digital-tech')
    if (/luxury|wealth|premium|exclusive/i.test(lower)) themes.push('luxury-premium')
    if (/fantasy|magic|dream|imagination/i.test(lower)) themes.push('fantasy-magical')
    if (themes.length === 0) themes.push('contemporary-abstract')
    return themes
  }

  getExpansion(expansionId) {
    return this.expansionSessions.get(expansionId) || null
  }

  destroy() {
    this.expansionSessions.clear()
    this.cache.clear()
  }
}

module.exports = { VisualConceptExpansion }
