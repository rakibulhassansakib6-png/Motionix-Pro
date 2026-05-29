const express = require('express')

module.exports = (orchestrator) => {
  const router = express.Router()

  router.post('/design', async (req, res) => {
    try {
      const result = await orchestrator.runPipeline('design_preview', req.body)
      res.json({
        ...result,
        _sourceType: 'hybrid',
        _note: 'Design preview pipeline uses AI generation with template/heuristic fallback. Check per-stage _sourceType for provenance.'
      })
    } catch (error) {
      res.status(500).json({ error: error.message })
    }
  })

  router.post('/motion', async (req, res) => {
    try {
      const result = await orchestrator.runPipeline('motion_preview', req.body)
      res.json({
        ...result,
        _sourceType: 'hybrid',
        _note: 'Motion preview pipeline uses AI generation with template/heuristic fallback. Check per-stage _sourceType for provenance.'
      })
    } catch (error) {
      res.status(500).json({ error: error.message })
    }
  })

  router.post('/approve/:pipelineId', (req, res) => {
    res.json({ approved: true, pipelineId: req.params.pipelineId })
  })

  router.post('/sync', async (req, res) => {
    try {
      const { design, motion, aeSnapshot } = req.body
      const result = await orchestrator.runPipeline('preview_sync', { design, motion, aeSnapshot })
      res.json(result)
    } catch (error) {
      res.status(500).json({ error: error.message })
    }
  })

  router.get('/status', (req, res) => {
    const previewData = orchestrator.previewCache || {
      hasSnapshot: false,
      lastUpdated: null
    }
    res.json({
      hasSnapshot: previewData.hasSnapshot || false,
      snapshotId: previewData.snapshotId || null,
      snapshotUrl: previewData.snapshotUrl || null,
      compName: previewData.compName || null,
      compWidth: previewData.compWidth || null,
      compHeight: previewData.compHeight || null,
      compDuration: previewData.compDuration || null,
      layerCount: previewData.layerCount || 0,
      keyframeCount: previewData.keyframeCount || 0,
      lastUpdated: previewData.lastUpdated || null
    })
  })

  return router
}
