class CreativeDirectionGenerator {
  constructor() {
    this.directions = new Map()
    this.generationHistory = new Map()
  }

  async generate(params) {
    const directionId = 'dir_' + Date.now()
    const prompt = params.prompt || params.description || ''
    const context = params.context || {}
    const styleProfile = params.styleProfile || null
    const references = params.references || []

    const analysis = await this._analyzeRequest(prompt, context)
    const visualStrategy = this._formulateVisualStrategy(analysis, styleProfile)
    const motionStrategy = this._formulateMotionStrategy(analysis, styleProfile)
    const creativeConcept = this._generateCreativeConcept(analysis, visualStrategy)
    const variations = this._generateDirectionVariations(analysis, visualStrategy, motionStrategy)
    const recommendations = this._generateRecommendations(analysis, visualStrategy, motionStrategy, references)

    const direction = {
      id: directionId,
      concept: creativeConcept,
      visualStrategy,
      motionStrategy,
      variations,
      recommendations,
      analysis,
      confidence: this._calculateConfidence(analysis, styleProfile, references),
      metadata: {
        generatedAt: Date.now(),
        source: params.source || 'ai',
        referenceCount: references.length,
        hasStyleProfile: !!styleProfile
      }
    }

    this.directions.set(directionId, direction)
    this._recordHistory(direction)
    return direction
  }

  async generateComprehensive(params) {
    const base = await this.generate(params)
    const executionPlan = this._generateExecutionPlan(base)
    const riskAnalysis = this._analyzeRisks(base)
    const successMetrics = this._defineSuccessMetrics(base)
    return {
      ...base,
      executionPlan,
      riskAnalysis,
      successMetrics,
      comprehensive: true
    }
  }

  async _analyzeRequest(prompt, context) {
    const lower = prompt.toLowerCase()
    return {
      projectType: this._detectProjectType(lower),
      creativeGoal: this._detectGoal(lower),
      complexity: this._assessComplexity(lower),
      constraints: this._extractConstraints(lower, context),
      opportunities: this._identifyOpportunities(lower, context),
      keyThemes: this._extractThemes(lower),
      targetAudience: context.targetAudience || this._inferAudience(lower),
      brandContext: context.brand || this._inferBrandContext(lower)
    }
  }

  _detectProjectType(lower) {
    if (/motion|animation|kinetic|transition|moving/i.test(lower)) return 'motion-graphics'
    if (/title|opening|credit|type/i.test(lower)) return 'title-sequence'
    if (/explainer|how.?to|tutorial|demo/i.test(lower)) return 'explainer-video'
    if (/commercial|ad|advertisement|promo|spot/i.test(lower)) return 'commercial'
    if (/brand|identity|intro|logo/i.test(lower)) return 'brand-animation'
    if (/ui|interface|ux|micro.?interaction/i.test(lower)) return 'ui-animation'
    if (/social|reel|tiktok|instagram|shorts/i.test(lower)) return 'social-content'
    if (/cinematic|film|movie|trailer|short/i.test(lower)) return 'cinematic-piece'
    if (/presentation|slides|deck|keynote/i.test(lower)) return 'presentation'
    return 'motion-graphics'
  }

  _detectGoal(lower) {
    if (/engage|capture|attention|hook|grab/i.test(lower)) return 'capture-attention'
    if (/inform|educate|explain|demonstrate|teach/i.test(lower)) return 'inform-educate'
    if (/entertain|delight|surprise|impress|wow/i.test(lower)) return 'entertain-delight'
    if (/convert|persuade|convince|drive|action/i.test(lower)) return 'convert-persuade'
    if (/brand|awareness|recognition|identity|position/i.test(lower)) return 'build-awareness'
    if (/story|narrative|tell|journey|arc/i.test(lower)) return 'tell-story'
    return 'engage-deliver-message'
  }

  _assessComplexity(lower) {
    const indicators = [/complex|intricate|detailed|rich|sophisticated/i, /multi.?layer|compound|advanced|expert/i]
    const complex = indicators.filter(r => r.test(lower)).length
    if (complex >= 2) return 'high'
    if (complex >= 1) return 'moderate'
    if (/simple|basic|minimal|easy|quick|fast/i.test(lower)) return 'low'
    return 'moderate'
  }

  _extractConstraints(lower, context) {
    const constraints = []
    if (/must|required|essential|crucial|necessary|need/i.test(lower)) constraints.push('strict-requirements')
    if (/brand|guideline|identity|corporate/i.test(lower)) constraints.push('brand-constraints')
    if (/budget|cost|limited|minimal|efficient/i.test(lower)) constraints.push('budget-limited')
    if (/deadline|urgent|fast|quick|asap|timeline/i.test(lower)) constraints.push('time-constrained')
    if (/style|specific|exact|precise|particular/i.test(lower)) constraints.push('style-specific')
    if (context.budget) constraints.push('budget-specified')
    if (context.deadline) constraints.push('deadline-specified')
    return constraints
  }

  _identifyOpportunities(lower, context) {
    const opportunities = []
    if (/creative.?freedom|innovative|new|unique|original/i.test(lower)) opportunities.push('creative-freedom')
    if (/trend|modern|current|latest|fresh/i.test(lower)) opportunities.push('trend-alignment')
    if (/cinematic|film|story|narrative|emotional/i.test(lower)) opportunities.push('storytelling')
    if (/premium|luxury|high.?end|elegant|sophisticated/i.test(lower)) opportunities.push('premium-positioning')
    if (/tech|digital|innovative|cutting.?edge/i.test(lower)) opportunities.push('tech-innovation')
    if (/social|viral|share|community|engage/i.test(lower)) opportunities.push('social-potential')
    if (context.budget && context.budget > 5000) opportunities.push('high-budget-production')
    return opportunities
  }

  _extractThemes(lower) {
    const themes = []
    if (/space|cosmos|galaxy|universe|astral|star/i.test(lower)) themes.push('cosmic-space')
    if (/nature|forest|ocean|earth|mountain|water|tree/i.test(lower)) themes.push('natural-world')
    if (/city|urban|architecture|concrete|building|street/i.test(lower)) themes.push('urban-architecture')
    if (/tech|digital|code|data|cyber|ai|software/i.test(lower)) themes.push('digital-technology')
    if (/luxury|wealth|premium|exclusive|rich|opulence/i.test(lower)) themes.push('luxury-premium')
    if (/fantasy|magic|dream|imagination|mythical|fairy/i.test(lower)) themes.push('fantasy-magical')
    if (/human|people|connection|community|together|life/i.test(lower)) themes.push('human-connection')
    if (/future|tomorrow|next.?gen|progress|evolution/i.test(lower)) themes.push('future-progress')
    if (/retro|vintage|classic|nostalgic|old.?school|past/i.test(lower)) themes.push('retro-nostalgic')
    if (themes.length === 0) themes.push('contemporary-abstract')
    return themes
  }

  _inferAudience(lower) {
    if (/corporate|business|enterprise|b2b|professional/i.test(lower)) return 'corporate-professionals'
    if (/youth|teen|young|gen.?z|student/i.test(lower)) return 'young-creatives'
    if (/luxury|affluent|high.?net|wealthy|premium/i.test(lower)) return 'affluent-consumers'
    if (/tech|startup|developer|engineer|digital/i.test(lower)) return 'tech-early-adopters'
    if (/social|influencer|creator|audience|follower/i.test(lower)) return 'social-media-audience'
    if (/general|mass|broad|wide|everyone|public/i.test(lower)) return 'general-audience'
    return 'target-demographic'
  }

  _inferBrandContext(lower) {
    if (/tech|digital|saas|software|ai|data/i.test(lower)) return { industry: 'technology', position: 'innovator' }
    if (/luxury|fashion|beauty|premium|lifestyle/i.test(lower)) return { industry: 'luxury', position: 'premium' }
    if (/finance|bank|fintech|money|investment/i.test(lower)) return { industry: 'finance', position: 'trusted' }
    if (/health|medical|wellness|fitness|healthcare/i.test(lower)) return { industry: 'health', position: 'caring' }
    if (/education|learn|academy|school|training/i.test(lower)) return { industry: 'education', position: 'enlightening' }
    if (/entertainment|media|gaming|film|music/i.test(lower)) return { industry: 'entertainment', position: 'creative' }
    return { industry: 'general', position: 'professional' }
  }

  _formulateVisualStrategy(analysis, styleProfile) {
    const projectType = analysis.projectType
    const typeVisualMap = {
      'motion-graphics': { composition: 'dynamic-balanced', colorStrategy: 'brand-focused' },
      'title-sequence': { composition: 'typography-hero', colorStrategy: 'atmospheric' },
      'explainer-video': { composition: 'clear-informative', colorStrategy: 'friendly-clear' },
      'commercial': { composition: 'cinematic-impact', colorStrategy: 'brand-premium' },
      'brand-animation': { composition: 'brand-centric', colorStrategy: 'brand-identity' },
      'ui-animation': { composition: 'functional-clean', colorStrategy: 'ui-consistent' },
      'social-content': { composition: 'vertical-engaging', colorStrategy: 'scroll-stopping' },
      'cinematic-piece': { composition: 'cinematic-framing', colorStrategy: 'cinematic-grade' }
    }
    const base = typeVisualMap[projectType] || { composition: 'balanced', colorStrategy: 'flexible' }
    return {
      composition: styleProfile?.compositionStyle || base.composition,
      colorStrategy: styleProfile?.colorMood || base.colorStrategy,
      typographyDirection: this._typographyForProject(projectType),
      visualLanguage: styleProfile?.visualKeywords || ['modern', 'clean'],
      styleInfluences: styleProfile?.primary ? [styleProfile.primary] : ['contemporary']
    }
  }

  _formulateMotionStrategy(analysis, styleProfile) {
    const projectType = analysis.projectType
    const typeMotionMap = {
      'motion-graphics': { pacing: 'dynamic', complexity: 'moderate' },
      'title-sequence': { pacing: 'cinematic', complexity: 'moderate' },
      'explainer-video': { pacing: 'moderate', complexity: 'simple' },
      'commercial': { pacing: 'dynamic', complexity: 'moderate' },
      'brand-animation': { pacing: 'cinematic', complexity: 'moderate' },
      'ui-animation': { pacing: 'rapid', complexity: 'simple' },
      'social-content': { pacing: 'rapid', complexity: 'simple' },
      'cinematic-piece': { pacing: 'cinematic', complexity: 'complex' }
    }
    const base = typeMotionMap[projectType] || { pacing: 'moderate', complexity: 'moderate' }
    return {
      pacing: styleProfile?.motionAffinity?.preferredPacing || base.pacing,
      complexity: base.complexity,
      animationPrinciples: ['easing', 'timing', 'anticipation'],
      motionLanguage: base.pacing + '-' + base.complexity,
      keyMovements: this._keyMovementsForProject(projectType)
    }
  }

  _generateCreativeConcept(analysis, visualStrategy) {
    const projectType = analysis.projectType
    const themes = analysis.keyThemes
    const themesText = themes.length > 0 ? themes.slice(0, 2).join(' and ') : 'modern visual'
    const concepts = {
      'motion-graphics': 'A dynamic ' + themesText + ' visual narrative with flowing motion',
      'title-sequence': 'An atmospheric ' + themesText + ' opening that sets the tone',
      'explainer-video': 'A clear ' + themesText + ' visual story that educates and engages',
      'commercial': 'A compelling ' + themesText + ' brand story with emotional impact',
      'brand-animation': 'An immersive ' + themesText + ' brand experience with premium motion',
      'ui-animation': 'A seamless ' + themesText + ' user experience with delightful micro-interactions',
      'social-content': 'A scroll-stopping ' + themesText + ' visual with rapid engagement',
      'cinematic-piece': 'An epic ' + themesText + ' cinematic journey with emotional depth'
    }
    return concepts[projectType] || 'A compelling ' + themesText + ' creative direction with premium execution'
  }

  _generateDirectionVariations(analysis, visualStrategy, motionStrategy) {
    return [
      {
        name: 'Premium and Polished',
        description: 'High-production value with refined motion and premium visual quality',
        confidence: 0.8,
        keyStrengths: ['Production value', 'Refined aesthetics', 'Professional finish']
      },
      {
        name: 'Bold and Creative',
        description: 'Innovative approach with unexpected visual elements and dynamic motion',
        confidence: 0.65,
        keyStrengths: ['Creative differentiation', 'Memorable impact', 'Innovation']
      },
      {
        name: 'Safe and Effective',
        description: 'Proven approach with reliable execution and clear communication',
        confidence: 0.75,
        keyStrengths: ['Reliability', 'Clear communication', 'Brand alignment']
      }
    ]
  }

  _generateRecommendations(analysis, visualStrategy, motionStrategy, references) {
    const recs = []
    recs.push('Lead with ' + analysis.projectType.replace(/-/g, ' ') + ' visual language')
    if (analysis.opportunities.length > 0) recs.push('Capitalize on opportunity: ' + analysis.opportunities[0].replace(/-/g, ' '))
    recs.push('Apply ' + motionStrategy.pacing + ' pacing with consistent easing')
    if (references.length > 0) recs.push('Use ' + references.length + ' references to inform visual direction')
    recs.push('Design for ' + analysis.targetAudience.replace(/-/g, ' ') + ' audience preferences')
    if (analysis.brandContext.industry) recs.push('Align with ' + analysis.brandContext.industry + ' industry standards and expectations')
    return recs
  }

  _generateExecutionPlan(direction) {
    return {
      phases: [
        { name: 'Discovery', duration: '1-2 days', deliverables: ['Creative brief', 'Reference board'] },
        { name: 'Concept', duration: '2-3 days', deliverables: ['Style frames', 'Motion tests'] },
        { name: 'Production', duration: '3-5 days', deliverables: ['Full animation', 'Sound design'] },
        { name: 'Delivery', duration: '1-2 days', deliverables: ['Final render', 'Source files'] }
      ],
      totalEstimatedTime: '7-12 days',
      milestones: ['Brief approval', 'Style frame sign-off', 'First draft review', 'Final delivery']
    }
  }

  _analyzeRisks(direction) {
    return {
      creativeRisks: ['Direction may not fully align with brand expectations'],
      technicalRisks: ['Complex animations may require additional rendering time'],
      timelineRisks: ['Feedback cycles could extend production timeline'],
      overallLevel: 'low-to-moderate'
    }
  }

  _defineSuccessMetrics(direction) {
    return {
      creative: ['Client satisfaction', 'Visual quality', 'Brand alignment'],
      technical: ['Smooth performance', 'Correct output format', 'Timely delivery'],
      impact: ['Audience engagement', 'Message clarity', 'Emotional resonance']
    }
  }

  _typographyForProject(projectType) {
    const map = {
      'title-sequence': 'cinematic-display',
      'explainer-video': 'clear-readable',
      'commercial': 'brand-premium',
      'brand-animation': 'brand-typography',
      'motion-graphics': 'dynamic-modern'
    }
    return map[projectType] || 'clean-modern'
  }

  _keyMovementsForProject(projectType) {
    const map = {
      'motion-graphics': ['text-reveal', 'shape-morph', 'transition-flow'],
      'title-sequence': ['text-reveal', 'camera-push', 'atmospheric-drift'],
      'commercial': ['product-reveal', 'brand-flourish', 'emotional-beat'],
      'brand-animation': ['logo-reveal', 'brand-pulse', 'signature-move']
    }
    return map[projectType] || ['entrance', 'emphasis', 'exit']
  }

  _calculateConfidence(analysis, styleProfile, references) {
    let score = 0.5
    if (analysis.projectType) score += 0.1
    if (analysis.creativeGoal) score += 0.05
    if (styleProfile) score += 0.15
    if (references.length > 0) score += Math.min(references.length * 0.03, 0.15)
    return Math.min(score, 0.95)
  }

  _recordHistory(direction) {
    const history = this.generationHistory
    const key = direction.analysis.projectType + '_' + Date.now()
    if (history.size > 100) {
      const first = history.keys().next().value
      history.delete(first)
    }
    history.set(key, { direction: direction.concept, timestamp: Date.now() })
  }

  getDirection(directionId) {
    return this.directions.get(directionId) || null
  }

  destroy() {
    this.directions.clear()
    this.generationHistory.clear()
  }
}

module.exports = { CreativeDirectionGenerator }
