const express = require('express')

module.exports = (aiCreativeOrchestrator, creativeMemorySystem, storyboardService) => {
  const router = express.Router()

  router.post('/references/analyze', async (req, res) => {
    try {
      const { references } = req.body
      if (!references || references.length === 0) {
        return res.status(400).json({ success: false, error: 'References required' })
      }
      const analyzer = aiCreativeOrchestrator.getComponent('cinematicReferenceAnalyzer')
      if (!analyzer) return res.status(500).json({ success: false, error: 'Reference analyzer not initialized' })
      const result = await analyzer.analyzeBatch(references)
      res.json({ success: true, ...result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/preview/analyze', async (req, res) => {
    try {
      const { previewData, context } = req.body
      if (!previewData) return res.status(400).json({ success: false, error: 'Preview data required' })
      const analyzer = aiCreativeOrchestrator.getComponent('previewAnalysisEngine')
      if (!analyzer) return res.status(500).json({ success: false, error: 'Preview analyzer not initialized' })
      const result = await analyzer.analyze(previewData, context || {})
      res.json({ success: true, ...result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/preview/analysis-history', (req, res) => {
    try {
      const analyzer = aiCreativeOrchestrator.getComponent('previewAnalysisEngine')
      if (!analyzer) return res.json({ success: true, history: [] })
      const history = analyzer.getHistory()
      res.json({ success: true, history })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/cinematic/understand', async (req, res) => {
    try {
      const { scenes, context } = req.body
      if (!scenes) return res.status(400).json({ success: false, error: 'Scenes required' })
      const engine = aiCreativeOrchestrator.getComponent('cinematicUnderstandingEngine')
      if (!engine) return res.status(500).json({ success: false, error: 'Cinematic understanding engine not initialized' })
      const result = await engine.analyze(scenes, context || {})
      res.json({ success: true, ...result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/routing/route', async (req, res) => {
    try {
      const { taskType, options } = req.body
      if (!taskType) return res.status(400).json({ success: false, error: 'Task type required' })
      const router = aiCreativeOrchestrator.getComponent('taskAwareRouter')
      if (!router) return res.status(500).json({ success: false, error: 'Task router not initialized' })
      const result = await router.route(taskType, options || {})
      res.json({ success: true, ...result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/routing/profiles', (req, res) => {
    try {
      const router = aiCreativeOrchestrator.getComponent('taskAwareRouter')
      if (!router) return res.json({ success: true, profiles: [] })
      const profiles = router.getTaskProfiles()
      res.json({ success: true, profiles })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/memory/preferences', (req, res) => {
    try {
      const { key, value } = req.body
      if (!key || value === undefined) return res.status(400).json({ success: false, error: 'Key and value required' })
      const result = creativeMemorySystem.updatePreference(key, value)
      res.json({ success: true, updated: result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/memory/profile', (req, res) => {
    try {
      const profile = creativeMemorySystem.getProfile()
      res.json({ success: true, profile })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/memory/session', (req, res) => {
    try {
      const sessionId = creativeMemorySystem.recordSession(req.body)
      res.json({ success: true, sessionId })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/storyboard/create', (req, res) => {
    try {
      const { sessionId, metadata } = req.body
      const id = storyboardService.createStoryboard(sessionId, metadata || {})
      res.json({ success: true, storyboardId: id })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/storyboard/add-scenes', (req, res) => {
    try {
      const { storyboardId, scenes } = req.body
      if (!storyboardId || !scenes) return res.status(400).json({ success: false, error: 'Storyboard ID and scenes required' })
      const added = storyboardService.addScenesFromChat(storyboardId, scenes)
      res.json({ success: true, scenesAdded: added.length, scenes: added })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/storyboard/:id', (req, res) => {
    try {
      const summary = storyboardService.getStoryboardSummary(req.params.id)
      if (!summary) return res.status(404).json({ success: false, error: 'Storyboard not found' })
      res.json({ success: true, storyboard: summary })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/storyboard/:id/narrative', (req, res) => {
    try {
      const flow = storyboardService.getNarrativeFlow(req.params.id)
      if (!flow) return res.status(404).json({ success: false, error: 'Storyboard not found' })
      res.json({ success: true, narrativeFlow: flow })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/storyboard/:id/status', (req, res) => {
    try {
      const { status } = req.body
      const result = storyboardService.setStatus(req.params.id, status)
      res.json({ success: true, updated: result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/storyboards', (req, res) => {
    try {
      const list = storyboardService.listStoryboards()
      res.json({ success: true, storyboards: list })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/visual/analyze', async (req, res) => {
    try {
      const { reference, options } = req.body
      if (!reference) return res.status(400).json({ success: false, error: 'Reference required' })
      const engine = aiCreativeOrchestrator.getComponent('visualReferenceAnalysisEngine')
      if (!engine) return res.status(500).json({ success: false, error: 'Visual analysis engine not initialized' })
      const result = await engine.analyze(reference, options || {})
      res.json({ success: true, ...result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/visual/analyze-batch', async (req, res) => {
    try {
      const { references, options } = req.body
      if (!references || references.length === 0) return res.status(400).json({ success: false, error: 'References required' })
      const engine = aiCreativeOrchestrator.getComponent('visualReferenceAnalysisEngine')
      if (!engine) return res.status(500).json({ success: false, error: 'Visual analysis engine not initialized' })
      const result = await engine.analyzeBatch(references, options || {})
      res.json({ success: true, ...result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/motion/advanced-understand', async (req, res) => {
    try {
      const { scenes, motionPlan, context } = req.body
      if (!scenes) return res.status(400).json({ success: false, error: 'Scenes required' })
      const engine = aiCreativeOrchestrator.getComponent('advancedMotionUnderstandingEngine')
      if (!engine) return res.status(500).json({ success: false, error: 'Advanced motion engine not initialized' })
      const result = await engine.analyzeMotion(scenes, motionPlan || {}, context || {})
      res.json({ success: true, ...result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/trend/analyze', async (req, res) => {
    try {
      const { creativeDirection, options } = req.body
      if (!creativeDirection) return res.status(400).json({ success: false, error: 'Creative direction required' })
      const analyzer = aiCreativeOrchestrator.getComponent('cinematicTrendAnalyzer')
      if (!analyzer) return res.status(500).json({ success: false, error: 'Trend analyzer not initialized' })
      const result = await analyzer.analyzeTrendAlignment(creativeDirection, options || {})
      res.json({ success: true, ...result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/trend/database', (req, res) => {
    try {
      const analyzer = aiCreativeOrchestrator.getComponent('cinematicTrendAnalyzer')
      if (!analyzer) return res.status(500).json({ success: false, error: 'Trend analyzer not initialized' })
      res.json({ success: true, trendDatabase: analyzer.getTrendDatabase() })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/trend/history', (req, res) => {
    try {
      const analyzer = aiCreativeOrchestrator.getComponent('cinematicTrendAnalyzer')
      if (!analyzer) return res.json({ success: true, history: [] })
      const count = parseInt(req.query.count) || 20
      res.json({ success: true, history: analyzer.getDetectionHistory(count) })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/style/evolve-record', async (req, res) => {
    try {
      const { generationData, feedback } = req.body
      if (!generationData) return res.status(400).json({ success: false, error: 'Generation data required' })
      const engine = aiCreativeOrchestrator.getComponent('styleEvolutionEngine')
      if (!engine) return res.status(500).json({ success: false, error: 'Style evolution engine not initialized' })
      const result = await engine.recordGeneration(generationData, feedback || null)
      res.json({ success: true, generation: { ...result, _sourceType: 'heuristic', _nonAIBased: true, _templateBased: false, _degraded: false, _reason: 'Style evolution uses heuristic weighted averaging — NOT AI generated', _heuristicMethod: 'weighted-average-evolution', _heuristicNote: 'This evolution uses hardcoded heuristics with weighted feedback averaging. No AI/LLM was involved.' } })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/style/recommend', async (req, res) => {
    try {
      const { styleProfile, context } = req.body
      if (!styleProfile) return res.status(400).json({ success: false, error: 'Style profile required' })
      const engine = aiCreativeOrchestrator.getComponent('styleEvolutionEngine')
      if (!engine) return res.status(500).json({ success: false, error: 'Style evolution engine not initialized' })
      const result = await engine.getStyleRecommendation(styleProfile, context || {})
      res.json({ success: true, _sourceType: 'heuristic', _nonAIBased: true, _templateBased: false, _degraded: false, _reason: 'Style recommendation uses heuristic profile matching — NOT AI generated', _heuristicMethod: 'profile-scoring', _heuristicNote: 'This recommendation uses hardcoded style profiles with weighted scoring. No AI/LLM was involved.', ...result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/style/evolution-profile', (req, res) => {
    try {
      const engine = aiCreativeOrchestrator.getComponent('styleEvolutionEngine')
      if (!engine) return res.status(500).json({ success: false, error: 'Style evolution engine not initialized' })
      res.json({ success: true, profile: engine.getEvolutionProfile() })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/self-refinement/critique', async (req, res) => {
    try {
      const { refinementData, options } = req.body
      if (!refinementData) return res.status(400).json({ success: false, error: 'Refinement data required' })
      const system = aiCreativeOrchestrator.getComponent('creativeSelfRefinementSystem')
      if (!system) return res.status(500).json({ success: false, error: 'Self-refinement system not initialized' })
      const result = await system.critique(refinementData, options || {})
      res.json({ success: true, ...result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/self-refinement/toggle', (req, res) => {
    try {
      const { enabled } = req.body
      const system = aiCreativeOrchestrator.getComponent('creativeSelfRefinementSystem')
      if (!system) return res.status(500).json({ success: false, error: 'Self-refinement system not initialized' })
      const result = system.toggleAutoRefine(enabled)
      res.json({ success: true, autoRefineEnabled: result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/self-refinement/history', (req, res) => {
    try {
      const system = aiCreativeOrchestrator.getComponent('creativeSelfRefinementSystem')
      if (!system) return res.json({ success: true, history: [] })
      const count = parseInt(req.query.count) || 20
      res.json({ success: true, history: system.getRefinementHistory(count) })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/knowledge-graph/reason', async (req, res) => {
    try {
      const { query, context } = req.body
      if (!query) return res.status(400).json({ success: false, error: 'Query required' })
      const graph = aiCreativeOrchestrator.getComponent('cinematicKnowledgeGraph')
      if (!graph) return res.status(500).json({ success: false, error: 'Knowledge graph not initialized' })
      const result = await graph.reason(query, context || {})
      res.json({ success: true, _sourceType: 'heuristic', _nonAIBased: true, _templateBased: false, _degraded: false, _reason: 'Knowledge graph uses hardcoded node-edge graph traversal — NOT AI', _heuristicMethod: 'graph-traversal', _heuristicNote: 'This reasoning uses deterministic graph traversal on static data. No AI/LLM was involved.', ...result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/knowledge-graph/nodes', (req, res) => {
    try {
      const graph = aiCreativeOrchestrator.getComponent('cinematicKnowledgeGraph')
      if (!graph) return res.status(500).json({ success: false, error: 'Knowledge graph not initialized' })
      const type = req.query.type
      res.json({ success: true, nodes: type ? graph.getNodesByType(type) : graph.getNodeTypes() })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/creative-director/propose', async (req, res) => {
    try {
      const { prompt, context } = req.body
      if (!prompt) return res.status(400).json({ success: false, error: 'Prompt required' })
      const director = aiCreativeOrchestrator.getComponent('creativeDirectorService')
      if (!director) return res.status(500).json({ success: false, error: 'Creative director not initialized' })
      const result = await director.proposeDirections(prompt, context || {})
      res.json({ success: true, _sourceType: 'heuristic', _nonAIBased: true, _templateBased: false, _degraded: false, _reason: 'Creative direction uses hardcoded direction archetypes with keyword scoring — NOT AI generated', _heuristicMethod: 'archetype-scoring', _heuristicNote: 'This direction selection uses hardcoded cinematic archetypes and String.includes() matching. No AI/LLM was involved.', ...result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/preview/advanced-analyze', async (req, res) => {
    try {
      const { previewData, context } = req.body
      if (!previewData) return res.status(400).json({ success: false, error: 'Preview data required' })
      const engine = aiCreativeOrchestrator.getComponent('enhancedPreviewAnalysisEngine')
      if (!engine) return res.status(500).json({ success: false, error: 'Enhanced preview analysis not initialized' })
      const result = await engine.advancedAnalyze(previewData, context || {})
      const isAi = result._source === 'ai'
      res.json({
        success: true,
        ...result,
        _sourceType: isAi ? 'ai' : 'hybrid',
        _nonAIBased: !isAi,
        _templateBased: false,
        _degraded: !isAi,
        _reason: isAi ? 'AI-generated enhanced preview analysis' : 'Hybrid: AI deep analysis attempted, fell back to heuristic — NOT fully AI generated',
        _hybridInfo: {
          attemptedAI: true,
          aiSucceeded: isAi,
          fallbackUsed: !isAi,
          fallbackType: isAi ? null : 'heuristic',
          composition: isAi ? 'AI' : 'AI+heuristic'
        }
      })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/preview/advanced-history', (req, res) => {
    try {
      const engine = aiCreativeOrchestrator.getComponent('enhancedPreviewAnalysisEngine')
      if (!engine) return res.json({ success: true, history: [] })
      res.json({ success: true, history: engine.getHistory() })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/collaborator/analyze', async (req, res) => {
    try {
      const { creativeState, context } = req.body
      if (!creativeState) return res.status(400).json({ success: false, error: 'Creative state required' })
      const collaborator = aiCreativeOrchestrator.getComponent('creativeCollaboratorService')
      if (!collaborator) return res.status(500).json({ success: false, error: 'Creative collaborator not initialized' })
      const result = await collaborator.analyzeAndSuggest(creativeState, context || {})
      res.json({ success: true, _sourceType: 'heuristic', _nonAIBased: true, _templateBased: false, _degraded: false, _reason: 'Creative collaboration uses rule-based scene analysis — NOT AI generated', _heuristicMethod: 'rule-based-analysis', _heuristicNote: 'This analysis uses deterministic scene counting, duration checks, and keyword matching. No AI/LLM was involved.', ...result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/collaborator/toggle-proactive', (req, res) => {
    try {
      const { enabled } = req.body
      const collaborator = aiCreativeOrchestrator.getComponent('creativeCollaboratorService')
      if (!collaborator) return res.status(500).json({ success: false, error: 'Creative collaborator not initialized' })
      const result = collaborator.toggleProactiveMode(enabled)
      res.json({ success: true, proactiveMode: result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/preview-sequence/generate', async (req, res) => {
    try {
      const { options } = req.body
      if (!options) return res.status(400).json({ success: false, error: 'Options required' })
      const service = aiCreativeOrchestrator.getComponent('previewSequenceService')
      if (!service) return res.status(500).json({ success: false, error: 'Preview sequence service not initialized' })
      const result = await service.generatePreviewSequence(options)
      res.json({ success: true, ...result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/preview-sequence/motion-progression', async (req, res) => {
    try {
      const { creativeDirection, scenes, options } = req.body
      if (!scenes) return res.status(400).json({ success: false, error: 'Scenes required' })
      const service = aiCreativeOrchestrator.getComponent('previewSequenceService')
      if (!service) return res.status(500).json({ success: false, error: 'Preview sequence service not initialized' })
      const result = await service.generateMotionProgression(creativeDirection || {}, scenes, options || {})
      res.json({ success: true, ...result })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  return router
}
