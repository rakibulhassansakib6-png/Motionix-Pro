const { Logger } = require('../utils/Logger')
const { ExecutionTimeline } = require('../services/ExecutionTimeline')

const timeline = new ExecutionTimeline()

function errorHandler(err, req, res, next) {
  const traceId = req.traceId || 'unknown'
  const log = new Logger('System', { traceId })

  const payload = {
    message: err.message || 'Internal server error',
    stack: process.env.DEV_VERBOSE === 'true' ? err.stack : undefined,
    traceId,
    path: req.originalUrl || req.url,
    method: req.method,
    category: req.categoryHint || 'System',
    component: err.component || null,
    provider: err.provider || null,
    phase: err.phase || null,
    flowId: err.flowId || req.flowId || null,
    sessionId: req.sessionId || null,
    body: process.env.DEV_VERBOSE === 'true' ? sanitizeBody(req.body) : undefined
  }

  log.error(`${req.method} ${req.originalUrl} — ${err.message}`, {
    error: err.stack,
    metadata: payload
  })

  timeline.record('System_Error', {
    traceId,
    message: err.message,
    metadata: { path: req.originalUrl, method: req.method, statusCode: err.statusCode || 500 }
  })

  if (req.app && req.app.locals.observabilityService) {
    try {
      req.app.locals.observabilityService.recordError(
        err.name || 'InternalError',
        err.message,
        { traceId, path: req.originalUrl, method: req.method }
      )
    } catch {}
  }

  const statusCode = err.statusCode || err.status || 500
  res.status(statusCode).json({
    error: err.message || 'Internal server error',
    traceId,
    type: err.name || 'Error',
    ...(process.env.DEV_VERBOSE === 'true' ? { stack: err.stack } : {})
  })
}

function sanitizeBody(body) {
  if (!body || typeof body !== 'object') return body
  const sanitized = { ...body }
  const sensitive = ['password', 'secret', 'token', 'apiKey', 'authorization', 'cookie']
  for (const key of Object.keys(sanitized)) {
    if (sensitive.some(s => key.toLowerCase().includes(s))) {
      sanitized[key] = '***'
    }
  }
  return sanitized
}

module.exports = { errorHandler, timeline }
