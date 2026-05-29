const express = require('express')

module.exports = (authManager) => {
  const router = express.Router()

  router.post('/login/api-key', async (req, res) => {
    try {
      const { provider, apiKey, baseUrl } = req.body
      const result = await authManager.loginWithApiKey(provider, apiKey, baseUrl)
      res.json(result)
    } catch (error) {
      res.status(400).json({ error: error.message })
    }
  })

  router.get('/providers', (req, res) => {
    res.json(authManager.getConnectedProviders())
  })

  router.delete('/provider/:provider', (req, res) => {
    authManager.removeApiKey(req.params.provider)
    res.json({ success: true })
  })

  return router
}
