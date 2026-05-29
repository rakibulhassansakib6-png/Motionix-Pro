const CATEGORIES = ['OAuth', 'Streaming', 'WebSocket', 'AI', 'Routing', 'Persistence', 'Frontend', 'Provider', 'System', 'Auth']
const LEVELS = { debug: 0, info: 1, warn: 2, error: 3 }
const MAX_RING = 500

const BACKEND_URL = 'http://localhost:3001'

const ring = []
let traceCounter = 0

function generateTraceId() {
  return `fe_${Date.now()}_${(++traceCounter).toString(36)}_${Math.random().toString(36).slice(2, 6)}`
}

function isVerbose() {
  return localStorage.getItem('DEV_VERBOSE') === 'true' || process.env.NODE_ENV === 'development'
}

function format(entry) {
  const ts = new Date(entry.timestamp).toISOString().slice(11, 23)
  const t = entry.traceId ? ` [${entry.traceId.slice(0, 10)}]` : ''
  return `${ts}${t} [${entry.category}] [${entry.level.toUpperCase()}] ${entry.message}`
}

function push(entry) {
  ring.push(entry)
  if (ring.length > MAX_RING) ring.shift()
}

let backendLogTimer = null
let pendingLogs = []

function flushBackendLogs() {
  if (pendingLogs.length === 0) return
  const batch = pendingLogs.splice(0)
  const body = JSON.stringify({ logs: batch })
  fetch(`${BACKEND_URL}/api/system/logs/ingest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body
  }).catch(() => {})
}

function scheduleFlush() {
  if (!backendLogTimer) {
    backendLogTimer = setTimeout(() => {
      backendLogTimer = null
      flushBackendLogs()
    }, 2000)
  }
}

class Logger {
  constructor(category, opts = {}) {
    this.category = category
    this.traceId = opts.traceId || null
    this.sessionId = opts.sessionId || null
    this.flowId = opts.flowId || null
  }

  child(category, extra = {}) {
    return new Logger(category || this.category, {
      traceId: extra.traceId || this.traceId,
      sessionId: extra.sessionId || this.sessionId,
      flowId: extra.flowId || this.flowId
    })
  }

  withTrace(traceId) {
    this.traceId = traceId
    return this
  }

  _log(level, message, extra = {}) {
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
      error: extra.error || null
    }

    push(entry)

    const line = format(entry)
    switch (level) {
      case 'error': console.error(line); break
      case 'warn': console.warn(line); break
      case 'debug': if (isVerbose()) console.debug(line); break
      default: console.log(line)
    }

    if (level !== 'debug' || isVerbose()) {
      pendingLogs.push(entry)
      scheduleFlush()
    }
  }

  debug(msg, extra) { this._log('debug', msg, extra) }
  info(msg, extra) { this._log('info', msg, extra) }
  warn(msg, extra) { this._log('warn', msg, extra) }
  error(msg, extra) { this._log('error', msg, extra) }

  static getRing() { return ring }
  static getRingSnapshot() { return ring.slice(-200) }
  static getRingByCategory(cat) { return ring.filter(e => e.category === cat).slice(-100) }
  static clearRing() { ring.length = 0 }
  static generateTraceId() { return generateTraceId() }
  static CATEGORIES = CATEGORIES
}

export { Logger }
