// MotionExecutionPlanBuilder - Builds final executable motion plans for AE execution
export class MotionExecutionPlanBuilder {
  constructor(plugin) {
    this.plugin = plugin
    this.reasoningEngine = plugin.systems?.MotionReasoningEngine || null
    this.behaviorSynth = plugin.systems?.AnimationBehaviorSynthesizer || null
    this.motionComposer = plugin.systems?.ProceduralMotionComposer || null
    this.timingEngine = plugin.systems?.TimingIntelligenceEngine || null
    this.easingGen = plugin.systems?.EasingProfileGenerator || null
    this.keyframeBuilder = plugin.systems?.KeyframeStructureBuilder || null
    this.patternLib = plugin.systems?.MotionPatternLibrary || null
    this.presetGen = plugin.systems?.MotionPresetGenerator || null
    this.cinematicEngine = plugin.systems?.CinematicMotionEngine || null
    this.translator = plugin.systems?.PromptToMotionTranslator || null
    this.variationGen = plugin.systems?.MotionVariationGenerator || null
    this.constraintSys = plugin.systems?.MotionConstraintSystem || null
    this.hierarchyBuilder = plugin.systems?.MotionHierarchyBuilder || null
    this.transitionEngine = plugin.systems?.TransitionLogicEngine || null
    this.loopGen = plugin.systems?.MotionLoopGenerator || null
    this.speedCtrl = plugin.systems?.DynamicSpeedController || null
    this.interpEngine = plugin.systems?.SmartInterpolationEngine || null
    this.complexityBalancer = plugin.systems?.AnimationComplexityBalancer || null
  }

  async initialize() {
    return this
  }

  build(prompt, context) {
    const plan = {
      id: this._generateId(),
      source: prompt,
      timestamp: Date.now(),
      pipeline: [],
      metadata: {
        totalDuration: 0,
        layerCount: context?.layerCount || 1,
        keyframeCount: 0,
        complexity: 0
      }
    }
    const translation = this.translator
      ? this.translator.translate(prompt, context)
      : this._fallbackTranslation(prompt, context)
    if (translation.structure) {
      plan.structure = translation.structure
      plan.metadata.keyframeCount = translation.structure.metadata?.totalKeyframes || 0
    }
    plan.reasoning = translation.reasoning
    plan.behaviors = translation.behaviors
    plan.composedPlan = translation.composedPlan
    plan.timing = translation.timing
    plan.easingProfile = translation.easingProfile
    plan.metadata.totalDuration = translation.metadata.duration || 0
    plan.metadata.type = translation.metadata.type || 'transform'
    plan.metadata.confidence = translation.metadata.confidence || 0.5
    if (context?.constraints && this.constraintSys) {
      plan.constrained = this.constraintSys.constrain(plan)
    }
    if (context?.layerGraph && this.hierarchyBuilder) {
      plan.hierarchy = this.hierarchyBuilder.build(plan, context.layerGraph)
    }
    if (context?.speedCurve && this.speedCtrl) {
      plan.modulated = this.speedCtrl.modulate(plan, context.speedCurve)
    }
    if (context?.maxComplexity && this.complexityBalancer) {
      plan.balanced = this.complexityBalancer.balance(plan, { maxComplexity: context.maxComplexity })
    }
    plan.jsxScript = this._generateJSX(plan, context)
    plan.pipeline = this._buildPipeline(plan)
    return plan
  }

  buildFromPreset(presetName, context) {
    if (!this.translator) return this.build(presetName, context)
    const translation = this.translator.translateToPreset(presetName, context)
    if (!translation) return this.build(presetName, context)
    return this._fromTranslation(translation, 'preset:' + presetName, context)
  }

  buildFromCinematic(shotName, context) {
    if (!this.translator) return this.build(shotName, context)
    const translation = this.translator.translateCinematic(shotName, context)
    if (!translation) return this.build(shotName, context)
    return this._fromTranslation(translation, 'cinematic:' + shotName, context)
  }

  buildSequence(scenes) {
    let totalDuration = 0
    const sequence = []
    for (const scene of scenes) {
      const plan = this.build(scene.prompt, {
        ...scene.context,
        startOffset: totalDuration
      })
      plan.sceneIndex = sequence.length
      plan.startOffset = totalDuration
      totalDuration += plan.metadata.totalDuration
      sequence.push(plan)
    }
    return {
      type: 'sequence',
      scenes: sequence,
      totalDuration,
      sceneCount: scenes.length
    }
  }

  _fromTranslation(translation, source, context) {
    const plan = {
      id: this._generateId(),
      source,
      timestamp: Date.now(),
      pipeline: [],
      metadata: { ...translation.metadata }
    }
    Object.assign(plan, translation)
    plan.jsxScript = this._generateJSX(plan, context)
    plan.pipeline = this._buildPipeline(plan)
    return plan
  }

  _generateJSX(plan, context) {
    if (!plan.structure || !context?.compId) return null
    return this.keyframeBuilder
      ? this.keyframeBuilder.buildJSXScript(plan.structure, context.compId)
      : null
  }

  _buildPipeline(plan) {
    const pipeline = []
    pipeline.push({ stage: 'reason', input: plan.source, output: 'reasoning' })
    pipeline.push({ stage: 'synthesize', input: 'reasoning', output: 'behaviors' })
    pipeline.push({ stage: 'compose', input: 'behaviors', output: 'composedPlan' })
    pipeline.push({ stage: 'time', input: 'reasoning,behaviors', output: 'timing' })
    pipeline.push({ stage: 'ease', input: 'behaviors', output: 'easingProfile' })
    pipeline.push({ stage: 'build_keyframes', input: 'composedPlan,timing,easing', output: 'structure' })
    pipeline.push({ stage: 'assemble', input: 'structure', output: 'plan' })
    return pipeline
  }

  _generateId() {
    return 'mp_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6)
  }

  _fallbackTranslation(prompt, context) {
    const intent = { prompt, layerCount: context?.layerCount || 1 }
    const reasoning = this.reasoningEngine ? this.reasoningEngine.analyze(intent) : { type: 'transform', confidence: 0.3 }
    const behaviors = this.behaviorSynth ? this.behaviorSynth.synthesize(reasoning, context?.constraints) : []
    const composed = this.motionComposer ? this.motionComposer.compose(behaviors[0] || {}, context?.layerCount || 1) : null
    const timing = this.timingEngine ? this.timingEngine.calculateTiming(reasoning, behaviors[0] || {}, context?.layerCount || 1) : null
    const easing = this.easingGen ? this.easingGen.resolve((behaviors[0] || {}).easing || 'ease_out') : null
    const structure = this.keyframeBuilder && composed && timing ? this.keyframeBuilder.build(composed, timing, this.easingGen) : null
    return {
      reasoning, behaviors, composedPlan: composed, timing, easingProfile: easing, structure,
      metadata: {
        duration: timing?.totalDuration || 0, layerCount: context?.layerCount || 1,
        keyframeCount: structure?.metadata?.totalKeyframes || 0, type: reasoning.type, confidence: reasoning.confidence
      }
    }
  }

  generateReport(plan) {
    return {
      id: plan.id,
      source: plan.source,
      duration: plan.metadata.totalDuration,
      layers: plan.metadata.layerCount,
      keyframes: plan.metadata.keyframeCount,
      type: plan.metadata.type,
      confidence: plan.metadata.confidence,
      pipelineStages: plan.pipeline.length,
      hasJSX: !!plan.jsxScript,
      hasHierarchy: !!plan.hierarchy,
      hasModulation: !!plan.modulated,
      complexity: plan.metadata.complexity
    }
  }

  destroy() {}
}
