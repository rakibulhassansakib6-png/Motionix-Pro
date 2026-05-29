const { CHANNEL_PATTERNS } = require('./RuntimeEventBus')

const MAX_SUBSCRIPTIONS_PER_CLIENT = 10
const MAX_CHANNEL_LENGTH = 64

class SubscriptionManager {
  constructor(runtimeEventBus) {
    this.eventBus = runtimeEventBus
    this.clientSubscriptions = new Map()
    this.subscriptionClients = new Map()
    this._diagnostics = {
      totalSubscriptions: 0,
      activeClients: 0,
      rejectedSubscriptions: 0,
      cleanedUpClients: 0
    }
  }

  _isValidChannel(channel) {
    if (typeof channel !== 'string') return false
    if (channel.length > MAX_CHANNEL_LENGTH) return false

    for (const prefix of Object.keys(CHANNEL_PATTERNS)) {
      if (channel === prefix) return true
      if (channel.startsWith(prefix + '.')) {
        const suffix = channel.slice(prefix.length + 1)
        if (!suffix) return true
        if (CHANNEL_PATTERNS[prefix].test(channel)) return true
        if (/^[a-zA-Z0-9_-]+$/.test(suffix)) return true
        return false
      }
    }
    return false
  }

  subscribe(clientId, channels, handler) {
    if (!clientId || typeof handler !== 'function') return { success: false, reason: 'invalid_params' }
    if (!Array.isArray(channels)) channels = [channels]
    if (channels.length === 0) return { success: false, reason: 'no_channels' }

    const validChannels = channels.filter(ch => this._isValidChannel(ch))
    if (validChannels.length === 0) return { success: false, reason: 'invalid_channels' }

    if (!this.clientSubscriptions.has(clientId)) {
      this.clientSubscriptions.set(clientId, new Set())
    }
    const currentSubs = this.clientSubscriptions.get(clientId)

    if (currentSubs.size + validChannels.length > MAX_SUBSCRIPTIONS_PER_CLIENT) {
      this._diagnostics.rejectedSubscriptions++
      return { success: false, reason: 'subscription_limit', max: MAX_SUBSCRIPTIONS_PER_CLIENT }
    }

    const subscribed = []
    const rejected = []

    for (const channel of validChannels) {
      if (currentSubs.has(channel)) {
        rejected.push({ channel, reason: 'already_subscribed' })
        continue
      }

      currentSubs.add(channel)

      if (!this.subscriptionClients.has(channel)) {
        this.subscriptionClients.set(channel, new Set())
      }
      this.subscriptionClients.get(channel).add(clientId)

      this.eventBus.subscribe(clientId, [channel], handler)
      subscribed.push(channel)
    }

    this._diagnostics.totalSubscriptions += subscribed.length
    this._diagnostics.activeClients = this.clientSubscriptions.size

    return { success: true, subscribed, rejected }
  }

  unsubscribe(clientId, channels) {
    if (!clientId) return { success: false, reason: 'invalid_client' }

    const currentSubs = this.clientSubscriptions.get(clientId)
    if (!currentSubs) return { success: false, reason: 'not_subscribed' }

    if (channels && !Array.isArray(channels)) channels = [channels]

    const unsubscribed = []

    if (channels && channels.length > 0) {
      for (const channel of channels) {
        if (currentSubs.has(channel)) {
          currentSubs.delete(channel)
          this.eventBus.unsubscribe(clientId, channel)
          const channelClients = this.subscriptionClients.get(channel)
          if (channelClients) {
            channelClients.delete(clientId)
            if (channelClients.size === 0) {
              this.subscriptionClients.delete(channel)
            }
          }
          unsubscribed.push(channel)
        }
      }
    } else {
      for (const channel of currentSubs) {
        this.eventBus.unsubscribe(clientId, channel)
        const channelClients = this.subscriptionClients.get(channel)
        if (channelClients) {
          channelClients.delete(clientId)
          if (channelClients.size === 0) {
            this.subscriptionClients.delete(channel)
          }
        }
        unsubscribed.push(channel)
      }
      currentSubs.clear()
    }

    if (currentSubs.size === 0) {
      this.clientSubscriptions.delete(clientId)
    }

    this._diagnostics.activeClients = this.clientSubscriptions.size
    return { success: true, unsubscribed }
  }

  getSubscriptions(clientId) {
    const subs = this.clientSubscriptions.get(clientId)
    return subs ? Array.from(subs) : []
  }

  getSubscribers(channel) {
    const clients = this.subscriptionClients.get(channel)
    return clients ? Array.from(clients) : []
  }

  hasSubscription(clientId, channel) {
    const subs = this.clientSubscriptions.get(clientId)
    return subs ? subs.has(channel) : false
  }

  getSubscriptionCount() {
    let count = 0
    for (const subs of this.clientSubscriptions.values()) {
      count += subs.size
    }
    return count
  }

  cleanup(clientId) {
    const result = this.unsubscribe(clientId)
    if (result.success) {
      this._diagnostics.cleanedUpClients++
    }
    return result
  }

  getDiagnostics() {
    return {
      ...this._diagnostics,
      activeClients: this.clientSubscriptions.size,
      activeChannels: this.subscriptionClients.size,
      totalSubscriptions: this.getSubscriptionCount()
    }
  }

  destroy() {
    for (const clientId of this.clientSubscriptions.keys()) {
      this.cleanup(clientId)
    }
    this.clientSubscriptions.clear()
    this.subscriptionClients.clear()
  }
}

module.exports = { SubscriptionManager }
