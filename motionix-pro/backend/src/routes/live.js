const express = require('express')

module.exports = (liveSyncService, compositionStateTracker) => {
  const router = express.Router()

  router.get('/state', (req, res) => {
    res.json({
      success: true,
      compositionState: liveSyncService.getCurrentState(),
      syncInterval: liveSyncService.syncInterval,
      pollingEnabled: liveSyncService.pollingEnabled,
      subscriberCount: liveSyncService.subscribers.size,
      changeCount: compositionStateTracker.changeCount
    })
  })

  router.get('/composition/state', async (req, res) => {
    try {
      const state = await compositionStateTracker.refresh()
      res.json({ success: true, state, layerSummary: compositionStateTracker.getLayerSummary() })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/composition/changes', (req, res) => {
    const limit = parseInt(req.query.limit) || 10
    const changes = compositionStateTracker.getRecentChanges(limit)
    res.json({ success: true, changes, count: changes.length })
  })

  router.get('/composition/layers', async (req, res) => {
    try {
      await compositionStateTracker.refresh()
      res.json({ success: true, layers: compositionStateTracker.getLayerSummary() })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.post('/polling', (req, res) => {
    const { enabled, interval } = req.body
    if (typeof enabled === 'boolean') {
      if (enabled && !liveSyncService.pollingEnabled) {
        liveSyncService.pollingEnabled = true
        liveSyncService.start()
      } else if (!enabled && liveSyncService.pollingEnabled) {
        liveSyncService.pollingEnabled = false
        liveSyncService.stop()
      }
    }
    if (typeof interval === 'number' && interval >= 1000) {
      liveSyncService.setPollingInterval(interval)
    }
    res.json({
      success: true,
      pollingEnabled: liveSyncService.pollingEnabled,
      syncInterval: liveSyncService.syncInterval
    })
  })

  router.post('/force', async (req, res) => {
    try {
      await liveSyncService.forceSync()
      res.json({ success: true, state: liveSyncService.getCurrentState() })
    } catch (error) {
      res.status(500).json({ success: false, error: error.message })
    }
  })

  router.get('/buffer', (req, res) => {
    res.json({ success: true, changes: liveSyncService.getChangeBuffer(), count: liveSyncService.changeBuffer.length })
  })

  return router
}
