const EventEmitter = require('events')
const { SYSTEM_TAXONOMY, SYSTEM_CLASSIFICATIONS, DEAD_SYSTEMS, HEURISTIC_SYSTEMS, AI_SYSTEMS, HYBRID_SYSTEMS } = require('../../config/taxonomy')

class AICreativeOrchestrator extends EventEmitter {
  constructor(providerManager) {
    super()
    this.providerManager = providerManager
    this.components = null
    this.initialized = false
    this._taxonomy = SYSTEM_TAXONOMY
    this._deadSystems = DEAD_SYSTEMS
    this._initType = 'EAGER'
    this._initEagerComponents = []
  }

  async initialize() {
    if (this.initialized) return
    const {
      AIProviderRouter, ModelCapabilityRegistry, DynamicModelSelector,
      PromptContextAssembler, ContextCompressionEngine, ReferenceUnderstandingPipeline,
      CreativeReasoningEngine, StyleAnalysisEngine, MotionLanguagePreparation,
      AnimationPatternInference, PromptGenerationEngine,
      CreativeBriefGenerator, VisualConceptExpansion, MoodToStyleTranslator,
      StyleToMotionMapper, ReferenceExplanationEngine, CreativeDirectionGenerator,
      MultiReferenceFusionEngine, AIConversationMemory, StreamingResponseCoordinator,
      IncrementalReasoningPipeline, TokenBudgetManager, ContextPrioritySystem,
      AEGenerationPreparationLayer, ProceduralMotionPreparation,
      RealCinematicChatService,
      CinematicReferenceAnalyzer, PreviewAnalysisEngine, TaskAwareRouter,
      CinematicUnderstandingEngine,
      VisualReferenceAnalysisEngine, CinematicTrendAnalyzer, StyleEvolutionEngine,
      AdvancedMotionUnderstandingEngine, PreviewSequenceService,
      CreativeSelfRefinementSystem, CinematicKnowledgeGraph, CreativeDirectorService,
      EnhancedPreviewAnalysisEngine, CreativeCollaboratorService
    } = require('./index')

    this.components = {
      providerRouter: new AIProviderRouter(this.providerManager),
      modelCapabilityRegistry: new ModelCapabilityRegistry(),
      dynamicModelSelector: new DynamicModelSelector(this.providerManager),
      promptContextAssembler: new PromptContextAssembler(),
      contextCompressionEngine: new ContextCompressionEngine(),
      referenceUnderstandingPipeline: new ReferenceUnderstandingPipeline(),
      creativeReasoningEngine: new CreativeReasoningEngine(),
      styleAnalysisEngine: new StyleAnalysisEngine(),
      motionLanguagePreparation: new MotionLanguagePreparation(),
      animationPatternInference: new AnimationPatternInference(),
      promptGenerationEngine: new PromptGenerationEngine(),
      creativeBriefGenerator: new CreativeBriefGenerator(),
      visualConceptExpansion: new VisualConceptExpansion(),
      moodToStyleTranslator: new MoodToStyleTranslator(),
      styleToMotionMapper: new StyleToMotionMapper(),
      referenceExplanationEngine: new ReferenceExplanationEngine(),
      creativeDirectionGenerator: new CreativeDirectionGenerator(),
      multiReferenceFusionEngine: new MultiReferenceFusionEngine(),
      conversationMemory: new AIConversationMemory(),
      streamingCoordinator: new StreamingResponseCoordinator(this.providerManager),
      incrementalReasoningPipeline: new IncrementalReasoningPipeline(),
      tokenBudgetManager: new TokenBudgetManager(),
      contextPrioritySystem: new ContextPrioritySystem(),
      aeGenerationPreparationLayer: new AEGenerationPreparationLayer(),
      proceduralMotionPreparation: new ProceduralMotionPreparation(),
      realCinematicChat: new RealCinematicChatService(this.providerManager),
      cinematicReferenceAnalyzer: new CinematicReferenceAnalyzer(this.providerManager),
      previewAnalysisEngine: new PreviewAnalysisEngine(this.providerManager),
      taskAwareRouter: new TaskAwareRouter(this.providerManager),
      cinematicUnderstandingEngine: new CinematicUnderstandingEngine(),
      visualReferenceAnalysisEngine: new VisualReferenceAnalysisEngine(this.providerManager),
      cinematicTrendAnalyzer: new CinematicTrendAnalyzer(),
      styleEvolutionEngine: new StyleEvolutionEngine(),
      advancedMotionUnderstandingEngine: new AdvancedMotionUnderstandingEngine(),
      previewSequenceService: new PreviewSequenceService(null, null),
      creativeSelfRefinementSystem: new CreativeSelfRefinementSystem(this.providerManager),
      cinematicKnowledgeGraph: new CinematicKnowledgeGraph(),
      creativeDirectorService: new CreativeDirectorService(this.providerManager),
      enhancedPreviewAnalysisEngine: new EnhancedPreviewAnalysisEngine(this.providerManager),
      creativeCollaboratorService: new CreativeCollaboratorService(this.providerManager)
    }
    await this.components.providerRouter.initialize()
    this.components.modelCapabilityRegistry.initialize()
    this.components.dynamicModelSelector.initialize()
    this.components.promptGenerationEngine.initialize()

    this._systemClassification = Object.fromEntries(
      Object.keys(this.components).map(name => [name, 'ACTIVE'])
    )
    this._systemTaxonomy = Object.fromEntries(
      [...Object.keys(this.components), ...this._deadSystems].map(name => {
        const capName = name.charAt(0).toUpperCase() + name.slice(1)
        const taxonomy = this._taxonomy[capName] || { type: 'UNKNOWN', domain: 'ai', description: 'Unclassified' }
        return [name, taxonomy]
      })
    )
    this._initEagerComponents = Object.keys(this.components)
    for (const name of this._deadSystems) {
      console.warn(`[Orchestrator] ${name} DEFERRED (classified DEAD/EXPERIMENTAL: ${this._taxonomy[name.charAt(0).toUpperCase() + name.slice(1)]?.description || 'no taxonomy entry'}) — will lazily construct on first getComponent() access`)
    }
    console.warn(`[Orchestrator] ${this._deadSystems.length} DEAD/EXPERIMENTAL systems deferred from EAGER init. Lazy construction on first access only.`)

    this.emit('phase6:initialized', {
      phase6Components: [
        'visualReferenceAnalysisEngine', 'cinematicTrendAnalyzer', 'styleEvolutionEngine',
        'advancedMotionUnderstandingEngine', 'previewSequenceService',
        'creativeSelfRefinementSystem', 'cinematicKnowledgeGraph', 'creativeDirectorService',
        'enhancedPreviewAnalysisEngine', 'creativeCollaboratorService'
      ]
    })

    this.initialized = true
    this.emit('orchestrator:initialized', { componentCount: Object.keys(this.components).length })
  }

  async processCreativeRequest(request) {
    if (!this.initialized) await this.initialize()
    const sessionId = 'creative_' + Date.now()
    const { prompt, references, styleProfile, mood, motionStyle, options } = request

    const memorySession = this.components.conversationMemory.createConversation('mem_' + sessionId)
    this.components.conversationMemory.addMessage(memorySession, 'user', prompt || '', { stage: 'request' })

    const taskRouting = await this.components.taskAwareRouter.route(
      options?.taskType || 'creative-direction',
      { preferredProvider: options?.preferredProvider }
    )
    if (taskRouting.routingStrategy !== 'preferred') {
      this.emit('orchestrator:routing', { sessionId, taskType: options?.taskType || 'creative-direction', routing: taskRouting })
    }

    const modelSelection = {
      model: taskRouting.model || options?.preferredModel || 'gpt-4o',
      provider: taskRouting.provider,
      confidence: taskRouting.confidence,
      strategy: taskRouting.routingStrategy,
      ...(await this.components.dynamicModelSelector.select({
        taskType: options?.taskType || 'creative-reasoning',
        prompt: prompt || '',
        preferredProvider: taskRouting.provider,
        requiredCapabilities: options?.requiredCapabilities
      })).catch(() => ({}))
    }

    let styleAnalysis = null
    if (styleProfile) {
      styleAnalysis = await this.components.styleAnalysisEngine.analyze(styleProfile)
    } else if (prompt) {
      styleAnalysis = await this.components.styleAnalysisEngine.analyze(prompt)
    }

    let referenceAnalysis = null
    if (references && references.length > 0) {
      const refPipeline = this.components.referenceUnderstandingPipeline
      referenceAnalysis = await refPipeline.analyze(references, { prompt })
    }

    let cinematicReferenceAnalysis = null
    if (references && references.length > 0) {
      cinematicReferenceAnalysis = await this.components.cinematicReferenceAnalyzer.analyzeBatch(references)
    }

    let moodToStyle = null
    if (mood) {
      moodToStyle = await this.components.moodToStyleTranslator.translate(mood)
    }

    let motionLanguage = null
    if (motionStyle || styleAnalysis) {
      motionLanguage = await this.components.motionLanguagePreparation.prepare({
        styleProfile: styleAnalysis || undefined,
        description: motionStyle || prompt || ''
      })
    }

    let reasoning = null
    if (options?.reasoning !== false) {
      const reasoningSession = this.components.creativeReasoningEngine.createSession('reason_' + sessionId, { prompt, styleAnalysis })
      reasoning = await this.components.creativeReasoningEngine.reason(reasoningSession, prompt, options?.constraints)
    }

    let creativeDirection = null
    if (options?.generateDirection !== false) {
      creativeDirection = await this.components.creativeDirectionGenerator.generate({
        prompt,
        styleProfile: styleAnalysis || undefined,
        references: references || [],
        context: options?.context
      })
    }

    let brief = null
    if (options?.generateBrief) {
      brief = await this.components.creativeBriefGenerator.generate({
        prompt,
        styleProfile: styleAnalysis || undefined,
        references: references || [],
        ...options?.briefOptions
      })
    }

    let conceptExpansion = null
    if (options?.expandConcept && prompt) {
      conceptExpansion = await this.components.visualConceptExpansion.expand({
        description: prompt,
        styleProfile: styleAnalysis || undefined
      })
    }

    let styleToMotion = null
    if (styleAnalysis) {
      styleToMotion = await this.components.styleToMotionMapper.map(styleAnalysis)
    }

    let animationPatterns = null
    if (motionLanguage) {
      animationPatterns = await this.components.animationPatternInference.infer({
        motionLanguage,
        styleProfile: styleAnalysis || undefined
      })
    }

    let refFusion = null
    if (references && references.length > 1) {
      refFusion = await this.components.multiReferenceFusionEngine.fuse(references, { prompt })
    }

    let refExplanation = null
    if (references && references.length > 0) {
      refExplanation = await this.components.referenceExplanationEngine.explain(references, { prompt })
    }

    let aePrep = null
    if (options?.prepareAE) {
      aePrep = await this.components.aeGenerationPreparationLayer.prepare({
        type: options?.aeType || 'motion-title',
        prompt,
        motionProfile: animationPatterns,
        ...options?.aeOptions
      })
    }

    let proceduralMotion = null
    if (animationPatterns || motionLanguage) {
      proceduralMotion = await this.components.proceduralMotionPreparation.prepare({
        style: styleAnalysis?.primary || 'contemporary',
        pacing: motionLanguage?.properties?.pacing || animationPatterns?.timing?.pacing || 'moderate',
        easing: motionLanguage?.properties?.easing || 'ease-in-out',
        complexity: motionLanguage?.properties?.complexity || 'moderate'
      })
    }

    let cinematicUnderstanding = null
    if (options?.cinematicUnderstanding !== false && creativeDirection) {
      cinematicUnderstanding = await this.components.cinematicUnderstandingEngine.analyze(
        creativeDirection.scenes || [],
        { prompt, creativeDirection, styleProfile: styleAnalysis }
      )
    }

    const response = {
      sessionId,
      taskRouting,
      modelSelection,
      styleAnalysis,
      referenceAnalysis,
      cinematicReferenceAnalysis,
      moodToStyle,
      motionLanguage,
      reasoning,
      creativeDirection,
      brief,
      conceptExpansion,
      styleToMotion,
      animationPatterns,
      refFusion,
      refExplanation,
      aePrep,
      proceduralMotion,
      cinematicUnderstanding
    }

    this.components.conversationMemory.addMessage(memorySession, 'assistant', JSON.stringify({
      hasStyle: !!styleAnalysis,
      hasReasoning: !!reasoning,
      hasDirection: !!creativeDirection,
      hasCinematicUnderstanding: !!cinematicUnderstanding
    }), { stage: 'response' })

    this.emit('request:complete', { sessionId, components: Object.keys(response).filter(k => response[k]).length })
    return response
  }

  getComponent(name) {
    if (this.components?.[name]) return this.components[name]
    if (this._deadSystemFactories?.[name]) {
      if (!this._deadSystemInstances[name]) {
        console.warn(`[Orchestrator] RUNTIME GUARD: DEAD/EXPERIMENTAL system "${name}" accessed via getComponent() — lazily constructing. This system should NOT be used in production flows.`)
        this._deadSystemInstances[name] = this._deadSystemFactories[name]()
      }
      return this._deadSystemInstances[name]
    }
    return null
  }

  getComponents() {
    if (!this.components) return {}
    const result = {}
    for (const [name, component] of Object.entries(this.components)) {
      result[name] = component.constructor.name
    }
    for (const [name, instance] of Object.entries(this._deadSystemInstances || {})) {
      result[name] = `${instance.constructor.name} (DEAD/EXPERIMENTAL, lazily constructed)`
    }
    for (const name of Object.keys(this._deadSystemFactories || {})) {
      if (!result[name]) {
        result[name] = 'LazyProxy (DEAD/EXPERIMENTAL, not yet constructed)'
      }
    }
    return result
  }

  getSystemClassification() {
    if (!this._systemClassification) return {}
    return { ...this._systemClassification }
  }

  getDeadSystems() {
    return this._deadSystems ? [...this._deadSystems] : []
  }

  getSystemTaxonomy() {
    return this._systemTaxonomy ? { ...this._systemTaxonomy } : {}
  }

  getInitMetadata() {
    return {
      initType: this._initType,
      eagerComponentCount: this._initEagerComponents.length,
      deadSystemCount: this._deadSystems?.length || 0,
      deadSystems: this._deadSystems ? [...this._deadSystems] : [],
      lazyInitCandidates: this._deadSystems ? [...this._deadSystems] : [],
      lazyConstructedCount: Object.keys(this._deadSystemInstances || {}).length,
      lazyConstructed: Object.keys(this._deadSystemInstances || {}),
      initialized: this.initialized
    }
  }

  async healthCheck() {
    if (!this.initialized) return { status: 'not-initialized' }
    const checks = {}
    for (const [name, component] of Object.entries(this.components)) {
      checks[name] = !!component
    }
    for (const name of Object.keys(this._deadSystemFactories || {})) {
      checks[name] = !!(this._deadSystemInstances?.[name])
    }
    const allHealthy = Object.values(checks).every(v => v === true)
    return { status: allHealthy ? 'healthy' : 'degraded', componentCount: Object.keys(checks).length, checks }
  }

  destroy() {
    if (!this.components) return
    for (const [, component] of Object.entries(this.components)) {
      if (typeof component.destroy === 'function') {
        try { component.destroy() } catch {}
      }
    }
    for (const [, instance] of Object.entries(this._deadSystemInstances || {})) {
      if (typeof instance.destroy === 'function') {
        try { instance.destroy() } catch {}
      }
    }
    this.components = null
    this._deadSystemInstances = {}
    this._deadSystemFactories = {}
    this.initialized = false
    this.removeAllListeners()
  }
}

module.exports = { AICreativeOrchestrator }
