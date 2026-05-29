const SYSTEM_CLASSIFICATIONS = {
  AI_PROVIDER: 'AI_PROVIDER',
  HEURISTIC: 'HEURISTIC',
  HYBRID: 'HYBRID',
  TEMPLATE: 'TEMPLATE',
  EXPERIMENTAL: 'EXPERIMENTAL',
  DEAD: 'DEAD',
  UTILITY: 'UTILITY',
  RUNTIME: 'RUNTIME'
}

const SYSTEM_TAXONOMY = {
  AdvancedMotionUnderstandingEngine: { type: SYSTEM_CLASSIFICATIONS.AI_PROVIDER, domain: 'ai', description: 'Advanced motion analysis using LLM' },
  AEGenerationPreparationLayer: { type: SYSTEM_CLASSIFICATIONS.AI_PROVIDER, domain: 'ai', description: 'AE generation prep using LLM' },
  AIConversationMemory: { type: SYSTEM_CLASSIFICATIONS.UTILITY, domain: 'ai', description: 'Conversation state management' },
  AICreativeOrchestrator: { type: SYSTEM_CLASSIFICATIONS.RUNTIME, domain: 'ai', description: 'Orchestrator for AI creative pipeline' },
  AIProviderRouter: { type: SYSTEM_CLASSIFICATIONS.AI_PROVIDER, domain: 'ai', description: 'Routes requests to AI providers' },
  AnimationPatternInference: { type: SYSTEM_CLASSIFICATIONS.HEURISTIC, domain: 'ai', description: 'Static animation pattern map — NOT AI' },
  CinematicKnowledgeGraph: { type: SYSTEM_CLASSIFICATIONS.HEURISTIC, domain: 'ai', description: 'Hardcoded graph traversal — NOT AI' },
  CinematicReferenceAnalyzer: { type: SYSTEM_CLASSIFICATIONS.AI_PROVIDER, domain: 'ai', description: 'Cinematic reference analysis using LLM' },
  CinematicTrendAnalyzer: { type: SYSTEM_CLASSIFICATIONS.HEURISTIC, domain: 'ai', description: 'Static trend dataset — NOT AI' },
  CinematicUnderstandingEngine: { type: SYSTEM_CLASSIFICATIONS.HEURISTIC, domain: 'ai', description: 'Rule-based cinematic analysis — NOT AI' },
  ContextCompressionEngine: { type: SYSTEM_CLASSIFICATIONS.UTILITY, domain: 'ai', description: 'Context compression utility' },
  ContextPrioritySystem: { type: SYSTEM_CLASSIFICATIONS.UTILITY, domain: 'ai', description: 'Context priority management' },
  CreativeBriefGenerator: { type: SYSTEM_CLASSIFICATIONS.AI_PROVIDER, domain: 'ai', description: 'Brief generation using LLM' },
  CreativeCollaboratorService: { type: SYSTEM_CLASSIFICATIONS.HEURISTIC, domain: 'ai', description: 'Rule-based suggestions — NOT AI (providerManager unused)' },
  CreativeDirectionGenerator: { type: SYSTEM_CLASSIFICATIONS.AI_PROVIDER, domain: 'ai', description: 'Direction generation using LLM' },
  CreativeDirectorService: { type: SYSTEM_CLASSIFICATIONS.HEURISTIC, domain: 'ai', description: 'Hardcoded direction archetypes — NOT AI (providerManager unused)' },
  CreativeReasoningEngine: { type: SYSTEM_CLASSIFICATIONS.AI_PROVIDER, domain: 'ai', description: 'Reasoning using LLM' },
  CreativeSelfRefinementSystem: { type: SYSTEM_CLASSIFICATIONS.AI_PROVIDER, domain: 'ai', description: 'Self-refinement using LLM' },
  DynamicModelSelector: { type: SYSTEM_CLASSIFICATIONS.AI_PROVIDER, domain: 'ai', description: 'Dynamic model selection using provider data' },
  EnhancedPreviewAnalysisEngine: { type: SYSTEM_CLASSIFICATIONS.HYBRID, domain: 'ai', description: 'AI preview analysis with heuristic fallback' },
  IncrementalReasoningPipeline: { type: SYSTEM_CLASSIFICATIONS.UTILITY, domain: 'ai', description: 'Step sequencer utility' },
  ModelCapabilityRegistry: { type: SYSTEM_CLASSIFICATIONS.UTILITY, domain: 'ai', description: 'Static model capability data' },
  MoodToStyleTranslator: { type: SYSTEM_CLASSIFICATIONS.HEURISTIC, domain: 'ai', description: 'Keyword-based mood map — NOT AI' },
  MotionLanguagePreparation: { type: SYSTEM_CLASSIFICATIONS.UTILITY, domain: 'ai', description: 'Motion language vocabulary utility' },
  MultiReferenceFusionEngine: { type: SYSTEM_CLASSIFICATIONS.HEURISTIC, domain: 'ai', description: 'Term-frequency fusion — NOT AI' },
  PreviewAnalysisEngine: { type: SYSTEM_CLASSIFICATIONS.HYBRID, domain: 'ai', description: 'AI preview analysis with heuristic fallback' },
  PreviewSequenceService: { type: SYSTEM_CLASSIFICATIONS.AI_PROVIDER, domain: 'ai', description: 'Preview sequence using LLM' },
  ProceduralMotionPreparation: { type: SYSTEM_CLASSIFICATIONS.HEURISTIC, domain: 'ai', description: 'Static motion blocks — NOT AI' },
  PromptContextAssembler: { type: SYSTEM_CLASSIFICATIONS.UTILITY, domain: 'ai', description: 'Prompt assembly utility' },
  PromptGenerationEngine: { type: SYSTEM_CLASSIFICATIONS.AI_PROVIDER, domain: 'ai', description: 'Prompt generation using LLM' },
  RealCinematicChatService: { type: SYSTEM_CLASSIFICATIONS.AI_PROVIDER, domain: 'ai', description: 'Chat service using LLM' },
  ReferenceExplanationEngine: { type: SYSTEM_CLASSIFICATIONS.HEURISTIC, domain: 'ai', description: 'Keyword overlap matching — NOT AI' },
  ReferenceUnderstandingPipeline: { type: SYSTEM_CLASSIFICATIONS.UTILITY, domain: 'ai', description: 'Reference pipeline utility' },
  StreamingResponseCoordinator: { type: SYSTEM_CLASSIFICATIONS.AI_PROVIDER, domain: 'ai', description: 'Streaming response coordinator' },
  StreamMetricsTracker: { type: SYSTEM_CLASSIFICATIONS.UTILITY, domain: 'ai', description: 'Stream metrics tracking' },
  StreamValidator: { type: SYSTEM_CLASSIFICATIONS.UTILITY, domain: 'ai', description: 'Stream validation utility' },
  StyleAnalysisEngine: { type: SYSTEM_CLASSIFICATIONS.HEURISTIC, domain: 'ai', description: 'Regex/keyword style analysis — NOT AI' },
  StyleEvolutionEngine: { type: SYSTEM_CLASSIFICATIONS.HEURISTIC, domain: 'ai', description: 'Heuristic style evolution — NOT AI' },
  StyleToMotionMapper: { type: SYSTEM_CLASSIFICATIONS.HEURISTIC, domain: 'ai', description: 'Static style-motion map — NOT AI' },
  TaskAwareRouter: { type: SYSTEM_CLASSIFICATIONS.AI_PROVIDER, domain: 'ai', description: 'AI task routing gateway' },
  TokenBudgetManager: { type: SYSTEM_CLASSIFICATIONS.UTILITY, domain: 'ai', description: 'Token budget tracking' },
  VisualConceptExpansion: { type: SYSTEM_CLASSIFICATIONS.AI_PROVIDER, domain: 'ai', description: 'Concept expansion using LLM' },
  VisualReferenceAnalysisEngine: { type: SYSTEM_CLASSIFICATIONS.AI_PROVIDER, domain: 'ai', description: 'Visual reference analysis using LLM' },
  GeminiCliBridge: { type: SYSTEM_CLASSIFICATIONS.RUNTIME, domain: 'runtime', description: 'Gemini CLI child process bridge for inference' },
  GeminiSessionManager: { type: SYSTEM_CLASSIFICATIONS.RUNTIME, domain: 'runtime', description: 'Gemini CLI session detection and lifecycle' },
  ToolRouter: { type: SYSTEM_CLASSIFICATIONS.RUNTIME, domain: 'runtime', description: 'Tool execution router for structured output' }
}

const HEURISTIC_SYSTEMS = Object.entries(SYSTEM_TAXONOMY)
  .filter(([, v]) => v.type === SYSTEM_CLASSIFICATIONS.HEURISTIC)
  .map(([k]) => k)

const DEAD_SYSTEMS = Object.entries(SYSTEM_TAXONOMY)
  .filter(([, v]) => v.type === SYSTEM_CLASSIFICATIONS.DEAD)
  .map(([k]) => k)

const AI_SYSTEMS = Object.entries(SYSTEM_TAXONOMY)
  .filter(([, v]) => v.type === SYSTEM_CLASSIFICATIONS.AI_PROVIDER)
  .map(([k]) => k)

const HYBRID_SYSTEMS = Object.entries(SYSTEM_TAXONOMY)
  .filter(([, v]) => v.type === SYSTEM_CLASSIFICATIONS.HYBRID)
  .map(([k]) => k)

module.exports = {
  SYSTEM_CLASSIFICATIONS,
  SYSTEM_TAXONOMY,
  HEURISTIC_SYSTEMS,
  DEAD_SYSTEMS,
  AI_SYSTEMS,
  HYBRID_SYSTEMS
}
