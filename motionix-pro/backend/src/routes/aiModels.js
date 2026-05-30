const express = require('express')
const { getAllProviders } = require('../providers')

const router = express.Router()

/**
 * GET /api/ai/models
 *
 * Returns a list of all providers and their models, along with their
 * connection and availability status. This powers the global model switcher UI.
 */
router.get('/', async (req, res) => {
  const allProviders = getAllProviders() // Assumes a function that can get provider definitions
  const providerData = []

  for (const provider of allProviders) {
    const isConnected = provider.hasValidApiKey() || provider.hasValidOauth() // Simplified check

    // In a real implementation, this would involve checking entitlements
    const getModelStatus = (model) => {
      if (!isConnected) return 'unavailable'
      // Placeholder for future entitlement logic
      if (model.id === 'gemini-3.1-pro') return 'unavailable' // Example
      return 'available'
    }

    providerData.push({
      providerId: provider.id,
      providerName: provider.name,
      isConnected: isConnected,
      models: provider.models.map(model => ({
        modelId: model.id,
        modelName: model.name,
        status: getModelStatus(model),
        // Example reason for unavailability
        reason: model.id === 'gemini-3.1-pro' ? 'Not available for current account' : null
      }))
    })
  }

  res.json(providerData)
})

module.exports = router