class ReferenceUnderstandingPipeline {
  constructor() {
    this.pipelineStages = ['classification', 'style-extraction', 'composition-analysis', 'motion-inference', 'relevance-scoring']
    this.understandingCache = new Map()
    this.cacheTtl = 300000
    this.maxReferencesPerBatch = 10
  }

  async analyze(references, context = {}) {
    if (!references || references.length === 0) {
      return { understood: [], analysis: null, status: 'empty' }
    }
    const batch = references.slice(0, this.maxReferencesPerBatch)
    const results = []
    for (const ref of batch) {
      const cached = this._checkCache(ref)
      if (cached) {
        results.push(cached)
        continue
      }
      const classification = await this._classify(ref, context)
      const styleProfile = await this._extractStyle(ref, context)
      const composition = await this._analyzeComposition(ref, context)
      const motionInference = await this._inferMotion(ref, styleProfile, context)
      const relevance = await this._scoreRelevance(ref, context)
      const understanding = {
        id: ref.id || ref.url,
        classification,
        style: styleProfile,
        composition,
        motion: motionInference,
        relevance,
        confidence: this._aggregateConfidence([classification, styleProfile, composition, motionInference, relevance]),
        analyzedAt: Date.now()
      }
      this._cacheResult(ref, understanding)
      results.push(understanding)
    }
    return {
      understood: results,
      analysis: this._synthesizeAnalysis(results),
      status: 'completed',
      count: results.length,
      totalReferences: references.length
    }
  }

  async _classify(ref, context) {
    const url = ref.url || ref.source || ''
    const title = (ref.title || ref.caption || '').toLowerCase()
    const type = this._determineType(url, title)
    const category = this._determineCategory(title, context)
    return {
      type,
      category,
      medium: this._determineMedium(type, title),
      isMotion: type === 'motion' || type === 'animation',
      isStatic: type === 'static' || type === 'image',
      confidence: 0.7
    }
  }

  _determineType(url, title) {
    if (/video|motion|animation|reel|timeline|mov|mp4/i.test(url) || /video|motion|animation/i.test(title)) return 'motion'
    if (/image|photo|png|jpg|jpeg|webp/i.test(url) || /image|photo|still/i.test(title)) return 'image'
    if (/dribbble|shot/i.test(url) || /ui|interface|screen/i.test(title)) return 'ui-design'
    return 'design-reference'
  }

  _determineCategory(title, context) {
    const categories = {
      'branding': /brand|identity|logo|corporate/i,
      'ui-design': /ui|interface|app|web|dashboard/i,
      'motion': /motion|animation|transition|kinetic/i,
      'typography': /type|typography|font|lettering/i,
      'illustration': /illustration|art|drawing|vector/i,
      'cinematic': /cinematic|film|movie|trailer/i,
      '3d': /3d|three-d|render|model/i
    }
    for (const [cat, pattern] of Object.entries(categories)) {
      if (pattern.test(title)) return cat
    }
    return context.category || 'design'
  }

  _determineMedium(type, title) {
    if (/web|website|landing/i.test(title)) return 'digital-web'
    if (/mobile|app|ios|android/i.test(title)) return 'digital-mobile'
    if (/print|poster|magazine|brochure/i.test(title)) return 'print'
    if (/social|instagram|tiktok|reel/i.test(title)) return 'social-media'
    if (/broadcast|tv|commercial|ad/i.test(title)) return 'broadcast'
    return 'digital'
  }

  async _extractStyle(ref, context) {
    const title = (ref.title || ref.caption || '').toLowerCase()
    const tags = ref.tags || []
    const allText = [title, ...tags].join(' ')
    return {
      primary: this._inferPrimaryStyle(allText),
      visualKeywords: this._extractKeywords(allText),
      colorMood: this._inferColorMood(allText),
      designEra: this._inferDesignEra(allText),
      complexity: this._inferComplexity(allText),
      visualWeight: this._inferVisualWeight(allText)
    }
  }

  _inferPrimaryStyle(text) {
    if (/minimal|clean|simple|white.?space/i.test(text)) return 'minimal'
    if (/brutalist|bold|raw|industrial/i.test(text)) return 'brutalist'
    if (/futuristic|sci.?fi|neon|cyber/i.test(text)) return 'futuristic'
    if (/vintage|retro|classic|nostalgic/i.test(text)) return 'vintage'
    if (/organic|natural|fluid|biophilic/i.test(text)) return 'organic'
    if (/luxury|premium|elegant|high.?end/i.test(text)) return 'luxury'
    if (/playful|fun|whimsical|colorful/i.test(text)) return 'playful'
    if (/dark|gothic|moody|dramatic/i.test(text)) return 'dark'
    return 'modern'
  }

  _extractKeywords(text) {
    const keywords = []
    const patterns = [
      [/gradient|grad/i, 'gradient'], [/glassmorphism|glass|frosted/i, 'glassmorphism'],
      [/neumorphism|soft.?ui/i, 'neumorphism'], [/3d|three.?d|depth/i, '3d'],
      [/typography|type|font/i, 'typography-heavy'], [/grid|modular|system/i, 'grid-system'],
      [/asymmetric|broken.?grid/i, 'asymmetric'], [/layered|depth|stack/i, 'layered'],
      [/particle|dot|noise|grain/i, 'textured'], [/neon|glow|luminous/i, 'neon-glow']
    ]
    for (const [pattern, keyword] of patterns) {
      if (pattern.test(text)) keywords.push(keyword)
    }
    return keywords.length > 0 ? keywords : ['modern']
  }

  _inferColorMood(text) {
    if (/dark|black|night|shadow/i.test(text)) return 'dark'
    if (/light|white|bright|clean/i.test(text)) return 'light'
    if (/neon|vibrant|bright|saturated/i.test(text)) return 'vibrant'
    if (/pastel|soft|muted|gentle/i.test(text)) return 'pastel'
    if (/warm|gold|sunset|earthy/i.test(text)) return 'warm'
    if (/cool|blue|ocean|tech/i.test(text)) return 'cool'
    return 'neutral'
  }

  _inferDesignEra(text) {
    if (/modern|contemporary|202/i.test(text)) return 'contemporary'
    if (/vintage|retro|80s|90s/i.test(text)) return 'retro'
    if (/futuristic|next.?gen|204/i.test(text)) return 'futuristic'
    return 'contemporary'
  }

  _inferComplexity(text) {
    if (/complex|intricate|detailed|elaborate|rich/i.test(text)) return 'high'
    if (/simple|minimal|clean|basic|subtle/i.test(text)) return 'low'
    return 'medium'
  }

  _inferVisualWeight(text) {
    if (/bold|heavy|thick|solid|massive/i.test(text)) return 'heavy'
    if (/light|thin|delicate|airy|transparent/i.test(text)) return 'light'
    return 'balanced'
  }

  async _analyzeComposition(ref, context) {
    const title = (ref.title || ref.caption || '').toLowerCase()
    return {
      layout: this._inferLayout(title),
      framing: this._inferFraming(title),
      hierarchy: this._inferHierarchy(title),
      balance: this._inferBalance(title),
      depthLayers: this._inferDepthLayers(title)
    }
  }

  _inferLayout(text) {
    if (/grid|modular|card|column/i.test(text)) return 'grid'
    if (/full.?screen|hero|full.?bleed/i.test(text)) return 'full-bleed'
    if (/split|divided|half/i.test(text)) return 'split'
    if (/asymmetric|broken/i.test(text)) return 'asymmetric'
    if (/centered|symmetrical/i.test(text)) return 'centered'
    return 'balanced'
  }

  _inferFraming(text) {
    if (/close.?up|detail|macro/i.test(text)) return 'close-up'
    if (/wide|establishing|landscape/i.test(text)) return 'wide'
    if (/portrait|vertical|tall/i.test(text)) return 'portrait'
    return 'standard'
  }

  _inferHierarchy(text) {
    if (/typography|type.?heavy|display|headline/i.test(text)) return 'type-dominant'
    if (/image.?heavy|visual|photo|hero/i.test(text)) return 'image-dominant'
    if (/minimal|clean|sparse/i.test(text)) return 'minimal'
    return 'balanced'
  }

  _inferBalance(text) {
    if (/symmetrical|even|balanced/i.test(text)) return 'symmetrical'
    if (/asymmetric|dynamic|offset/i.test(text)) return 'asymmetric'
    return 'balanced'
  }

  _inferDepthLayers(text) {
    if (/3d|parallax|depth|layered|stack/i.test(text)) return 3
    if (/flat|2d|minimal|surface/i.test(text)) return 1
    return 2
  }

  async _inferMotion(ref, styleProfile, context) {
    const title = (ref.title || ref.caption || '').toLowerCase()
    const isMotion = /motion|animation|transition|kinetic|movement/i.test(title) || styleProfile.primary === 'motion'
    if (!isMotion && !context.inferMotion) {
      return { hasMotion: false, motionType: null, confidence: 0 }
    }
    return {
      hasMotion: true,
      motionType: this._inferMotionType(title),
      pacing: this._inferPacing(title),
      easing: this._inferEasing(title),
      complexity: this._inferMotionComplexity(title),
      confidence: 0.6
    }
  }

  _inferMotionType(text) {
    if (/fade|dissolve|cross/i.test(text)) return 'fade'
    if (/slide|push|move|translate/i.test(text)) return 'slide'
    if (/scale|zoom|grow|shrink/i.test(text)) return 'scale'
    if (/rotate|spin|turn/i.test(text)) return 'rotate'
    if (/morph|shape|transform/i.test(text)) return 'morph'
    if (/parallax|depth|layer/i.test(text)) return 'parallax'
    if (/particle|burst|explode/i.test(text)) return 'particle'
    return 'custom'
  }

  _inferPacing(text) {
    if (/fast|quick|rapid|snappy/i.test(text)) return 'fast'
    if (/slow|gradual|lingering|gentle/i.test(text)) return 'slow'
    if (/bouncy|elastic|spring/i.test(text)) return 'bouncy'
    return 'moderate'
  }

  _inferEasing(text) {
    if (/bounce|elastic|spring/i.test(text)) return 'elastic'
    if (/smooth|ease|fluid/i.test(text)) return 'ease-in-out'
    if (/snap|linear|sharp/i.test(text)) return 'linear'
    return 'ease-out'
  }

  _inferMotionComplexity(text) {
    if (/simple|subtle|micro/i.test(text)) return 'simple'
    if (/complex|multi|layered|orchestrated/i.test(text)) return 'complex'
    return 'moderate'
  }

  async _scoreRelevance(ref, context) {
    const title = (ref.title || ref.caption || '').toLowerCase()
    const prompt = (context.prompt || '').toLowerCase()
    let score = 0.5
    if (prompt && title) {
      const promptWords = new Set(prompt.split(/\s+/).filter(w => w.length > 3))
      const titleWords = title.split(/\s+/)
      const matches = titleWords.filter(w => promptWords.has(w)).length
      score += (matches / Math.max(titleWords.length, 1)) * 0.3
    }
    if (ref.source && context.preferredSources && context.preferredSources.includes(ref.source)) score += 0.1
    if (ref.type === 'motion' && context.focusMotion) score += 0.1
    score = Math.min(score, 1.0)
    return {
      score,
      isRelevant: score >= 0.5,
      matchFactors: { titleMatch: score > 0.6, sourceMatch: ref.source && context.preferredSources?.includes(ref.source) || false }
    }
  }

  _aggregateConfidence(steps) {
    const confidences = steps.map(s => s.confidence || 0.5).filter(c => c > 0)
    if (confidences.length === 0) return 0.5
    return confidences.reduce((a, b) => a + b, 0) / confidences.length
  }

  _synthesizeAnalysis(results) {
    if (results.length === 0) return null
    const types = {}
    const styles = {}
    const motions = []
    for (const r of results) {
      types[r.classification.type] = (types[r.classification.type] || 0) + 1
      const primary = r.style.primary
      styles[primary] = (styles[primary] || 0) + 1
      if (r.motion && r.motion.hasMotion) motions.push(r.motion.motionType)
    }
    const dominantType = Object.entries(types).sort((a, b) => b[1] - a[1])[0]?.[0] || 'unknown'
    const dominantStyle = Object.entries(styles).sort((a, b) => b[1] - a[1])[0]?.[0] || 'unknown'
    return {
      referenceCount: results.length,
      dominantType,
      dominantStyle,
      typeDistribution: types,
      styleDistribution: styles,
      motionPatterns: motions,
      avgConfidence: results.reduce((s, r) => s + r.confidence, 0) / results.length
    }
  }

  _checkCache(ref) {
    const key = ref.id || ref.url
    if (!key) return null
    const cached = this.understandingCache.get(key)
    if (cached && Date.now() - cached.timestamp < this.cacheTtl) return cached.data
    return null
  }

  _cacheResult(ref, data) {
    const key = ref.id || ref.url
    if (key) this.understandingCache.set(key, { data, timestamp: Date.now() })
  }

  reset() {
    this.understandingCache.clear()
  }

  destroy() {
    this.reset()
  }
}

module.exports = { ReferenceUnderstandingPipeline }
