const CATEGORIES = ['OAuth', 'Streaming', 'WebSocket', 'AI', 'Routing', 'Persistence', 'Frontend', 'Provider', 'System', 'Auth']
const LEVELS = { debug: 0, info: 1, warn: 2, error: 3 }
const MAX_RING = 500

const isVerbose = () => process.env.DEV_VERBOSE === 'true'
const config = require('../config')

const ring = []

function format(entry) {
  if (config.logging.format === 'json') {
    return JSON.stringify(entry)
  }
  const ts = new Date(entry.timestamp).toISOString().slice(11, 23)
  const t = entry.traceId ? ` [${entry.traceId.slice(0, 8)}]` : ''
  const s = entry.sessionId ? ` sid=${entry.sessionId.slice(0, 8)}` : ''
  return `${ts}${t} [${entry.category}] [${entry.level.toUpperCase()}]${s} ${entry.message}${entry.error ? ' ' + entry.error : ''}`
}

function push(entry) {
  ring.push(entry)
  if (ring.length > MAX_RING) ring.shift()
}

class Logger {
  constructor(category, opts = {}) {
    if (!CATEGORIES.includes(category)) {
      process.nextTick(() => console.warn(`[Logger] Unknown category "${category}"`))
    }
    this.category = category
    this.traceId = opts.traceId || null
    this.sessionId = opts.sessionId || null
    this.flowId = opts.flowId || null
  }

  child(category, extra = {}) {
    const l = new Logger(category || this.category, {
      traceId: extra.traceId || this.traceId,
      sessionId: extra.sessionId || this.sessionId,
      flowId: extra.flowId || this.flowId
    })
    return l
  }

  withTrace(traceId) {
    this.traceId = traceId
    return this
  }

  withSession(sessionId) {
    this.sessionId = sessionId
    return this
  }

  withFlow(flowId) {
    this.flowId = flowId
    return this
  }

  _log(level, message, extra = {}) {
    const levelNum = LEVELS[level]
    if (levelNum < LEVELS[config.logging.level]) return

    const entry = {
      timestamp: Date.now(),
      category: this.category,
      level,
      message,
      traceId: extra.traceId || this.traceId || null,
      sessionId: extra.sessionId || this.sessionId || null,
      flowId: extra.flowId || this.flowId || null,
      provider: extra.provider || null,
      duration: extra.duration || null,
      error: extra.error || null,
      metadata: isVerbose() ? extra.metadata || null : null
    }

    push(entry)

    const line = format(entry)
    if (level === 'error') console.error(line)
    else if (level === 'warn') console.warn(line)
    else if (level === 'debug' && isVerbose()) console.debug(line)
    else console.log(line)
  }

  debug(msg, extra) { this._log('debug', msg, extra) }
  info(msg, extra) { this._log('info', msg, extra) }
  warn(msg, extra) { this._log('warn', msg, extra) }
  error(msg, extra) { this._log('error', msg, extra) }

  static getRing() { return ring }
  static getRingSnapshot() { return ring.slice(-200) }
  static getRingByCategory(cat) { return ring.filter(e => e.category === cat).slice(-100) }
  static clearRing() { ring.length = 0 }
  static CATEGORIES = CATEGORIES
}

module.exports = { Logger }
