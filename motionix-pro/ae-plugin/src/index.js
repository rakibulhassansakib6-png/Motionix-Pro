import { PluginHost } from './PluginHost'
import { AEBridge } from '../scripts/ExtendScriptBridge'

// Phase 1-6: Core systems
import { BackendBridge } from './systems/BackendBridge'
import { InputCollector } from './systems/InputCollector'
import { DesignEngine } from './systems/DesignEngine'
import { MotionEngine } from './systems/MotionEngine'
import { PreviewPipeline } from './systems/PreviewPipeline'
import { TimelineGenerator } from './systems/TimelineGenerator'
import { EffectManager } from './systems/EffectManager'
import { PerformanceEngine } from './systems/PerformanceEngine'
import { SafetyValidator } from './systems/SafetyValidator'
import { EffectLockEngine } from './systems/EffectLockEngine'
import { SnapshotRecovery } from './systems/SnapshotRecovery'

// Phase 7 Core: AE execution layer
import { AEConnectionManager } from './systems/AEConnectionManager'
import { AERuntimeSession } from './systems/AERuntimeSession'
import { CompositionController } from './systems/CompositionController'
import { JSXExecutionBridge } from './systems/JSXExecutionBridge'
import { LayerOperationEngine } from './systems/LayerOperationEngine'
import { PropertyMappingSystem } from './systems/PropertyMappingSystem'
import { EffectApplicationEngine } from './systems/EffectApplicationEngine'
import { KeyframeGenerationEngine } from './systems/KeyframeGenerationEngine'

// Phase 7 Continuation: AE analysis & safety
import { TimelineAnalysisEngine } from './systems/TimelineAnalysisEngine'
import { LayerGraphExtractor } from './systems/LayerGraphExtractor'
import { MotionDataExtractionEngine } from './systems/MotionDataExtractionEngine'
import { PropertyTraversalSystem } from './systems/PropertyTraversalSystem'
import { ExpressionExecutionHelper } from './systems/ExpressionExecutionHelper'
import { KeyframeInterpolationHelper } from './systems/KeyframeInterpolationHelper'
import { CompositionExportParser } from './systems/CompositionExportParser'
import { AEStateSynchronization } from './systems/AEStateSynchronization'
import { UndoRedoBatchSystem } from './systems/UndoRedoBatchSystem'
import { RenderQueueInteractionLayer } from './systems/RenderQueueInteractionLayer'
import { ExecutionRollbackManager } from './systems/ExecutionRollbackManager'
import { ExecutionValidationLayer } from './systems/ExecutionValidationLayer'
import { ExecutionDiagnosticsSystem } from './systems/ExecutionDiagnosticsSystem'
import { CrashSafeAERecovery } from './systems/CrashSafeAERecovery'

// Phase 8: AI Motion Generation Pipeline
import { MotionReasoningEngine } from './systems/MotionReasoningEngine'
import { AnimationBehaviorSynthesizer } from './systems/AnimationBehaviorSynthesizer'
import { ProceduralMotionComposer } from './systems/ProceduralMotionComposer'
import { TimingIntelligenceEngine } from './systems/TimingIntelligenceEngine'
import { EasingProfileGenerator } from './systems/EasingProfileGenerator'
import { KeyframeStructureBuilder } from './systems/KeyframeStructureBuilder'
import { MotionPatternLibrary } from './systems/MotionPatternLibrary'
import { CinematicMotionEngine } from './systems/CinematicMotionEngine'
import { MotionPresetGenerator } from './systems/MotionPresetGenerator'
import { PromptToMotionTranslator } from './systems/PromptToMotionTranslator'
import { MotionVariationGenerator } from './systems/MotionVariationGenerator'
import { MotionConstraintSystem } from './systems/MotionConstraintSystem'
import { AdaptiveAnimationPlanner } from './systems/AdaptiveAnimationPlanner'
import { MotionHierarchyBuilder } from './systems/MotionHierarchyBuilder'
import { TransitionLogicEngine } from './systems/TransitionLogicEngine'
import { MotionLoopGenerator } from './systems/MotionLoopGenerator'
import { DynamicSpeedController } from './systems/DynamicSpeedController'
import { SmartInterpolationEngine } from './systems/SmartInterpolationEngine'
import { AnimationComplexityBalancer } from './systems/AnimationComplexityBalancer'
import { MotionExecutionPlanBuilder } from './systems/MotionExecutionPlanBuilder'

// Phase 9: Creative Director AI Layer
import { CreativeIntentAnalyzer } from './systems/CreativeIntentAnalyzer'
import { CinematicDirectionEngine } from './systems/CinematicDirectionEngine'
import { MotionStoryPlanner } from './systems/MotionStoryPlanner'
import { SceneStructureGenerator } from './systems/SceneStructureGenerator'
import { EmotionalPacingEngine } from './systems/EmotionalPacingEngine'
import { VisualHierarchyPlanner } from './systems/VisualHierarchyPlanner'
import { StyleLanguageEngine } from './systems/StyleLanguageEngine'
import { TransitionChoreographer } from './systems/TransitionChoreographer'
import { AestheticConsistencyValidator } from './systems/AestheticConsistencyValidator'
import { CreativeDirectorOrchestrator } from './systems/CreativeDirectorOrchestrator'

// Phase 10: Autonomous Creative Workflow Engine
import { CreativeWorkflowOrchestrator } from './systems/CreativeWorkflowOrchestrator'
import { MotionQualityEvaluator } from './systems/MotionQualityEvaluator'
import { SceneCritiqueEngine } from './systems/SceneCritiqueEngine'
import { TransitionQualityAnalyzer } from './systems/TransitionQualityAnalyzer'
import { IterativeRefinementEngine } from './systems/IterativeRefinementEngine'
import { CreativeComparisonEngine } from './systems/CreativeComparisonEngine'
import { AutonomousRepairSystem } from './systems/AutonomousRepairSystem'
import { WorkflowMemoryEngine } from './systems/WorkflowMemoryEngine'
import { CreativeDecisionTracker } from './systems/CreativeDecisionTracker'
import { MultiPassGenerationCoordinator } from './systems/MultiPassGenerationCoordinator'
import { SceneOptimizationEngine } from './systems/SceneOptimizationEngine'
import { CinematicScoringEngine } from './systems/CinematicScoringEngine'
import { CreativeFallbackManager } from './systems/CreativeFallbackManager'
import { AdaptiveComplexityRegulator } from './systems/AdaptiveComplexityRegulator'
import { AutonomousPreviewPlanner } from './systems/AutonomousPreviewPlanner'
import { SequenceConsistencyEngine } from './systems/SequenceConsistencyEngine'
import { SmartRetryCoordinator } from './systems/SmartRetryCoordinator'
import { CreativeRiskAnalyzer } from './systems/CreativeRiskAnalyzer'
import { AutonomousExecutionSupervisor } from './systems/AutonomousExecutionSupervisor'
import { FinalCreativeAssemblyEngine } from './systems/FinalCreativeAssemblyEngine'

const LOG_PREFIX = '[MotionixPro]'

class MotionixPro {
  constructor() {
    this.host = new PluginHost()
    this.ae = new AEBridge()
    this.systems = {}
    this.initialized = false
    this.startupLog = []
    this.errors = []
    this.warnings = []
  }

  async initialize() {
    if (this.initialized) return
    await this._log('startup', 'Connecting to AE...')
    await this.host.connect()
    await this.ae.initialize()
    await this._initSystems()
    this.initialized = true
    this._log('startup', `All ${this.systemCount} systems initialized`)
    const health = this._validateIntegrity()
    if (health.warnings.length > 0) {
      health.warnings.forEach(w => this._log('warn', w))
    }
    this._log('startup', 'Motionix Pro ready')
  }

  get systemCount() {
    return Object.keys(this.systems).length
  }

  async _initSystems() {
    const bootOrder = [
      // Layer 0: No dependencies
      BackendBridge, InputCollector, DesignEngine, MotionEngine,
      PreviewPipeline, TimelineGenerator, EffectManager,
      PerformanceEngine, SafetyValidator, EffectLockEngine, SnapshotRecovery,

      // Layer 1: AE infrastructure (self-contained)
      AEConnectionManager, AERuntimeSession, CompositionController,
      JSXExecutionBridge, LayerOperationEngine, PropertyMappingSystem,
      EffectApplicationEngine, KeyframeGenerationEngine, ExecutionDiagnosticsSystem,

      // Layer 2: AE analysis (comp access, no cross-deps)
      TimelineAnalysisEngine, LayerGraphExtractor, MotionDataExtractionEngine,
      PropertyTraversalSystem, ExpressionExecutionHelper, KeyframeInterpolationHelper,
      CompositionExportParser, AEStateSynchronization, UndoRedoBatchSystem,
      RenderQueueInteractionLayer, ExecutionValidationLayer,

      // Layer 3: Motion intelligence (self-contained)
      MotionReasoningEngine, AnimationBehaviorSynthesizer,
      EasingProfileGenerator, MotionPatternLibrary, CinematicMotionEngine,
      MotionPresetGenerator, MotionVariationGenerator, MotionConstraintSystem,
      AdaptiveAnimationPlanner, MotionHierarchyBuilder, TransitionLogicEngine,
      MotionLoopGenerator, DynamicSpeedController, SmartInterpolationEngine,
      AnimationComplexityBalancer,

      // Layer 4: Composition/Synthesis (depends on layer 2-3)
      ProceduralMotionComposer, TimingIntelligenceEngine, KeyframeStructureBuilder,

      // Layer 5: Orchestration (depends on all above)
      PromptToMotionTranslator, MotionExecutionPlanBuilder,

      // Layer 6: Recovery (depends on AE systems)
      ExecutionRollbackManager, CrashSafeAERecovery,

      // Phase 9: Creative Director AI Layer (self-contained, conceptual top)
      CreativeIntentAnalyzer, CinematicDirectionEngine,
      MotionStoryPlanner, SceneStructureGenerator,
      EmotionalPacingEngine, VisualHierarchyPlanner,
      StyleLanguageEngine, TransitionChoreographer,
      AestheticConsistencyValidator, CreativeDirectorOrchestrator,

      // Phase 10: Autonomous Creative Workflow Engine (highest layer)
      MotionQualityEvaluator, SceneCritiqueEngine,
      TransitionQualityAnalyzer, CreativeComparisonEngine,
      AutonomousRepairSystem, WorkflowMemoryEngine,
      CreativeDecisionTracker, MultiPassGenerationCoordinator,
      SceneOptimizationEngine, CinematicScoringEngine,
      CreativeFallbackManager, AdaptiveComplexityRegulator,
      AutonomousPreviewPlanner, SequenceConsistencyEngine,
      SmartRetryCoordinator, CreativeRiskAnalyzer,
      AutonomousExecutionSupervisor, FinalCreativeAssemblyEngine,
      IterativeRefinementEngine, CreativeWorkflowOrchestrator
    ]

    for (const Cls of bootOrder) {
      const key = Cls.name
      try {
        const instance = new Cls(this)
        await instance.initialize()
        this.systems[key] = instance
        this._log('init', `${key} registered`)
      } catch (error) {
        this.errors.push({ system: key, error: error.message })
        this._log('error', `${key} failed: ${error.message}`)
      }
    }
  }

  _validateIntegrity() {
    const result = { registered: this.systemCount, missing: [], warnings: [], duplicated: [] }
    const dependencyMap = {
      ExecutionRollbackManager: ['AEStateSynchronization'],
      CrashSafeAERecovery: ['AEConnectionManager', 'AEStateSynchronization'],
      PromptToMotionTranslator: ['MotionReasoningEngine', 'AnimationBehaviorSynthesizer', 'ProceduralMotionComposer', 'TimingIntelligenceEngine', 'EasingProfileGenerator', 'KeyframeStructureBuilder', 'MotionPatternLibrary', 'MotionPresetGenerator', 'CinematicMotionEngine'],
      MotionExecutionPlanBuilder: ['MotionReasoningEngine', 'AnimationBehaviorSynthesizer', 'ProceduralMotionComposer', 'TimingIntelligenceEngine', 'EasingProfileGenerator', 'KeyframeStructureBuilder', 'MotionPatternLibrary', 'MotionPresetGenerator', 'CinematicMotionEngine', 'PromptToMotionTranslator', 'MotionVariationGenerator', 'MotionConstraintSystem', 'MotionHierarchyBuilder', 'TransitionLogicEngine', 'MotionLoopGenerator', 'DynamicSpeedController', 'SmartInterpolationEngine', 'AnimationComplexityBalancer'],
      SnapshotRecovery: ['PerformanceEngine'],
      PreviewPipeline: ['SafetyValidator'],
      CreativeDirectorOrchestrator: [
        'CreativeIntentAnalyzer', 'CinematicDirectionEngine',
        'MotionStoryPlanner', 'SceneStructureGenerator',
        'EmotionalPacingEngine', 'VisualHierarchyPlanner',
        'StyleLanguageEngine', 'TransitionChoreographer',
        'AestheticConsistencyValidator'
      ],
      CreativeWorkflowOrchestrator: [
        'MotionQualityEvaluator', 'SceneCritiqueEngine',
        'TransitionQualityAnalyzer', 'IterativeRefinementEngine',
        'CreativeComparisonEngine', 'AutonomousRepairSystem',
        'WorkflowMemoryEngine', 'CreativeDecisionTracker',
        'MultiPassGenerationCoordinator', 'SceneOptimizationEngine',
        'CinematicScoringEngine', 'CreativeFallbackManager',
        'AdaptiveComplexityRegulator', 'AutonomousPreviewPlanner',
        'SequenceConsistencyEngine', 'SmartRetryCoordinator',
        'CreativeRiskAnalyzer', 'AutonomousExecutionSupervisor',
        'FinalCreativeAssemblyEngine', 'CreativeDirectorOrchestrator'
      ]
    }
    for (const [sysName, deps] of Object.entries(dependencyMap)) {
      if (!this.systems[sysName]) continue
      for (const dep of deps) {
        if (!this.systems[dep]) {
          result.missing.push(`${sysName} -> ${dep}`)
        }
      }
    }
    if (result.missing.length > 0) {
      result.warnings.push(`Missing dependencies: ${result.missing.join(', ')}`)
    }
    if (this.errors.length > 0) {
      result.warnings.push(`Startup errors: ${this.errors.map(e => e.system).join(', ')}`)
    }
    return result
  }

  getSystem(key) {
    return this.systems[key] || this.systems[this._resolveAlias(key)]
  }

  _resolveAlias(alias) {
    const aliasMap = {
      input: 'InputCollector', design: 'DesignEngine', motion: 'MotionEngine',
      preview: 'PreviewPipeline', timeline: 'TimelineGenerator',
      effects: 'EffectManager', performance: 'PerformanceEngine',
      safety: 'SafetyValidator', effectsLock: 'EffectLockEngine',
      snapshot: 'SnapshotRecovery', aeConnection: 'AEConnectionManager',
      aeSession: 'AERuntimeSession', composition: 'CompositionController',
      jsxBridge: 'JSXExecutionBridge', layerOps: 'LayerOperationEngine',
      propertyMapping: 'PropertyMappingSystem', effectApp: 'EffectApplicationEngine',
      keyframeGen: 'KeyframeGenerationEngine', diagnostics: 'ExecutionDiagnosticsSystem',
      timelineAnalysis: 'TimelineAnalysisEngine', layerGraph: 'LayerGraphExtractor',
      motionData: 'MotionDataExtractionEngine', propertyTraversal: 'PropertyTraversalSystem',
      expressionHelper: 'ExpressionExecutionHelper', keyframeInterp: 'KeyframeInterpolationHelper',
      exportParser: 'CompositionExportParser', aeStateSync: 'AEStateSynchronization',
      undoRedo: 'UndoRedoBatchSystem', renderQueue: 'RenderQueueInteractionLayer',
      execValidation: 'ExecutionValidationLayer', motionReasoning: 'MotionReasoningEngine',
      behaviorSynth: 'AnimationBehaviorSynthesizer', easingGen: 'EasingProfileGenerator',
      patternLib: 'MotionPatternLibrary', cinematicEngine: 'CinematicMotionEngine',
      presetGen: 'MotionPresetGenerator', variationGen: 'MotionVariationGenerator',
      constraintSys: 'MotionConstraintSystem', adaptivePlanner: 'AdaptiveAnimationPlanner',
      hierarchyBuilder: 'MotionHierarchyBuilder', transitionEngine: 'TransitionLogicEngine',
      loopGen: 'MotionLoopGenerator', speedCtrl: 'DynamicSpeedController',
      interpEngine: 'SmartInterpolationEngine', complexityBalancer: 'AnimationComplexityBalancer',
      motionComposer: 'ProceduralMotionComposer', timingEngine: 'TimingIntelligenceEngine',
      keyframeBuilder: 'KeyframeStructureBuilder', promptTranslator: 'PromptToMotionTranslator',
      execPlanBuilder: 'MotionExecutionPlanBuilder', rollbackMgr: 'ExecutionRollbackManager',
      crashRecovery: 'CrashSafeAERecovery',

      // Phase 9 aliases
      intentAnalyzer: 'CreativeIntentAnalyzer',
      cinematicDir: 'CinematicDirectionEngine',
      storyPlanner: 'MotionStoryPlanner',
      sceneGen: 'SceneStructureGenerator',
      emotionalPace: 'EmotionalPacingEngine',
      visualHierarchy: 'VisualHierarchyPlanner',
      styleLang: 'StyleLanguageEngine',
      transitionChoreo: 'TransitionChoreographer',
      aestheticValidator: 'AestheticConsistencyValidator',
      creativeDirector: 'CreativeDirectorOrchestrator',

      // Phase 10 aliases
      workflowOrch: 'CreativeWorkflowOrchestrator',
      qualityEval: 'MotionQualityEvaluator',
      sceneCritic: 'SceneCritiqueEngine',
      transitionQA: 'TransitionQualityAnalyzer',
      refinementEngine: 'IterativeRefinementEngine',
      comparisonEngine: 'CreativeComparisonEngine',
      repairSystem: 'AutonomousRepairSystem',
      workflowMem: 'WorkflowMemoryEngine',
      decisionTracker: 'CreativeDecisionTracker',
      multipassCoord: 'MultiPassGenerationCoordinator',
      sceneOptimizer: 'SceneOptimizationEngine',
      scoringEngine: 'CinematicScoringEngine',
      fallbackMgr: 'CreativeFallbackManager',
      complexityReg: 'AdaptiveComplexityRegulator',
      previewPlanner: 'AutonomousPreviewPlanner',
      sequenceEngine: 'SequenceConsistencyEngine',
      retryCoord: 'SmartRetryCoordinator',
      riskAnalyzer: 'CreativeRiskAnalyzer',
      execSupervisor: 'AutonomousExecutionSupervisor',
      assemblyEngine: 'FinalCreativeAssemblyEngine'
    }
    return aliasMap[alias]
  }

  async handleMessage(type, payload) {
    switch (type) {
      case 'GENERATE':
        return await this._runPipeline(payload)
      case 'PREVIEW':
        return await this.getSystem('preview').generate(payload)
      case 'APPROVE':
        return await this.getSystem('timeline').build(payload)
      case 'REGENERATE':
        return await this._runPipeline({ ...payload, regenerate: true })
      case 'CREATIVE_DIRECT':
        return await this._runCreativeDirection(payload)
      case 'AUTONOMOUS_WORKFLOW':
        return await this._runAutonomousWorkflow(payload)
      case 'WORKFLOW_STATUS':
        return this._getWorkflowStatus(payload)
      case 'MOTION_PLAN':
        return await this._runMotionPipeline(payload)
      case 'MOTION_EXECUTE':
        return await this._runMotionExecution(payload)
      case 'SYSTEM_STATUS':
        return this._getStatus()
      default:
        throw new Error(`Unknown message type: ${type}`)
    }
  }

  async _runAutonomousWorkflow(params) {
    const orchestrator = this.getSystem('CreativeWorkflowOrchestrator')
    if (!orchestrator) throw new Error('CreativeWorkflowOrchestrator not registered')
    this._log('workflow', 'Starting autonomous creative workflow')
    const result = await orchestrator.runWorkflow(params)
    this._log('workflow', `Workflow complete: ${result.type}, ${result.scenes?.length || 0} scenes`)
    return result
  }

  _getWorkflowStatus(payload) {
    const orchestrator = this.getSystem('CreativeWorkflowOrchestrator')
    if (!orchestrator) return { error: 'CreativeWorkflowOrchestrator not registered' }
    return orchestrator.getWorkflowStatus(payload.sessionId)
  }

  async _runCreativeDirection(params) {
    const orchestrator = this.getSystem('CreativeDirectorOrchestrator')
    if (!orchestrator) throw new Error('CreativeDirectorOrchestrator not registered')
    const brief = orchestrator.direct(params.prompt || params, params.context || {})
    this._log('direct', `Creative direction generated: ${brief.summary.genre}, ${brief.summary.sceneCount} scenes, ${brief.summary.totalDuration}s`)
    return brief
  }

  async _runPipeline(params) {
    const perf = this.getSystem('performance')
    try {
      return await perf.runStaged('pipeline', async () => {
        const design = await this.getSystem('design').analyze(params)
        await this.getSystem('input').validate(design)
        const motion = await this.getSystem('motion').plan(design)
        const preview = await this.getSystem('preview').render({ design, motion })
        if (preview.approved) {
          return await this.getSystem('timeline').build({ design, motion, preview })
        }
        return preview
      })
    } catch (error) {
      await this.getSystem('snapshot').captureOnError(error)
      throw error
    }
  }

  async _runMotionPipeline(params) {
    const builder = this.getSystem('MotionExecutionPlanBuilder')
    if (!builder) throw new Error('MotionExecutionPlanBuilder not registered')
    this._log('exec', 'Building motion execution plan')
    const plan = builder.build(params.prompt || params, {
      compId: params.compId,
      layerCount: params.layerCount || 1,
      layerGraph: params.layerGraph,
      constraints: params.constraints,
      speedCurve: params.speedCurve,
      maxComplexity: params.maxComplexity
    })
    this._log('exec', `Plan generated: ${plan.metadata.type}, ${plan.metadata.keyframeCount} keyframes`)
    return plan
  }

  async _runMotionExecution(params) {
    const plan = await this._runMotionPipeline(params)
    const diag = this.getSystem('ExecutionDiagnosticsSystem')
    if (diag) {
      return await diag.timeOperation('motion_execution', async () => {
        if (plan.jsxScript) {
          const result = await this.ae.executeScript(plan.jsxScript)
          this._log('exec', 'Motion script executed in AE')
          return { success: true, result, plan }
        }
        return { success: false, reason: 'No JSX script generated', plan }
      })
    }
    if (plan.jsxScript) {
      const result = await this.ae.executeScript(plan.jsxScript)
      return { success: true, result, plan }
    }
    return { success: false, reason: 'No JSX script generated', plan }
  }

  _getStatus() {
    const health = this._validateIntegrity()
    return {
      initialized: this.initialized,
      systems: this.systemCount,
      healthy: health.missing.length === 0 && this.errors.length === 0,
      errors: this.errors.length,
      warnings: health.warnings.length,
      details: health
    }
  }

  _log(type, message) {
    const entry = `[${type.toUpperCase()}] ${message}`
    this.startupLog.push({ type, message, time: Date.now() })
    if (typeof console !== 'undefined') {
      const fn = type === 'error' ? 'error' : type === 'warn' ? 'warn' : 'log'
      console[fn](`${LOG_PREFIX} ${entry}`)
    }
  }

  getStartupLog() {
    return this.startupLog
  }

  destroy() {
    const destroyOrder = [
      // Phase 10: Autonomous Creative Workflow Engine (highest, destroy first)
      'CreativeWorkflowOrchestrator', 'IterativeRefinementEngine',
      'FinalCreativeAssemblyEngine', 'AutonomousExecutionSupervisor',
      'CreativeRiskAnalyzer', 'SmartRetryCoordinator',
      'SequenceConsistencyEngine', 'AutonomousPreviewPlanner',
      'AdaptiveComplexityRegulator', 'CreativeFallbackManager',
      'CinematicScoringEngine', 'SceneOptimizationEngine',
      'MultiPassGenerationCoordinator', 'CreativeDecisionTracker',
      'WorkflowMemoryEngine', 'AutonomousRepairSystem',
      'CreativeComparisonEngine', 'TransitionQualityAnalyzer',
      'SceneCritiqueEngine', 'MotionQualityEvaluator',

      // Phase 9: Creative Director AI Layer
      'CreativeDirectorOrchestrator', 'AestheticConsistencyValidator',
      'TransitionChoreographer', 'StyleLanguageEngine',
      'VisualHierarchyPlanner', 'EmotionalPacingEngine',
      'SceneStructureGenerator', 'MotionStoryPlanner',
      'CinematicDirectionEngine', 'CreativeIntentAnalyzer',

      'MotionExecutionPlanBuilder', 'PromptToMotionTranslator',
      'KeyframeStructureBuilder', 'TimingIntelligenceEngine', 'ProceduralMotionComposer',
      'AnimationComplexityBalancer', 'SmartInterpolationEngine', 'DynamicSpeedController',
      'MotionLoopGenerator', 'TransitionLogicEngine', 'MotionHierarchyBuilder',
      'AdaptiveAnimationPlanner', 'MotionConstraintSystem', 'MotionVariationGenerator',
      'MotionPresetGenerator', 'CinematicMotionEngine', 'MotionPatternLibrary',
      'EasingProfileGenerator', 'AnimationBehaviorSynthesizer', 'MotionReasoningEngine',
      'CrashSafeAERecovery', 'ExecutionRollbackManager',
      'ExecutionValidationLayer', 'RenderQueueInteractionLayer', 'UndoRedoBatchSystem',
      'AEStateSynchronization', 'CompositionExportParser', 'KeyframeInterpolationHelper',
      'ExpressionExecutionHelper', 'PropertyTraversalSystem', 'MotionDataExtractionEngine',
      'LayerGraphExtractor', 'TimelineAnalysisEngine',
      'ExecutionDiagnosticsSystem', 'KeyframeGenerationEngine', 'EffectApplicationEngine',
      'PropertyMappingSystem', 'LayerOperationEngine', 'JSXExecutionBridge',
      'CompositionController', 'AERuntimeSession', 'AEConnectionManager',
      'SnapshotRecovery', 'EffectLockEngine', 'SafetyValidator', 'PerformanceEngine',
      'EffectManager', 'TimelineGenerator', 'PreviewPipeline', 'MotionEngine',
      'DesignEngine', 'InputCollector', 'BackendBridge'
    ]
    for (const key of destroyOrder) {
      const system = this.systems[key]
      if (system && typeof system.destroy === 'function') {
        try {
          system.destroy()
        } catch (e) {
          this._log('warn', `Destroy error for ${key}: ${e.message}`)
        }
      }
    }
    this.systems = {}
    this.ae.destroy()
    this.host.disconnect()
    this.initialized = false
    this._log('shutdown', 'Motionix Pro shutdown complete')
  }
}

const instance = new MotionixPro()
export default instance
export { MotionixPro }
