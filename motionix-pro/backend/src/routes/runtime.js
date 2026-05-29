const express = require('express')

module.exports = (geminiSessionManager, toolRouter) => {
  const router = express.Router()

  router.get('/status', (req, res) => {
    res.json(geminiSessionManager.getState())
  })

  router.get('/diagnostics', (req, res) => {
    res.json(geminiSessionManager.getDiagnostics())
  })

  router.post('/connect', async (req, res) => {
    try {
      const result = await geminiSessionManager.connectRuntime()
      res.json(result)
    } catch (error) {
      res.status(400).json({ error: error.message })
    }
  })

  router.get('/detect', async (req, res) => {
    const result = await geminiSessionManager.detect()
    res.json(result)
  })

  router.get('/tools', (req, res) => {
    res.json({ tools: toolRouter.getAvailableTools() })
  })

  router.post('/tools/:name', async (req, res) => {
    try {
      const result = await toolRouter.executeTool(req.params.name, req.body)
      res.json(result)
    } catch (error) {
      res.status(400).json({ error: error.message })
    }
  })

  return router
}
