const EventEmitter = require('events')

const CHANNEL_PATTERNS = {
  'provider': /^provider\.(connected|disconnected|degraded|recovered|reconnect-required)$/,
  'auth': /^auth\.(expired|restored|reconnect-required|degraded)$/,
  'entitlement': /^entitlement\.(updated|invalidated)$/,
  'runtime': /^runtime\.(heartbeat|connection|diagnostics|snapshot|telemetry)$/
}

const DEDUP_TTL_MS = 1000
const THROTTLE_DEFAULT_MS = 200
const MAX_CHANNELS = 50
const MAX_EVENT_CACHE = 500

class RuntimeEventBus extends EventEmitter {
  constructor(options = {}) {
    super()
    this.subscribers = new Map()
    this.clientChannels = new Map()
    this.eventCache = new Map()
    this.throttleTimers = new Map()
    this.lastEmit = new Map()
    this.dedupTtl = options.dedupTtl || DEDUP_TTL_MS
    this.throttleMs = options.throttleMs || THROTTLE_DEFAULT_MS
    this.maxChannels = options.maxChannels || MAX_CHANNELS
    this.maxEventCache = options.maxEventCache || MAX_EVENT_CACHE
    this._diagnostics = {
      totalPublished: 0,
      totalDeduplicated: 0,
      totalThrottled: 0,
      totalSubscribers: 0,
      activeClients: 0,
      channelsActive: 0,
      cacheSize: 0,
      createdAt: Date.now()
    }
  }

  _isValidChannel(channel) {
    for (const prefix of Object.keys(CHANNEL_PATTERNS)) {
      if (channel === prefix || channel.startsWith(prefix + '.')) {
        if (channel === prefix) return true
        const suffix = channel.slice(prefix.length + 1)
        if (!suffix || /^[a-zA-Z0-9_-]+$/.test(suffix)) return true
      }
    }
    return false
  }

  _makeFingerprint(channel, event) {
    const key = event.provider || event.type || 'global'
    return `${channel}:${key}:${event.type || 'event'}`
  }

  _isDuplicate(fingerprint) {
    const cached = this.eventCache.get(fingerprint)
    if (cached && Date.now() - cached < this.dedupTtl) {
      return true
    }
    this.eventCache.set(fingerprint, Date.now())
    if (this.eventCache.size > this.maxEventCache) {
      const oldest = this.eventCache.keys().next().value
      this.eventCache.delete(oldest)
    }
    return false
  }

  _isThrottled(channel) {
    const last = this.lastEmit.get(channel)
    const now = Date.now()
    if (last && now - last < this.throttleMs) {
      return true
    }
    this.lastEmit.set(channel, now)
    return false
  }

  publish(channel, event) {
    if (!this._isValidChannel(channel)) {
      return false
    }

    const fingerprint = this._makeFingerprint(channel, event)
    if (this._isDuplicate(fingerprint)) {
      this._diagnostics.totalDeduplicated++
      return false
    }

    if (this._isThrottled(channel)) {
      this._diagnostics.totalThrottled++
      if (!this.throttleTimers.has(channel)) {
        const timer = setTimeout(() => {
          this.throttleTimers.delete(channel)
          this.emit(channel, event)
        }, this.throttleMs)
        timer.unref()
        this.throttleTimers.set(channel, timer)
      }
      return true
    }

    this._diagnostics.totalPublished++
    this.emit(channel, event)
    return true
  }

  subscribe(clientId, channels, handler) {
    if (!clientId || typeof handler !== 'function') return false
    if (!Array.isArray(channels)) channels = [channels]

    const validChannels = channels.filter(ch => this._isValidChannel(ch))
    if (validChannels.length === 0) return false

    if (!this.subscribers.has(clientId)) {
      this.subscribers.set(clientId, new Map())
    }
    const clientSubs = this.subscribers.get(clientId)

    for (const channel of validChannels) {
      if (!clientSubs.has(channel)) {
        clientSubs.set(channel, new Set())
        this.on(channel, handler)
      }
      clientSubs.get(channel).add(handler)

      if (!this.clientChannels.has(channel)) {
        this.clientChannels.set(channel, new Set())
      }
      this.clientChannels.get(channel).add(clientId)
    }

    this._diagnostics.totalSubscribers = this.subscribers.size
    this._diagnostics.channelsActive = this.clientChannels.size
    return true
  }

  unsubscribe(clientId, channel) {
    const clientSubs = this.subscribers.get(clientId)
    if (!clientSubs) return false

    if (channel) {
      const handlers = clientSubs.get(channel)
      if (handlers) {
        for (const handler of handlers) {
          this.removeListener(channel, handler)
        }
        clientSubs.delete(channel)
      }
      const channelClients = this.clientChannels.get(channel)
      if (channelClients) {
        channelClients.delete(clientId)
        if (channelClients.size === 0) {
          this.clientChannels.delete(channel)
        }
      }
    } else {
      for (const [ch, handlers] of clientSubs) {
        for (const handler of handlers) {
          this.removeListener(ch, handler)
        }
        const channelClients = this.clientChannels.get(ch)
        if (channelClients) {
          channelClients.delete(clientId)
          if (channelClients.size === 0) {
            this.clientChannels.delete(ch)
          }
        }
      }
      clientSubs.clear()
    }

    if (clientSubs.size === 0) {
      this.subscribers.delete(clientId)
    }

    this._diagnostics.totalSubscribers = this.subscribers.size
    this._diagnostics.channelsActive = this.clientChannels.size
    return true
  }

  unsubscribeAll(clientId) {
    return this.unsubscribe(clientId)
  }

  getChannelsForClient(clientId) {
    const clientSubs = this.subscribers.get(clientId)
    if (!clientSubs) return []
    return Array.from(clientSubs.keys())
  }

  getClientsForChannel(channel) {
    const clients = this.clientChannels.get(channel)
    return clients ? Array.from(clients) : []
  }

  getSubscriberCount(channel) {
    const clients = this.clientChannels.get(channel)
    return clients ? clients.size : 0
  }

  getDiagnostics() {
    return {
      ...this._diagnostics,
      cacheSize: this.eventCache.size,
      activeClients: this.subscribers.size,
      channelsActive: this.clientChannels.size,
      uptime: Date.now() - this._diagnostics.createdAt
    }
  }

  resetDiagnostics() {
    this._diagnostics = {
      totalPublished: 0,
      totalDeduplicated: 0,
      totalThrottled: 0,
      totalSubscribers: this.subscribers.size,
      activeClients: this.subscribers.size,
      channelsActive: this.clientChannels.size,
      cacheSize: this.eventCache.size,
      createdAt: Date.now()
    }
  }

  destroy() {
    for (const [clientId] of this.subscribers) {
      this.unsubscribeAll(clientId)
    }
    this.subscribers.clear()
    this.clientChannels.clear()
    this.eventCache.clear()
    this.lastEmit.clear()
    for (const timer of this.throttleTimers.values()) {
      clearTimeout(timer)
    }
    this.throttleTimers.clear()
    this.removeAllListeners()
    this._diagnostics = { destroyedAt: Date.now() }
  }
}

module.exports = { RuntimeEventBus, CHANNEL_PATTERNS }
