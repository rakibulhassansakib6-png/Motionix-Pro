const express = require('express')

module.exports = (providerManager) => {
  const router = express.Router()

  router.get('/', (req, res) => {
    res.json(providerManager.getAvailableProviders())
  })

  router.post('/connect', async (req, res) => {
    try {
      const { provider, credentials } = req.body
      const result = await providerManager.connect(provider, credentials)
      res.json(result)
    } catch (error) {
      res.status(400).json({ error: error.message })
    }
  })

  router.post('/switch', async (req, res) => {
    try {
      const { provider } = req.body
      const result = await providerManager.switchProvider(provider)
      res.json(result)
    } catch (error) {
      res.status(400).json({ error: error.message })
    }
  })

  router.get('/active', (req, res) => {
    res.json({ provider: providerManager.activeProvider })
  })

  router.get('/state/:provider', (req, res) => {
    const state = providerManager.getProviderState(req.params.provider)
    if (!state) return res.status(404).json({ error: 'Provider not found' })
    res.json(state)
  })

  router.post('/reverify/:provider', async (req, res) => {
    try {
      const result = await providerManager.reverifyProvider(req.params.provider)
      res.json(result)
    } catch (error) {
      res.status(400).json({ error: error.message })
    }
  })

  router.get('/verify-log', (req, res) => {
    const { provider, limit } = req.query
    const log = providerManager.getVerificationLog(provider || null, parseInt(limit) || 50)
    res.json({ log })
  })

  router.get('/degradation-analytics', (req, res) => {
    res.json(providerManager.getDegradationAnalytics())
  })

  return router
}
