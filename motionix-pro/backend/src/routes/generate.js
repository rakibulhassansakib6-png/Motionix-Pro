const express = require('express')

module.exports = (orchestrator) => {
  const router = express.Router()

  router.post('/motion', async (req, res) => {
    try {
      const { prompt, references, images, styles, permissions, settings } = req.body
      const result = await orchestrator.runPipeline('motion_generation', {
        prompt,
        references,
        images,
        styles,
        permissions,
        settings
      })
      res.json({
        ...result,
        _sourceType: 'hybrid',
        _note: 'Motion pipeline uses a mix of AI-generated and heuristic/template outputs. Check individual stage _sourceType for per-stage provenance.'
      })
    } catch (error) {
      res.status(500).json({ error: error.message, pipelineId: null })
    }
  })

  router.post('/timeline', async (req, res) => {
    try {
      const { prompt, design, motion } = req.body
      const result = await orchestrator.runPipeline('timeline_build', {
        prompt,
        design,
        motion
      })
      res.json({
        ...result,
        _sourceType: 'hybrid',
        _note: 'Timeline pipeline uses a mix of AI-generated and heuristic/template outputs. Check individual stage _sourceType for per-stage provenance.'
      })
    } catch (error) {
      res.status(500).json({ error: error.message })
    }
  })

  router.get('/status/:pipelineId', (req, res) => {
    const status = orchestrator.getPipelineStatus(req.params.pipelineId)
    if (!status) return res.status(404).json({ error: 'Pipeline not found' })
    res.json(status)
  })

  router.post('/cancel/:pipelineId', (req, res) => {
    orchestrator.cancelPipeline(req.params.pipelineId)
    res.json({ cancelled: true })
  })

  return router
}