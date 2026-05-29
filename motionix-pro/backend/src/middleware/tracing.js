const crypto = require('crypto')
const { Logger } = require('../utils/Logger')

function generateId(prefix) {
  return `${prefix || 'trace'}_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`
}

function tracingMiddleware(req, res, next) {
  const traceId = req.headers['x-trace-id'] || generateId('trace')
  req.traceId = traceId
  req.startTime = Date.now()

  req.log = new Logger('System', { traceId })
  req.logCategory = (cat) => new Logger(cat, { traceId })

  res.setHeader('X-Trace-Id', traceId)

  const originalJson = res.json.bind(res)
  res.json = function (body) {
    if (body && typeof body === 'object' && !body.traceId) {
      body.traceId = traceId
    }
    return originalJson(body)
  }

  res.on('finish', () => {
    const duration = Date.now() - req.startTime
    const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info'
    const cat = req.categoryHint || 'System'
    const log = new Logger(cat, { traceId })
    log._log(level, `${req.method} ${req.originalUrl} ${res.statusCode}`, {
      duration,
      metadata: isVerbose() ? { status: res.statusCode, duration } : undefined
    })
  })

  next()
}

function isVerbose() {
  return process.env.DEV_VERBOSE === 'true'
}

module.exports = { tracingMiddleware, generateId }
