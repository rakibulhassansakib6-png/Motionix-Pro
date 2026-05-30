const express = require('express')

module.exports = (acpSessionManager) => {
  const router = express.Router()

  router.get('/status', (req, res) => {
    res.json(acpSessionManager.getState())
  })

  router.get('/diagnostics', (req, res) => {
    res.json(acpSessionManager.getDiagnostics())
  })

  router.get('/events', (req, res) => {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no'
    })

    const sendDiag = (diag) => {
      try { res.write(`data: ${JSON.stringify(diag)}\n\n`) } catch {}
    }

    sendDiag(acpSessionManager.getDiagnostics())

    const onStatusChange = ({ diagnostics }) => sendDiag(diagnostics)
    acpSessionManager.on('runtime:status-change', onStatusChange)

    const keepAlive = setInterval(() => {
      try { res.write(`:keepalive\n\n`) } catch {}
    }, 30000)
    if (keepAlive.unref) keepAlive.unref()

    req.on('close', () => {
      acpSessionManager.off('runtime:status-change', onStatusChange)
      clearInterval(keepAlive)
    })
  })

  router.post('/connect', async (req, res) => {
    try {
      const result = await acpSessionManager.connectRuntime()
      res.json({ success: result, healthState: acpSessionManager.getState().healthState })
    } catch (error) {
      res.status(400).json({ error: error.message })
    }
  })

  router.get('/detect', async (req, res) => {
    const result = await acpSessionManager.detect()
    res.json(result)
  })

  router.post('/switch', async (req, res) => {
    try {
      const target = req.body?.runtime
      if (target === 'acp') {
        const ok = await acpSessionManager.tryRestoreAcp()
        res.json({ switched: ok, runtime: 'acp', healthState: acpSessionManager.getState().healthState })
      } else if (target === 'cli') {
        await acpSessionManager.switchToFallback()
        res.json({ switched: true, runtime: 'cli', healthState: 'fallback_active' })
      } else {
        res.status(400).json({ error: 'Specify runtime: "acp" or "cli"' })
      }
    } catch (error) {
      res.status(400).json({ error: error.message })
    }
  })

  router.post('/events/notify', (req, res) => {
    const { event, data } = req.body || {}
    if (event === 'model_changed') {
      acpSessionManager.emit('runtime:status-change', {
        statusKey: 'model_changed',
        diagnostics: acpSessionManager.getDiagnostics()
      })
    }
    res.json({ ok: true })
  })

  return router
}
