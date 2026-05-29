const BaseAdapter = require('./adapters/BaseAdapter');
const ProviderAdapter = require('./adapters/ProviderAdapter');
const PinterestAdapter = require('./adapters/PinterestAdapter');
const BehanceAdapter = require('./adapters/BehanceAdapter');
const DribbbleAdapter = require('./adapters/DribbbleAdapter');
const CrawlQueueManager = require('./queue/CrawlQueueManager');
const RequestScheduler = require('./queue/RequestScheduler');
const ThrottleController = require('./queue/ThrottleController');
const UnifiedReferenceSchema = require('./reference/UnifiedReferenceSchema');
const ReferenceStorage = require('./reference/ReferenceStorage');
const DiskCache = require('./cache/DiskCache');
const CrawlJob = require('./crawler/CrawlJob');
const PaginationUtils = require('./utils/PaginationUtils');
const IncrementalCrawlerEngine = require('./crawler/IncrementalCrawlerEngine');
const CrawlSessionManager = require('./crawler/CrawlSessionManager');
const DeduplicationEngine = require('./reference/DeduplicationEngine');
const SmartReferenceFetcher = require('./crawler/SmartReferenceFetcher');
const AdaptiveRetryManager = require('./queue/AdaptiveRetryManager');
const ProviderHealthTracker = require('./adapters/ProviderHealthTracker');
const IncrementalSyncState = require('./crawler/IncrementalSyncState');
const ReferenceFingerprintSystem = require('./reference/ReferenceFingerprintSystem');
const StreamedResultWriter = require('./utils/StreamedResultWriter');
const CrawlMetricsCollector = require('./crawler/CrawlMetricsCollector');
const ReferenceParserPipeline = require('./parsing/ReferenceParserPipeline');
const MetadataExtractionEngine = require('./parsing/MetadataExtractionEngine');
const ReferenceNormalizer = require('./parsing/ReferenceNormalizer');
const MultiSourceMergeEngine = require('./reference/MultiSourceMergeEngine');
const ContentSimilarityPreprocessor = require('./reference/ContentSimilarityPreprocessor');
const VisualFeaturePreparationLayer = require('./reference/VisualFeaturePreparationLayer');
const LightweightEmbeddingPreparation = require('./reference/LightweightEmbeddingPreparation');
const ReferenceRankingEngine = require('./ranking/ReferenceRankingEngine');
const FreshnessScoringSystem = require('./ranking/FreshnessScoringSystem');
const TrendSignalCollector = require('./ranking/TrendSignalCollector');
const ReferenceSearchIndex = require('./search/ReferenceSearchIndex');
const SmartQueryPlanner = require('./search/SmartQueryPlanner');
const ImageAssetManager = require('./visual/ImageAssetManager');
const ImageDownloadPipeline = require('./visual/ImageDownloadPipeline');
const ProgressiveImageCache = require('./visual/ProgressiveImageCache');
const ThumbnailGenerationLayer = require('./visual/ThumbnailGenerationLayer');
const VisualHashEngine = require('./visual/VisualHashEngine');
const PerceptualSimilarityLayer = require('./visual/PerceptualSimilarityLayer');
const ColorPaletteExtraction = require('./visual/ColorPaletteExtraction');
const StyleSignaturePreparation = require('./visual/StyleSignaturePreparation');
const CompositionFeatureExtraction = require('./visual/CompositionFeatureExtraction');
const LightweightEmbeddingEngine = require('./visual/LightweightEmbeddingEngine');
const IncrementalVectorIndex = require('./visual/IncrementalVectorIndex');
const SimilarReferenceRetrieval = require('./visual/SimilarReferenceRetrieval');
const TrendAggregationEngine = require('./trend/TrendAggregationEngine');
const TemporalTrendTracker = require('./trend/TemporalTrendTracker');
const StyleEvolutionTracker = require('./trend/StyleEvolutionTracker');
const DesignPatternMiner = require('./trend/DesignPatternMiner');
const CreativeClusterPreparation = require('./trend/CreativeClusterPreparation');
const MoodBoardGenerator = require('./trend/MoodBoardGenerator');
const VisualRelationshipGraph = require('./trend/VisualRelationshipGraph');
const SemanticTagInference = require('./trend/SemanticTagInference');
const StyleCategoryClassifier = require('./trend/StyleCategoryClassifier');
const MotionStylePreparationLayer = require('./trend/MotionStylePreparationLayer');
const CrossProviderTrendFusion = require('./trend/CrossProviderTrendFusion');
const InspirationRecommendationEngine = require('./trend/InspirationRecommendationEngine');
const PersonalizedReferenceRanking = require('./trend/PersonalizedReferenceRanking');
const CreativeDiscoveryFeed = require('./trend/CreativeDiscoveryFeed');
const TrendVelocityScoring = require('./trend/TrendVelocityScoring');
const TrendDecayEngine = require('./trend/TrendDecayEngine');
const EmergingStyleDetector = require('./trend/EmergingStyleDetector');
const CreativeInsightGenerator = require('./trend/CreativeInsightGenerator');
const RuntimeOrchestrator = require('./runtime/RuntimeOrchestrator');
const BackgroundJobCoordinator = require('./runtime/BackgroundJobCoordinator');
const WorkspaceSessionManager = require('./runtime/WorkspaceSessionManager');
const RealtimeFeedSyncEngine = require('./runtime/RealtimeFeedSyncEngine');
const IncrementalUpdatePipeline = require('./runtime/IncrementalUpdatePipeline');
const SmartCacheInvalidation = require('./runtime/SmartCacheInvalidation');
const UserPreferenceLearning = require('./runtime/UserPreferenceLearning');
const WorkspaceMemoryLayer = require('./runtime/WorkspaceMemoryLayer');
const ReferenceCollectionManager = require('./runtime/ReferenceCollectionManager');
const SavedMoodboardEngine = require('./runtime/SavedMoodboardEngine');
const OfflineSnapshotSystem = require('./runtime/OfflineSnapshotSystem');
const LocalSearchAccelerationLayer = require('./runtime/LocalSearchAccelerationLayer');
const FastPreviewGeneration = require('./runtime/FastPreviewGeneration');
const AdaptiveResourceManager = require('./runtime/AdaptiveResourceManager');
const MemoryPressureController = require('./runtime/MemoryPressureController');
const GPUAvailabilityDetector = require('./runtime/GPUAvailabilityDetector');
const DiskCleanupScheduler = require('./runtime/DiskCleanupScheduler');
const RuntimeHealthDashboard = require('./runtime/RuntimeHealthDashboard');
const PerformanceTelemetryLayer = require('./runtime/PerformanceTelemetryLayer');
const ErrorRecoveryCoordinator = require('./runtime/ErrorRecoveryCoordinator');
const CrashSafeStatePersistence = require('./runtime/CrashSafeStatePersistence');
const SessionRestoreEngine = require('./runtime/SessionRestoreEngine');
const PluginBridgePreparation = require('./runtime/PluginBridgePreparation');
const FutureAgentHooks = require('./runtime/FutureAgentHooks');
const ExtensionAPIRegistry = require('./runtime/ExtensionAPIRegistry');

module.exports = {
  BaseAdapter, ProviderAdapter, PinterestAdapter, BehanceAdapter, DribbbleAdapter,
  CrawlQueueManager, RequestScheduler, ThrottleController,
  UnifiedReferenceSchema, ReferenceStorage, DiskCache, CrawlJob, PaginationUtils,
  IncrementalCrawlerEngine, CrawlSessionManager, DeduplicationEngine,
  SmartReferenceFetcher, AdaptiveRetryManager, ProviderHealthTracker,
  IncrementalSyncState, ReferenceFingerprintSystem, StreamedResultWriter, CrawlMetricsCollector,
  ReferenceParserPipeline, MetadataExtractionEngine, ReferenceNormalizer,
  MultiSourceMergeEngine, ContentSimilarityPreprocessor, VisualFeaturePreparationLayer,
  LightweightEmbeddingPreparation, ReferenceRankingEngine, FreshnessScoringSystem,
  TrendSignalCollector, ReferenceSearchIndex, SmartQueryPlanner,
  ImageAssetManager, ImageDownloadPipeline, ProgressiveImageCache,
  ThumbnailGenerationLayer, VisualHashEngine, PerceptualSimilarityLayer,
  ColorPaletteExtraction, StyleSignaturePreparation, CompositionFeatureExtraction,
  LightweightEmbeddingEngine, IncrementalVectorIndex, SimilarReferenceRetrieval,
  TrendAggregationEngine, TemporalTrendTracker, StyleEvolutionTracker,
  DesignPatternMiner, CreativeClusterPreparation, MoodBoardGenerator,
  VisualRelationshipGraph, SemanticTagInference, StyleCategoryClassifier,
  MotionStylePreparationLayer, CrossProviderTrendFusion,
  InspirationRecommendationEngine, PersonalizedReferenceRanking, CreativeDiscoveryFeed,
  TrendVelocityScoring, TrendDecayEngine, EmergingStyleDetector, CreativeInsightGenerator,
  RuntimeOrchestrator, BackgroundJobCoordinator, WorkspaceSessionManager,
  RealtimeFeedSyncEngine, IncrementalUpdatePipeline, SmartCacheInvalidation,
  UserPreferenceLearning, WorkspaceMemoryLayer, ReferenceCollectionManager,
  SavedMoodboardEngine, OfflineSnapshotSystem, LocalSearchAccelerationLayer,
  FastPreviewGeneration, AdaptiveResourceManager, MemoryPressureController,
  GPUAvailabilityDetector, DiskCleanupScheduler, RuntimeHealthDashboard,
  PerformanceTelemetryLayer, ErrorRecoveryCoordinator, CrashSafeStatePersistence,
  SessionRestoreEngine, PluginBridgePreparation, FutureAgentHooks, ExtensionAPIRegistry
};
