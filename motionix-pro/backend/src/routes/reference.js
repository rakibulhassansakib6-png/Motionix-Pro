const express = require('express')

module.exports = (referencePlatform) => {
  const router = express.Router()

  router.post('/analyze', async (req, res) => {
    try {
      const { task, ...params } = req.body
      if (!task) {
        return res.status(400).json({
          success: false,
          error: 'Missing required field: "task"',
          validTasks: ['analyze-visual', 'analyze-batch', 'fuse', 'explain', 'analyze-style']
        })
      }
      const result = await referencePlatform.analyze(task, params)
      res.json({ success: true, task, ...result })
    } catch (error) {
      const status = error.message.includes('not found') ? 500 : 400
      res.status(status).json({ success: false, error: error.message })
    }
  })

  return router
}
