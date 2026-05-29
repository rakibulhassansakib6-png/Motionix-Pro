const EventEmitter = require('events')

class CreativeReasoningEngine extends EventEmitter {
  constructor() {
    super()
    this.reasoningSessions = new Map()
    this.reasoningPatterns = new Map()
    this.defaultConfig = {
      maxReasoningSteps: 5,
      temperatureExploration: 0.8,
      temperatureFocus: 0.4,
      maxAlternatives: 3,
      confidenceThreshold: 0.6
    }
  }

  createSession(sessionId, context = {}) {
    const cfg = { ...this.defaultConfig, ...context.config }
    this.reasoningSessions.set(sessionId, {
      id: sessionId,
      config: cfg,
      context,
      steps: [],
      alternatives: [],
      conclusions: [],
      metadata: { startedAt: Date.now(), stepCount: 0 }
    })
    return sessionId
  }

  async reason(sessionId, prompt, constraints = {}) {
    const session = this._getSession(sessionId)
    this.emit('reasoning:start', { sessionId, prompt })

    const steps = []
    const problem = await this._understandProblem(prompt, session.context)
    steps.push(problem)
    this.emit('reasoning:step', { sessionId, step: 'problem-understanding', result: problem })

    const analysis = await this._analyzeCreative(problem, constraints)
    steps.push(analysis)
    this.emit('reasoning:step', { sessionId, step: 'creative-analysis', result: analysis })

    const alternatives = await this._generateAlternatives(problem, analysis, session.config)
    steps.push({ type: 'alternatives', count: alternatives.length, alternatives })
    this.emit('reasoning:step', { sessionId, step: 'alternatives', count: alternatives.length })

    const selection = await this._selectDirection(alternatives, constraints)
    steps.push(selection)
    this.emit('reasoning:step', { sessionId, step: 'direction-selection', result: selection })

    const conclusion = await this._formulateConclusion(problem, analysis, selection, constraints)
    steps.push(conclusion)
    this.emit('reasoning:step', { sessionId, step: 'conclusion', result: conclusion })

    const reasoning = {
      sessionId,
      steps,
      conclusion,
      alternativesGenerated: alternatives.length,
      confidence: this._calculateConfidence(steps),
      metadata: {
        startedAt: session.metadata.startedAt,
        completedAt: Date.now(),
        totalSteps: steps.length
      }
    }

    session.steps = steps
    session.conclusions.push(conclusion)
    session.metadata.stepCount = steps.length

    this.emit('reasoning:complete', { sessionId, reasoning })
    return reasoning
  }

  async _understandProblem(prompt, context) {
    const category = this._categorizeProblem(prompt)
    const keyElements = this._extractKeyElements(prompt)
    const constraints = this._extractConstraints(prompt, context)
    const intent = this._inferIntent(prompt)

    const categoryRationale = this._generateCategoryRationale(category, prompt)
    const intentRationale = this._generateIntentRationale(intent, prompt)

    return {
      type: 'problem-understanding',
      prompt,
      category,
      categoryRationale,
      keyElements,
      creativeConstraints: constraints,
      constraintRationale: constraints.length > 0
        ? `Identified ${constraints.length} creative constraints that will shape the direction: ${constraints.join(', ')}. These parameters define the creative boundaries within which we must operate.`
        : 'No explicit constraints detected — providing maximum creative latitude while maintaining professional cinematic standards.',
      intent,
      intentRationale,
      directorialNote: this._generateDirectorialNote(category, intent, keyElements),
      confidence: 0.8
    }
  }

  _generateCategoryRationale(category, prompt) {
    const rationales = {
      'motion-design': 'Classified as motion design — the primary creative vehicle is kinetic expression. This discipline demands deep understanding of timing, easing, spatial relationships, and choreographed movement across the visual field.',
      'visual-style': 'Visual style category — the core creative challenge is aesthetic identity. This requires defining a cohesive visual language encompassing color theory, texture, lighting, and compositional philosophy.',
      'creative-concept': 'Creative concept category — the fundamental challenge is ideation and narrative framing. The director must establish a compelling creative thesis that guides all downstream execution decisions.',
      'color-design': 'Color design category — the primary creative instrument is the palette. Color psychology, cultural associations, and emotional temperature must be carefully orchestrated to support the narrative intent.',
      'typography': 'Typography as the core creative element — type carries both semantic meaning and visual personality. The choice of typeface, weight, spacing, and hierarchy defines the voice of the piece.',
      'composition': 'Composition analysis — the spatial arrangement of elements determines visual hierarchy and viewer attention flow. Professional composition considers rule of thirds, golden ratio, leading lines, and negative space.',
      'branding': 'Brand-creative crossover — the creative must serve both expressive and identity functions. Brand guidelines provide structural constraints while leaving room for cinematic interpretation.',
      'creative-design': 'General creative design — a multidisciplinary approach is warranted. The solution should demonstrate sophisticated visual thinking while maintaining coherence across all design dimensions.'
    }
    return rationales[category] || 'Creative problem requiring nuanced understanding of visual communication principles and cinematic craftsmanship.'
  }

  _generateIntentRationale(intent, prompt) {
    const rationales = {
      'generation': 'Generation intent — the creative director must produce original work from conceptual foundations. This requires synthesis of reference knowledge, stylistic awareness, and technical execution capability.',
      'analysis': 'Analysis intent — the director evaluates existing creative work against professional cinematic standards. The critique should identify both strengths and specific, actionable areas for refinement.',
      'optimization': 'Optimization intent — refining an existing creative direction to elevate its quality. The focus is on targeted improvements that preserve the original intent while enhancing execution quality.',
      'understanding': "Understanding intent — the director interprets creative materials to extract their underlying principles and techniques. This is akin to a cinematographer studying a reference film's lighting setup.",
      'comparison': 'Comparative analysis — evaluating multiple creative approaches against each other. The director assesses each option through the lens of emotional impact, technical feasibility, and audience engagement.',
      'exploration': 'Exploration mode — the creative journey is open-ended. The director generates multiple conceptual directions before converging on the most promising avenue for development.'
    }
    return rationales[intent] || 'The creative intent shapes how the director approaches the problem — whether through generative creation, analytical evaluation, or iterative refinement.'
  }

  _generateDirectorialNote(category, intent, keyElements) {
    const notes = []
    if (category === 'motion-design' || category === 'visual-style') {
      notes.push('As a creative director, I consider how each element serves the emotional narrative.')
    }
    if (intent === 'generation' || intent === 'exploration') {
      notes.push('I will explore multiple conceptual avenues before committing to a direction.')
    }
    if (keyElements.length > 0) {
      notes.push(`Key creative levers identified: ${keyElements.join(', ')} — these will anchor the creative strategy.`)
    }
    notes.push('My approach balances artistic ambition with production reality.')
    return notes.join(' ')
  }

  _categorizeProblem(prompt) {
    if (/motion|animation|transition|kinetic|movement|easing/i.test(prompt)) return 'motion-design'
    if (/style|visual|look|aesthetic|vibe|moodboard/i.test(prompt)) return 'visual-style'
    if (/concept|idea|creative|direction|narrative|story/i.test(prompt)) return 'creative-concept'
    if (/color|palette|scheme|hue|chroma|tint|shade/i.test(prompt)) return 'color-design'
    if (/typography|font|typeface|lettering|typesetting|glyph/i.test(prompt)) return 'typography'
    if (/composition|layout|arrange|structure|spatial|grid/i.test(prompt)) return 'composition'
    if (/brand|identity|logo|guideline|corporate/i.test(prompt)) return 'branding'
    return 'creative-design'
  }

  _extractKeyElements(prompt) {
    const elements = []
    const patterns = [
      /(?:color|palette)\s*(?:scheme)?\s*[:is]+?\s*([^.,\n]+)/gi,
      /(?:style|aesthetic)\s*[:is]+?\s*([^.,\n]+)/gi,
      /(?:motion|animation)\s*(?:style)?\s*[:is]+?\s*([^.,\n]+)/gi,
      /(?:theme|mood|tone)\s*[:is]+?\s*([^.,\n]+)/gi,
      /(?:target|audience|viewer|demographic)\s*[:is]+?\s*([^.,\n]+)/gi,
      /(?:industry|sector|vertical|field)\s*[:is]+?\s*([^.,\n]+)/gi,
      /(?:camera|shot|angle|perspective)\s*[:is]+?\s*([^.,\n]+)/gi,
      /(?:transition|cut|edit)\s*(?:style)?\s*[:is]+?\s*([^.,\n]+)/gi,
      /(?:pace|rhythm|tempo|timing)\s*[:is]+?\s*([^.,\n]+)/gi
    ]
    for (const pattern of patterns) {
      const match = pattern.exec(prompt)
      if (match && match[1]) elements.push(match[1].trim())
    }
    return elements.length > 0 ? elements : [prompt.slice(0, 50)]
  }

  _extractConstraints(prompt, context) {
    const constraints = []
    if (/must|required|need|should|exact|specific/i.test(prompt)) constraints.push('specific-requirements')
    if (/budget|limit|minimal|simple|restrained/i.test(prompt)) constraints.push('resource-limited')
    if (/brand|guideline|identity|guidelines/i.test(prompt)) constraints.push('brand-constrained')
    if (/deadline|quick|fast|urgent|tight/i.test(prompt)) constraints.push('time-constrained')
    if (/premium|luxury|high-end|elevated/i.test(prompt)) constraints.push('quality-target')
    if (context.projectType) constraints.push(`project-type:${context.projectType}`)
    if (context.platform) constraints.push(`platform:${context.platform}`)
    return constraints
  }

  _inferIntent(prompt) {
    if (/create|generate|design|build|make|produce|craft/i.test(prompt)) return 'generation'
    if (/analyze|evaluate|assess|review|critique|audit|diagnose/i.test(prompt)) return 'analysis'
    if (/improve|optimize|enhance|refine|elevate|polish/i.test(prompt)) return 'optimization'
    if (/explain|describe|understand|interpret|break.?down/i.test(prompt)) return 'understanding'
    if (/compare|contrast|differentiate|versus|vs/i.test(prompt)) return 'comparison'
    return 'exploration'
  }

  async _analyzeCreative(problem, constraints) {
    const feasibility = this._assessFeasibility(problem)
    const novelty = this._assessNovelty(problem)
    const complexity = this._assessComplexity(problem)

    return {
      type: 'creative-analysis',
      feasibility,
      feasibilityRationale: this._generateFeasibilityRationale(feasibility, problem),
      novelty,
      noveltyRationale: this._generateNoveltyRationale(novelty, problem),
      complexity,
      complexityRationale: this._generateComplexityRationale(complexity, problem),
      risks: this._identifyRisks(problem),
      riskRationale: this._generateRiskRationale(problem),
      opportunities: this._identifyOpportunities(problem),
      opportunityRationale: this._generateOpportunityRationale(problem),
      tradeoffAnalysis: this._performTradeoffAnalysis(problem),
      confidence: 0.75
    }
  }

  _generateFeasibilityRationale(feasibility, problem) {
    if (feasibility.level === 'high') {
      return 'The creative direction is well-aligned with available resources and technical capabilities. The concept is grounded in proven cinematic techniques that can be reliably executed.'
    }
    if (feasibility.level === 'medium') {
      return 'Moderate feasibility — the concept is achievable but may require additional planning or resources for certain elements. Consider simplifying the most complex aspects while preserving the core creative intent.'
    }
    return 'Low feasibility — this direction may require significant additional resources, technical innovation, or timeline extension. A creative pivot or scope adjustment is recommended.'
  }

  _generateNoveltyRationale(novelty, problem) {
    if (novelty.level === 'high') {
      return 'This represents a genuinely fresh creative approach. The novelty carries both opportunity (distinctiveness) and risk (unfamiliar territory). As a director, I balance innovation with execution certainty.'
    }
    if (novelty.level === 'moderate') {
      return 'The creative approach combines familiar techniques in an original configuration. This is the sweet spot for professional work — recognizable enough to communicate, fresh enough to engage.'
    }
    return 'The approach draws from established creative conventions. While this reduces risk, consider injecting one or two novel elements to elevate the work beyond the expected.'
  }

  _generateComplexityRationale(complexity, problem) {
    if (complexity.level === 'high') {
      return `High complexity (${Math.round(complexity.score * 100)}%) — multiple interrelated elements require careful orchestration. Recommend breaking the execution into manageable phases with clear checkpoints.`
    }
    if (complexity.level === 'medium') {
      return `Moderate complexity — the creative scope is well-defined with ${problem.keyElements.length} key elements to coordinate. Standard production workflows should suffice.`
    }
    return `Low complexity — the creative brief is focused and manageable. This allows more attention to craft and detail in the execution phase.`
  }

  _generateRiskRationale(problem) {
    const risks = this._identifyRisks(problem)
    if (risks.length === 0) {
      return 'No significant creative risks identified. The direction is well-defined and achievable within standard production parameters.'
    }
    return `Identified ${risks.length} risk factor(s): ${risks.join(', ')}. As a director, I mitigate these through clear communication, iterative validation, and maintaining creative alternatives.`
  }

  _generateOpportunityRationale(problem) {
    const opps = this._identifyOpportunities(problem)
    if (opps.length === 0) {
      return 'Standard creative opportunity — solid execution will deliver professional results within expected parameters.'
    }
    return `Key opportunities identified: ${opps.join(', ')}. These represent avenues for elevating the work beyond baseline expectations.`
  }

  _performTradeoffAnalysis(problem) {
    const analysis = []
    if (problem.keyElements.length > 3) {
      analysis.push({
        tradeoff: 'Breadth vs. Depth',
        assessment: `${problem.keyElements.length} key elements require prioritization. Recommend focusing on 2-3 for exceptional execution rather than distributing effort across all.`
      })
    }
    if (problem.creativeConstraints.length > 0) {
      analysis.push({
        tradeoff: 'Constraint vs. Creativity',
        assessment: `${problem.creativeConstraints.length} constraints present. Creative excellence within constraints is a hallmark of professional work — limitations often produce the most inventive solutions.`
      })
    }
    analysis.push({
      tradeoff: 'Innovation vs. Reliability',
      assessment: 'Balance bold creative choices with proven execution techniques. The most effective work often uses familiar technical foundations as a platform for novel creative expression.'
    })
    return analysis
  }

  _assessFeasibility(problem) {
    const baseScore = 0.75
    const categoryFactors = {
      'motion-design': 0.05,
      'visual-style': 0,
      'creative-concept': -0.05,
      'color-design': 0.1,
      'typography': 0.08,
      'composition': 0.05,
      'branding': 0.02
    }
    const adjustment = categoryFactors[problem.category] || 0
    const complexityPenalty = Math.min(problem.keyElements.length * 0.03, 0.15)
    const score = Math.max(0.2, Math.min(0.95, baseScore + adjustment - complexityPenalty))
    return { score: Math.round(score * 100) / 100, level: score > 0.8 ? 'high' : score > 0.5 ? 'medium' : 'low' }
  }

  _assessNovelty(problem) {
    const categoryFactors = {
      'motion-design': 0.55,
      'visual-style': 0.65,
      'creative-concept': 0.7,
      'color-design': 0.4,
      'typography': 0.5,
      'composition': 0.45,
      'branding': 0.3
    }
    const base = categoryFactors[problem.category] || 0.5
    const uniqueTerms = /experimental|fusion|unique|novel|unconventional|cutting.?edge/i.test(problem.prompt) ? 0.15 : 0
    const score = Math.min(0.95, base + uniqueTerms)
    return { score: Math.round(score * 100) / 100, level: score > 0.6 ? 'high' : score > 0.4 ? 'moderate' : 'low', uniqueAspects: ['creative-adaptation'] }
  }

  _assessComplexity(problem) {
    const elements = problem.keyElements.length
    const categoryMultiplier = {
      'motion-design': 1.2,
      'creative-concept': 1.1,
      'visual-style': 1.0,
      'composition': 0.9,
      'color-design': 0.7,
      'typography': 0.6,
      'branding': 0.8
    }
    const mult = categoryMultiplier[problem.category] || 1.0
    const score = Math.min(1, (elements / 5) * mult)
    return { score: Math.round(score * 100) / 100, level: score > 0.6 ? 'high' : score > 0.3 ? 'medium' : 'low' }
  }

  _identifyRisks(problem) {
    const risks = []
    if (problem.keyElements.length === 0) risks.push('unclear-direction')
    if (problem.creativeConstraints.length > 3) risks.push('over-constrained')
    if (/multiple|complex|intricate|sophisticated/i.test(problem.prompt)) risks.push('scope-creep')
    if (/vague|open|anything|whatever/i.test(problem.prompt)) risks.push('ambiguous-brief')
    return risks
  }

  _identifyOpportunities(problem) {
    const opps = []
    if (problem.category === 'motion-design') opps.push('kinetic-storytelling')
    if (problem.category === 'visual-style') opps.push('style-fusion')
    if (problem.intent === 'generation') opps.push('creative-freedom')
    if (problem.intent === 'optimization') opps.push('incremental-improvement')
    if (problem.creativeConstraints.length === 0) opps.push('unconstrained-creativity')
    if (/premium|luxury|cinematic|epic/i.test(problem.prompt)) opps.push('premium-production-value')
    return opps
  }

  async _generateAlternatives(problem, analysis, config) {
    const count = Math.min(config.maxAlternatives, 3)
    const alternatives = []
    for (let i = 0; i < count; i++) {
      const direction = this._generateDirection(problem, i)
      const approach = i === 0 ? 'conservative' : i === 1 ? 'balanced' : 'experimental'
      const riskLevel = i === 0 ? 'low' : i === 1 ? 'medium' : 'high'
      alternatives.push({
        id: `alt_${i + 1}`,
        direction,
        approach,
        riskLevel,
        estimatedImpact: i === 2 ? 0.85 : 0.6 + i * 0.1,
        confidence: 0.65 - i * 0.1,
        directorialRationale: this._generateAlternativeRationale(direction, approach, i, problem),
        cameraPsychology: this._generateCameraPsychology(direction, approach),
        narrativeRationale: this._generateNarrativeRationale(direction, approach),
        styleTradeoff: this._generateStyleTradeoff(direction, approach),
        rationale: `Alternative ${i + 1} — ${approach} approach using ${direction} direction. ${this._generateAlternativeRationale(direction, approach, i, problem)}`
      })
    }
    return alternatives
  }

  _generateAlternativeRationale(direction, approach, index, problem) {
    const rationales = {
      'premium-cinematic': 'Leverages cinematic depth, controlled camera movement, and premium typography to create a sophisticated visual experience. Best for brand storytelling where emotional resonance drives engagement.',
      'modern-minimal': 'Employs clean composition, restrained motion, and purposeful negative space. The minimalist approach lets content breathe and communicates confidence through restraint.',
      'bold-experimental': 'Pushes creative boundaries with unconventional compositions, dynamic pacing, and unexpected transitions. High-risk, high-reward approach that can produce distinctive, memorable work.',
      'organic-fluid': 'Uses flowing motion, natural easing curves, and seamless transitions to create a living, breathing visual experience. The organic quality evokes authenticity and emotional warmth.',
      'tech-futuristic': 'Embraces digital-native aesthetics — glitch effects, neon accents, precise geometric motion. Speaks to innovation-forward audiences and technology-focused narratives.'
    }
    return rationales[direction] || 'A directed creative approach balancing aesthetic ambition with production pragmatism.'
  }

  _generateCameraPsychology(direction, approach) {
    const psychologies = {
      'premium-cinematic': 'Slow push-ins draw viewers into key moments; controlled pans guide attention deliberately. Camera movement feels intentional and unhurried, communicating confidence and production value.',
      'modern-minimal': 'Camera remains largely static with subtle micro-movements. The stillness creates a meditative quality that allows composition and typography to command attention without kinetic competition.',
      'bold-experimental': 'Dynamic whip pans, Dutch angles, and dramatic zooms create visual tension and energy. Camera becomes an active storytelling device that keeps viewers perceptually engaged.',
      'organic-fluid': 'Handheld-style micro-movements, gentle floating, and organic camera drift create intimacy. The camera feels like a living observer rather than a mechanical device.',
      'tech-futuristic': 'Precise, programmed camera moves — algorithmic pans, grid-based orbits, and snap-zooms. The mechanical precision reinforces the technological aesthetic.'
    }
    return psychologies[direction] || 'Camera movement is purposeful — each move serves narrative clarity and emotional impact.'
  }

  _generateNarrativeRationale(direction, approach) {
    const narratives = {
      'premium-cinematic': 'Narrative arcs follow classic three-act structure with clear emotional beats. Build-up, climax, and resolution are paced for maximum emotional impact.',
      'modern-minimal': 'Narrative is distilled to its essence — every scene serves a clear purpose. The economy of storytelling creates focus and memorability.',
      'bold-experimental': 'Non-linear or associative narrative structure that rewards active viewing. The storytelling challenges conventions to create a distinctive brand voice.',
      'organic-fluid': 'Narrative flows naturally from scene to scene with seamless transitions. The fluidity mirrors how stories naturally unfold in human experience.',
      'tech-futuristic': 'Narrative embraces digital-native storytelling conventions — rapid cuts, split screens, and information-dense compositions that reflect contemporary media consumption.'
    }
    return narratives[direction] || 'Narrative structure is designed to engage, inform, and leave a lasting impression.'
  }

  _generateStyleTradeoff(direction, approach) {
    const tradeoffs = {
      'premium-cinematic': 'Tradeoff: Higher production complexity for greater emotional resonance. Requires careful attention to lighting, depth, and camera language.',
      'modern-minimal': 'Tradeoff: Less visual stimulation for greater clarity. Every element must earn its place — no decorative motion or ornamental design.',
      'bold-experimental': 'Tradeoff: Maximum distinctiveness for broader audience risk. Bold choices may polarize — works best when the brand can own a distinctive point of view.',
      'organic-fluid': 'Tradeoff: Natural feel for precise control. Organic motion can be less predictable but creates authentic emotional connection.',
      'tech-futuristic': 'Tradeoff: Contemporary relevance for timelessness. Tech aesthetics date quickly — best for short-term campaign work rather than evergreen content.'
    }
    return tradeoffs[direction] || 'Standard creative tradeoff: balancing production resources with creative ambition.'
  }

  _generateDirection(problem, index) {
    const categoryDefault = {
      'motion-design': 'premium-cinematic',
      'visual-style': 'modern-minimal',
      'creative-concept': 'bold-experimental',
      'color-design': 'organic-fluid',
      'typography': 'modern-minimal',
      'composition': 'premium-cinematic',
      'branding': 'modern-minimal'
    }
    const dirs = ['premium-cinematic', 'modern-minimal', 'bold-experimental', 'organic-fluid', 'tech-futuristic']
    const preferred = categoryDefault[problem.category]
    if (index === 0 && preferred) return preferred
    const filtered = dirs.filter(d => d !== preferred)
    return filtered[(index - 1 + filtered.length) % filtered.length]
  }

  async _selectDirection(alternatives, constraints) {
    const scored = alternatives.map(a => ({
      ...a,
      finalScore: a.estimatedImpact * 0.35 + a.confidence * 0.25 + (a.riskLevel === 'low' ? 0.2 : a.riskLevel === 'medium' ? 0.15 : 0.05)
    }))
    scored.sort((a, b) => b.finalScore - a.finalScore)
    const selected = scored[0]

    let selectionRationale = ''
    if (selected.riskLevel === 'low') {
      selectionRationale = `Selected ${selected.direction} (${selected.approach}) — this direction offers the most reliable path to professional-quality output. The ${selected.direction} approach combines proven cinematic techniques with ${selected.narrativeRationale.slice(0, 60)}...`
    } else if (selected.riskLevel === 'medium') {
      selectionRationale = `Selected ${selected.direction} (${selected.approach}) — this balanced approach offers creative distinction without excessive production risk. The ${selected.direction} aesthetic will resonate through ${selected.cameraPsychology.slice(0, 60)}...`
    } else {
      selectionRationale = `Selected ${selected.direction} (${selected.approach}) — this bold direction maximizes creative impact. While higher risk, the ${selected.direction} approach has the potential to produce distinctive, memorable work. ${selected.styleTradeoff}`
    }

    return {
      type: 'direction-selection',
      selected,
      alternatives: scored.map(a => ({
        id: a.id, direction: a.direction, approach: a.approach,
        riskLevel: a.riskLevel, score: Math.round(a.finalScore * 100) / 100
      })),
      selectionRationale,
      creativeDirectorNote: `After evaluating ${scored.length} creative directions, I recommend "${selected.direction}" with a "${selected.approach}" execution strategy. This choice optimizes for ${selected.riskLevel === 'low' ? 'reliable quality with strong emotional resonance' : selected.riskLevel === 'medium' ? 'creative distinction within production realities' : 'maximum creative impact with managed risk'}.`
    }
  }

  async _formulateConclusion(problem, analysis, selection, constraints) {
    return {
      type: 'conclusion',
      direction: selection.selected.direction,
      approach: selection.selected.approach,
      creativeStrategy: this._deriveStrategy(problem, selection),
      nextSteps: this._generateNextSteps(problem, selection),
      keyInsights: [
        `Category: ${problem.category}`,
        `Intent: ${problem.intent}`,
        `Feasibility: ${analysis.feasibility.level}`,
        `Novelty: ${analysis.novelty.level}`
      ],
      confidence: selection.selected.finalScore
    }
  }

  _deriveStrategy(problem, selection) {
    if (selection.selected.riskLevel === 'low') return 'safe-execution'
    if (selection.selected.riskLevel === 'medium') return 'balanced-innovation'
    return 'bold-exploration'
  }

  _generateNextSteps(problem, selection) {
    const steps = ['Define creative brief based on direction']
    if (problem.keyElements.length > 0) steps.push('Map key elements to visual language')
    steps.push('Develop style frames and motion tests')
    steps.push('Create final production assets')
    return steps
  }

  _calculateConfidence(steps) {
    const confs = steps.map(s => s.confidence || 0.5)
    return confs.reduce((a, b) => a + b, 0) / confs.length
  }

  getSession(sessionId) {
    return this.reasoningSessions.get(sessionId) || null
  }

  getSessionSummary(sessionId) {
    const session = this.reasoningSessions.get(sessionId)
    if (!session) return null
    return {
      id: session.id,
      steps: session.steps.length,
      conclusions: session.conclusions.length,
      alternativesGenerated: session.steps.filter(s => s.type === 'alternatives').reduce((sum, s) => sum + (s.count || 0), 0),
      duration: Date.now() - session.metadata.startedAt
    }
  }

  clearSession(sessionId) {
    this.reasoningSessions.delete(sessionId)
  }

  destroy() {
    this.reasoningSessions.clear()
    this.reasoningPatterns.clear()
    this.removeAllListeners()
  }
}

module.exports = { CreativeReasoningEngine }
