class CreativeBriefGenerator {
  constructor() {
    this.briefs = new Map()
    this.templates = new Map()
    this.defaultConfig = {
      includeTechnicalSpecs: true,
      includeMotionDirection: true,
      includeSuccessCriteria: true,
      maxBriefLength: 3000
    }
    this._registerTemplates()
  }

  _registerTemplates() {
    this.registerTemplate('motion-graphics', {
      sections: [
        'project-overview', 'creative-vision', 'visual-direction',
        'motion-language', 'technical-specifications', 'timeline',
        'success-criteria', 'references-inspiration'
      ]
    })
    this.registerTemplate('ui-animation', {
      sections: [
        'project-overview', 'user-context', 'interaction-patterns',
        'visual-style', 'micro-interactions', 'technical-specifications',
        'accessibility', 'success-criteria'
      ]
    })
    this.registerTemplate('brand-video', {
      sections: [
        'project-overview', 'brand-context', 'creative-vision',
        'visual-direction', 'motion-language', 'sound-direction',
        'technical-specifications', 'distribution', 'success-criteria'
      ]
    })
    this.registerTemplate('cinematic-title', {
      sections: [
        'project-overview', 'cinematic-vision', 'title-treatment',
        'visual-direction', 'motion-language', 'technical-specifications',
        'references-inspiration', 'success-criteria'
      ]
    })
  }

  async generate(params, config = {}) {
    const cfg = { ...this.defaultConfig, ...config }
    const briefId = `brief_${Date.now()}`
    const template = params.template || this._inferTemplate(params)
    const templateConfig = this.templates.get(template) || this.templates.get('motion-graphics')
    const sections = templateConfig ? templateConfig.sections : this._getAllSections()
    const brief = { id: briefId, template, sections: {}, metadata: this._buildMetadata(params), generatedAt: Date.now() }

    for (const section of sections) {
      brief.sections[section] = await this._generateSection(section, params, cfg)
    }

    brief.fullText = this._assembleBrief(brief)
    brief.tokenEstimate = Math.ceil(brief.fullText.length / 4)
    brief.confidence = this._calculateConfidence(brief)
    this.briefs.set(briefId, brief)
    return brief
  }

  async generateDetailed(params, config = {}) {
    const brief = await this.generate(params, config)
    const enhanced = {
      ...brief,
      creativeStrategy: this._deriveCreativeStrategy(brief),
      riskAssessment: this._assessRisks(brief),
      productionNotes: this._generateProductionNotes(brief),
      keyDeliverables: this._generateDeliverables(brief),
      enhanced: true
    }
    this.briefs.set(brief.id, enhanced)
    return enhanced
  }

  async _generateSection(section, params, config) {
    const generators = {
      'project-overview': () => this._generateProjectOverview(params),
      'creative-vision': () => this._generateCreativeVision(params),
      'visual-direction': () => this._generateVisualDirection(params),
      'motion-language': () => this._generateMotionLanguage(params),
      'technical-specifications': () => config.includeTechnicalSpecs ? this._generateTechnicalSpecs(params) : '',
      'success-criteria': () => config.includeSuccessCriteria ? this._generateSuccessCriteria(params) : '',
      'timeline': () => this._generateTimeline(params),
      'references-inspiration': () => this._generateReferences(params),
      'brand-context': () => this._generateBrandContext(params),
      'user-context': () => this._generateUserContext(params),
      'interaction-patterns': () => this._generateInteractionPatterns(params),
      'micro-interactions': () => this._generateMicroInteractions(params),
      'accessibility': () => this._generateAccessibility(params),
      'sound-direction': () => this._generateSoundDirection(params),
      'distribution': () => this._generateDistribution(params),
      'cinematic-vision': () => this._generateCinematicVision(params),
      'title-treatment': () => this._generateTitleTreatment(params),
      'motion-direction': () => config.includeMotionDirection ? this._generateMotionLanguage(params) : ''
    }
    const generator = generators[section]
    return generator ? generator() : this._defaultSection(section, params)
  }

  _generateProjectOverview(params) {
    return {
      title: params.title || params.prompt?.slice(0, 100) || 'Creative Project',
      type: params.type || 'motion-graphics',
      description: params.description || params.prompt || '',
      objectives: this._extractObjectives(params),
      targetAudience: params.targetAudience || 'General',
      platform: params.platform || 'Digital',
      industry: params.industry || 'General',
      brand: params.brand || ''
    }
  }

  _generateCreativeVision(params) {
    const prompt = params.prompt || params.description || ''
    return {
      vision: `${prompt.slice(0, 200)} — A premium creative direction focused on cinematic visual quality and emotional impact.`,
      tone: params.tone || this._inferTone(prompt),
      mood: params.mood || this._inferMood(prompt),
      inspiration: params.inspiration || [],
      storytelling: this._inferStorytelling(prompt),
      emotionalGoal: params.emotionalGoal || 'Engage and inspire through premium visual storytelling'
    }
  }

  _generateVisualDirection(params) {
    const style = params.styleProfile || {}
    return {
      style: style.primary || params.style || 'Modern premium',
      colorPalette: style.colorMood || params.colorPalette || 'Dark premium with accent highlights',
      typography: style.typography || params.typography || 'Modern sans-serif with geometric precision',
      composition: style.compositionStyle || params.composition || 'Cinematic balanced composition',
      visualLanguage: style.visualKeywords || ['modern-premium'],
      keyVisualElements: this._extractVisualElements(params)
    }
  }

  _generateMotionLanguage(params) {
    const motion = params.motionProfile || {}
    return {
      pacing: motion.pacing || params.pacing || 'Cinematic',
      easing: motion.easing || params.easing || 'Smooth premium ease-in-out',
      transitions: motion.transitions || params.transitions || ['Cinematic fade'],
      camera: motion.camera || params.camera || 'Smooth cinematic dolly',
      layering: motion.layering || params.layering || 'Parallax depth',
      complexity: motion.complexity || params.complexity || 'Moderate'
    }
  }

  _generateTechnicalSpecs(params) {
    return {
      resolution: params.resolution || '1920x1080',
      frameRate: params.frameRate || 30,
      duration: params.duration || 30,
      format: params.format || 'MP4 with alpha',
      colorSpace: params.colorSpace || 'Rec.709',
      audioSpecs: params.audioSpecs || 'Stereo 48kHz',
      maxFileSize: params.maxFileSize || '500MB'
    }
  }

  _generateSuccessCriteria(params) {
    return {
      visualQuality: 'Premium cinematic quality with attention to detail',
      motionQuality: 'Smooth, purposeful animation with consistent easing',
      brandAlignment: 'Strict adherence to brand guidelines',
      technicalQuality: 'No artifacts, correct color space, proper encoding',
      deliveryFormat: 'All required formats delivered on time'
    }
  }

  _generateTimeline(params) {
    const duration = params.duration || 30
    return {
      totalDuration: `${duration} seconds`,
      estimatedProduction: `${Math.ceil(duration * 2)} hours`,
      milestones: [
        'Creative brief approval',
        'Style frame delivery',
        'Motion test approval',
        'First draft delivery',
        'Revision round',
        'Final delivery'
      ]
    }
  }

  _generateReferences(params) {
    return {
      providedReferences: params.references || [],
      suggestedInspiration: params.inspirationSources || [],
      moodboardReferences: params.moodboardRefs || []
    }
  }

  _generateBrandContext(params) {
    return {
      brandName: params.brand || 'Client Brand',
      brandGuidelines: params.brandGuidelines || 'Not provided',
      brandVoice: params.brandVoice || 'Premium professional',
      competitiveLandscape: params.competitiveContext || ''
    }
  }

  _generateUserContext(params) {
    return {
      userType: params.userType || 'End user',
      userGoals: params.userGoals || [],
      userPainPoints: params.userPainPoints || [],
      userJourney: params.userJourney || []
    }
  }

  _generateInteractionPatterns(params) {
    return {
      primaryInteractions: params.interactions || ['Click', 'Hover', 'Scroll'],
      feedbackTypes: ['Visual', 'Motion', 'Haptic'],
      responseTime: '< 100ms'
    }
  }

  _generateMicroInteractions(params) {
    return {
      hoverStates: params.hoverEffects || 'Subtle scale and color shift',
      activeStates: 'Brief press animation',
      loadingStates: 'Skeleton with shimmer',
      errorStates: 'Gentle shake with color change'
    }
  }

  _generateAccessibility(params) {
    return {
      reducedMotion: 'Provide reduced motion alternative',
      colorContrast: 'WCAG AA compliant',
      focusIndicators: 'Clear focus ring with motion',
      screenReaderSupport: 'Semantic structure with ARIA labels'
    }
  }

  _generateSoundDirection(params) {
    return {
      musicStyle: params.musicStyle || 'Cinematic ambient',
      sfxApproach: 'Subtle, premium sound design',
      voiceover: params.voiceover !== false,
      audioBranding: params.audioBranding || ''
    }
  }

  _generateDistribution(params) {
    return {
      primaryPlatform: params.platform || 'Web',
      secondaryPlatforms: params.secondaryPlatforms || ['Social media', 'Mobile'],
      formatRequirements: ['MP4 H.264', 'WebM VP9', 'PNG sequence'],
      platformSpecs: [
        { platform: 'Web', format: 'MP4', maxSize: '50MB' },
        { platform: 'Social', format: 'MP4', maxSize: '30MB' },
        { platform: 'Mobile', format: 'MP4', maxSize: '20MB' }
      ]
    }
  }

  _generateCinematicVision(params) {
    const prompt = params.prompt || ''
    return {
      cinematicStyle: this._inferCinematicStyle(prompt),
      lighting: this._inferLighting(prompt),
      atmosphere: this._inferAtmosphere(prompt),
      cameraLanguage: this._inferCameraLanguage(prompt),
      visualEffects: this._inferVFX(prompt)
    }
  }

  _generateTitleTreatment(params) {
    return {
      typographyStyle: params.typography || 'Modern cinematic',
      animationStyle: params.titleAnimation || 'Reveal with depth',
      duration: '3-5 seconds',
      integration: 'Fullscreen with atmospheric background'
    }
  }

  _inferTemplate(params) {
    const prompt = (params.prompt || params.description || '').toLowerCase()
    if (/ui|interface|app|web|dashboard|ux/i.test(prompt)) return 'ui-animation'
    if (/brand|identity|logo|commercial|advertisement/i.test(prompt)) return 'brand-video'
    if (/title|opening|credits|typography|type/i.test(prompt)) return 'cinematic-title'
    return 'motion-graphics'
  }

  _inferTone(prompt) {
    if (/premium|luxury|elegant|sophisticated/i.test(prompt)) return 'Premium elegant'
    if (/playful|fun|whimsical|energetic/i.test(prompt)) return 'Playful energetic'
    if (/serious|corporate|professional|formal/i.test(prompt)) return 'Professional serious'
    if (/cinematic|dramatic|epic|grand/i.test(prompt)) return 'Cinematic dramatic'
    return 'Modern professional'
  }

  _inferMood(prompt) {
    if (/dark|moody|noir|shadow/i.test(prompt)) return 'Dark atmospheric'
    if (/light|bright|clean|airy/i.test(prompt)) return 'Light airy'
    if (/warm|cozy|inviting|comfort/i.test(prompt)) return 'Warm inviting'
    if (/tech|futuristic|sci-fi|neon/i.test(prompt)) return 'Tech futuristic'
    return 'Premium cinematic'
  }

  _inferStorytelling(prompt) {
    if (/narrative|story|journey|arc/i.test(prompt)) return 'Narrative-driven with emotional arc'
    if (/product|feature|demo|showcase/i.test(prompt)) return 'Product-focused with clear messaging'
    if (/explainer|how.?to|tutorial|guide/i.test(prompt)) return 'Educational with step-by-step narrative'
    return 'Visual storytelling with emotional impact'
  }

  _inferCinematicStyle(prompt) {
    if (/sci-fi|futuristic|space/i.test(prompt)) return 'Sci-fi cinematic'
    if (/noir|dark|shadow|mystery/i.test(prompt)) return 'Film noir'
    if (/luxury|premium|high.?end/i.test(prompt)) return 'Luxury cinematic'
    if (/minimal|clean|modern/i.test(prompt)) return 'Minimal cinematic'
    return 'Modern cinematic'
  }

  _inferLighting(prompt) {
    if (/dramatic|hard|directional/i.test(prompt)) return 'Dramatic directional lighting'
    if (/soft|diffuse|ambient/i.test(prompt)) return 'Soft ambient lighting'
    if (/neon|glow|holographic/i.test(prompt)) return 'Neon atmospheric lighting'
    return 'Cinematic three-point lighting'
  }

  _inferAtmosphere(prompt) {
    if (/fog|mist|haze|smoke/i.test(prompt)) return 'Misty atmospheric'
    if (/space|void|empty|infinite/i.test(prompt)) return 'Infinite void'
    if (/urban|city|street|concrete/i.test(prompt)) return 'Urban environment'
    if (/nature|forest|ocean|landscape/i.test(prompt)) return 'Natural environment'
    return 'Studio atmospheric'
  }

  _inferCameraLanguage(prompt) {
    if (/dolly|track|move|smooth/i.test(prompt)) return 'Smooth dolly'
    if (/handheld|camera|shaky|cinéma/i.test(prompt)) return 'Handheld vérité'
    if (/orbit|360|rotate|around/i.test(prompt)) return 'Orbital rotating'
    if (/static|fixed|locked|stable/i.test(prompt)) return 'Static locked'
    return 'Cinematic dolly with parallax'
  }

  _inferVFX(prompt) {
    if (/particle|sparkle|magic|dust/i.test(prompt)) return 'Particle effects'
    if (/glitch|static|glitchy|digital/i.test(prompt)) return 'Glitch effects'
    if (/hologram|holographic|projection/i.test(prompt)) return 'Holographic projections'
    if (/fire|flame|explosion|energy/i.test(prompt)) return 'Energy effects'
    return 'Subtle atmospheric effects'
  }

  _extractObjectives(params) {
    const objectives = []
    const prompt = (params.prompt || params.description || '')
    if (/engage|capture|attention|grab/i.test(prompt)) objectives.push('Capture audience attention')
    if (/inform|explain|educate|demonstrate/i.test(prompt)) objectives.push('Inform and educate')
    if (/brand|identity|awareness|recognition/i.test(prompt)) objectives.push('Build brand awareness')
    if (/convert|cta|action|drive/i.test(prompt)) objectives.push('Drive user action')
    if (/entertain|delight|surprise|impress/i.test(prompt)) objectives.push('Entertain and delight')
    if (objectives.length === 0) objectives.push('Deliver premium visual experience')
    return objectives
  }

  _extractVisualElements(params) {
    const elements = []
    if (params.logo) elements.push('Brand logo')
    if (params.typography) elements.push('Custom typography')
    if (params.images) elements.push('Brand imagery')
    if (params.icons) elements.push('Icon system')
    elements.push('Cinematic backgrounds')
    return elements
  }

  _deriveCreativeStrategy(brief) {
    const sections = brief.sections
    return {
      approach: sections['creative-vision']?.vision?.slice(0, 100) || 'Premium cinematic approach',
      visualStrategy: `Focus on ${sections['visual-direction']?.style || 'modern premium'} aesthetic`,
      motionStrategy: `${sections['motion-language']?.pacing || 'Cinematic'} pacing with ${sections['motion-language']?.easing || 'smooth'} easing`,
      riskMitigation: 'Early style frame approval, iterative feedback cycles'
    }
  }

  _assessRisks(brief) {
    return {
      creativeRisks: ['Direction misalignment with brand guidelines'],
      technicalRisks: ['Rendering time constraints with complex effects'],
      timelineRisks: ['Revision cycles exceeding planned capacity'],
      overallRisk: 'Low to moderate'
    }
  }

  _generateProductionNotes(brief) {
    return [
      'Begin with style frames for direction approval',
      'Use reference materials for visual alignment',
      'Implement feedback in structured revision rounds',
      'Deliver intermediate renders for review'
    ]
  }

  _generateDeliverables(brief) {
    return [
      'Creative brief document',
      'Style frames (3-5 key frames)',
      'Motion tests (2-3 animation passes)',
      'Final render (multiple formats)',
      'Source files (After Effects project)'
    ]
  }

  _defaultSection(section, params) {
    return { section, content: `Section: ${section} — content to be defined based on project requirements.` }
  }

  _assembleBrief(brief) {
    const parts = [`# Creative Brief: ${brief.sections['project-overview']?.title || 'Untitled'}`, `Generated: ${new Date(brief.generatedAt).toISOString()}`]
    for (const [key, content] of Object.entries(brief.sections)) {
      const label = key.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
      if (typeof content === 'object' && content !== null) {
        parts.push(`\n## ${label}\n${Object.entries(content).map(([k, v]) => `- **${k}**: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join('\n')}`)
      } else {
        parts.push(`\n## ${label}\n${content}`)
      }
    }
    return parts.join('\n')
  }

  _calculateConfidence(brief) {
    const filledSections = Object.values(brief.sections).filter(s => s && typeof s === 'object' && Object.keys(s).length > 0).length
    const totalSections = Object.keys(brief.sections).length
    return totalSections > 0 ? Math.min(0.5 + (filledSections / totalSections) * 0.4, 0.95) : 0.5
  }

  _getAllSections() {
    return [
      'project-overview', 'creative-vision', 'visual-direction',
      'motion-language', 'technical-specifications', 'timeline',
      'success-criteria', 'references-inspiration'
    ]
  }

  registerTemplate(name, config) {
    this.templates.set(name, config)
  }

  getBrief(briefId) {
    return this.briefs.get(briefId) || null
  }

  destroy() {
    this.briefs.clear()
    this.templates.clear()
  }
}

module.exports = { CreativeBriefGenerator }
