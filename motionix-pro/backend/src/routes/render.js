const express = require('express')

module.exports = (renderPipelineService) => {
  const router = express.Router()

  router.post('/preview', (req, res) => {
    try {
      const { compName, outputFormat, priority, metadata } = req.body
      if (!compName) return res.status(400).json({ success: false, error: 'compName required' })
      const renderId = renderPipelineService.enqueuePreview({ compName, outputFormat, priority, metadata })
      res.json({ success: true, renderId, status: 'queued' })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/final', (req, res) => {
    try {
      const { compName, outputFormat, outputPreset, outputPath, renderSettings, priority, metadata } = req.body
      if (!compName) return res.status(400).json({ success: false, error: 'compName required' })
      const renderId = renderPipelineService.enqueueFinalRender({
        compName, outputFormat, outputPreset, outputPath, renderSettings, priority, metadata
      })
      res.json({ success: true, renderId, status: 'queued' })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/multi-preview', (req, res) => {
    try {
      const { compName, frameCount, frameInterval, priority, metadata } = req.body
      if (!compName) return res.status(400).json({ success: false, error: 'compName required' })
      const renderId = renderPipelineService.enqueueMultiFramePreview({ compName, frameCount, frameInterval, priority, metadata })
      res.json({ success: true, renderId, status: 'queued' })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/queue', (req, res) => {
    res.json({ success: true, queue: renderPipelineService.getQueue(), stats: renderPipelineService.getQueueStats() })
  })

  router.get('/history', (req, res) => {
    const limit = parseInt(req.query.limit) || 20
    res.json({ success: true, history: renderPipelineService.getRenderHistory(limit) })
  })

  router.get('/:id', (req, res) => {
    const render = renderPipelineService.getRender(req.params.id)
    if (render) return res.json({ success: true, render })
    res.status(404).json({ success: false, error: 'Render not found' })
  })

  router.post('/:id/cancel', (req, res) => {
    const cancelled = renderPipelineService.cancelRender(req.params.id)
    res.json({ success: cancelled, cancelled })
  })

  router.post('/cancel-all', (req, res) => {
    const ids = renderPipelineService.cancelAll()
    res.json({ success: true, cancelled: ids.length, ids })
  })

  return router
}
