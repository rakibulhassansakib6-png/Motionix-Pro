export class CreativeWorkflowOrchestrator {
  constructor(plugin) {
    this.plugin = plugin
  }

  async initialize() {
    this.motionEvaluator = this.plugin.getSystem('MotionQualityEvaluator')
    this.sceneCritic = this.plugin.getSystem('SceneCritiqueEngine')
    this.transitionAnalyzer = this.plugin.getSystem('TransitionQualityAnalyzer')
    this.refinementEngine = this.plugin.getSystem('IterativeRefinementEngine')
    this.comparisonEngine = this.plugin.getSystem('CreativeComparisonEngine')
    this.repairSystem = this.plugin.getSystem('AutonomousRepairSystem')
    this.memory = this.plugin.getSystem('WorkflowMemoryEngine')
    this.decisionTracker = this.plugin.getSystem('CreativeDecisionTracker')
    this.multipassCoord = this.plugin.getSystem('MultiPassGenerationCoordinator')
    this.sceneOptimizer = this.plugin.getSystem('SceneOptimizationEngine')
    this.scoringEngine = this.plugin.getSystem('CinematicScoringEngine')
    this.fallbackMgr = this.plugin.getSystem('CreativeFallbackManager')
    this.complexityReg = this.plugin.getSystem('AdaptiveComplexityRegulator')
    this.previewPlanner = this.plugin.getSystem('AutonomousPreviewPlanner')
    this.sequenceEngine = this.plugin.getSystem('SequenceConsistencyEngine')
    this.retryCoord = this.plugin.getSystem('SmartRetryCoordinator')
    this.riskAnalyzer = this.plugin.getSystem('CreativeRiskAnalyzer')
    this.execSupervisor = this.plugin.getSystem('AutonomousExecutionSupervisor')
    this.assemblyEngine = this.plugin.getSystem('FinalCreativeAssemblyEngine')
    return this
  }

  async runWorkflow(params) {
    const sessionId = `wf_${Date.now()}`
    const maxPasses = params.maxPasses || 3
    let bestBrief = null

    this.decisionTracker.startSession(sessionId, params)
    this.memory.store('session_start', { sessionId, params, timestamp: Date.now() })

    const creativeDirector = this.plugin.getSystem('CreativeDirectorOrchestrator')
    const creativeBrief = creativeDirector ? creativeDirector.direct(params.prompt || params, params.context || {}) : null
    if (creativeBrief) {
      this.decisionTracker.logDecision(sessionId, 'creative_direction', { genre: creativeBrief.summary.genre, sceneCount: creativeBrief.summary.sceneCount })
    }

    const adapted = this.complexityReg.regulate(creativeBrief, params)
    this.decisionTracker.logDecision(sessionId, 'complexity_regulation', { originalComplexity: creativeBrief?.summary?.complexity, adaptedTo: adapted.layerLimit })

    const multipassResult = await this.multipassCoord.execute(adapted, creativeBrief, { sessionId })
    this.decisionTracker.logDecision(sessionId, 'multipass_generation', { passes: multipassResult.passes, plansGenerated: multipassResult.plans?.length })

    const evaluatedPlans = await this._evaluatePlans(multipassResult.plans || [], creativeBrief, sessionId)
    if (evaluatedPlans.length === 0) {
      const fallback = this.fallbackMgr.generateFallback(adapted, creativeBrief)
      this.decisionTracker.logDecision(sessionId, 'fallback_triggered', { reason: 'No viable plans after evaluation' })
      const package_ = this.assemblyEngine.assemble(fallback, creativeBrief, [], params)
      this.execSupervisor.validate(package_)
      this.decisionTracker.endSession(sessionId, 'fallback')
      this.memory.store('session_complete', { sessionId, outcome: 'fallback', timestamp: Date.now() })
      return package_
    }

    if (evaluatedPlans.length > 1) {
      const ranked = this.comparisonEngine.compare(evaluatedPlans)
      this.decisionTracker.logDecision(sessionId, 'plan_selection', { selectedScore: ranked[0]?.score, alternatives: ranked.length })
      const selectedPlan = this.retryCoord.executeWithRetry('plan_selection', () => ranked[0]?.plan, { maxRetries: 1 })
      if (!selectedPlan) return this._emergencyFallback(adapted, creativeBrief, sessionId)
      bestBrief = selectedPlan
    } else {
      bestBrief = evaluatedPlans[0]
    }

    let repairedPlan = this.repairSystem.repair(bestBrief, creativeBrief)
    if (repairedPlan) {
      this.decisionTracker.logDecision(sessionId, 'repair_applied', { originalIssues: bestBrief.critique?.issues?.length, repaired: true })
      bestBrief = repairedPlan
    }

    for (let pass = 0; pass < maxPasses; pass++) {
      const score = this.scoringEngine.score(bestBrief, creativeBrief)
      const critique = this.sceneCritic.analyze(bestBrief, creativeBrief)
      const transitionScore = this.transitionAnalyzer.analyze(bestBrief, creativeBrief)
      const motionScore = this.motionEvaluator.evaluate(bestBrief, creativeBrief)

      bestBrief.scores = { cinematic: score, motion: motionScore, transitions: transitionScore, critique: critique.overall }
      bestBrief.critique = critique

      if (score >= 0.7 && motionScore >= 0.6 && transitionScore >= 0.6 && critique.overall >= 0.6) break

      const refined = this.refinementEngine.refine(bestBrief, creativeBrief, { pass, scores: bestBrief.scores })
      if (!refined) break
      bestBrief = refined
      this.decisionTracker.logDecision(sessionId, `refinement_pass_${pass + 1}`, { score, improvements: critique.issues?.length })
    }

    const optimized = this.sceneOptimizer.optimize(bestBrief)
    this.decisionTracker.logDecision(sessionId, 'scene_optimization', { before: bestBrief.scenes?.length, after: optimized.scenes?.length })

    const risk = this.riskAnalyzer.analyze(optimized)
    this.decisionTracker.logDecision(sessionId, 'risk_analysis', risk)

    const previewPlan = this.previewPlanner.plan(optimized, { risk })
    this.decisionTracker.logDecision(sessionId, 'preview_planned', { estimatedDuration: previewPlan.estimatedDuration })

    const consistency = this.sequenceEngine.validate(optimized)
    this.decisionTracker.logDecision(sessionId, 'consistency_check', consistency)

    const finalPackage = this.assemblyEngine.assemble(optimized, creativeBrief, consistency.issues, params)
    this.execSupervisor.validate(finalPackage)

    this.decisionTracker.endSession(sessionId, 'completed')
    this.memory.store('session_complete', { sessionId, outcome: 'completed', score: bestBrief.scores?.cinematic, timestamp: Date.now() })

    return finalPackage
  }

  async _evaluatePlans(plans, brief, sessionId) {
    const evaluated = []
    for (const plan of plans) {
      const motionScore = this.motionEvaluator.evaluate(plan, brief)
      const critique = this.sceneCritic.analyze(plan, brief)
      const transitionScore = this.transitionAnalyzer.analyze(plan, brief)
      if (motionScore > 0.2 || critique.overall > 0.2) {
        evaluated.push({ ...plan, scores: { motion: motionScore, transitions: transitionScore, critique: critique.overall }, critique })
      }
    }
    return evaluated
  }

  _emergencyFallback(adapted, brief, sessionId) {
    this.decisionTracker.logDecision(sessionId, 'emergency_fallback', {})
    const fallback = this.fallbackMgr.generateFallback(adapted, brief)
    const package_ = this.assemblyEngine.assemble(fallback, brief, [{ type: 'emergency_fallback', severity: 'high', message: 'All plans failed evaluation' }], {})
    this.decisionTracker.endSession(sessionId, 'emergency_fallback')
    return package_
  }

  getWorkflowStatus(sessionId) {
    return this.decisionTracker.getSession(sessionId)
  }

  destroy() {}
}