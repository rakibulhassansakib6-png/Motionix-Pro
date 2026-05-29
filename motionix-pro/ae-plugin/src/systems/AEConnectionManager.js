import { AEBridge } from '../../scripts/ExtendScriptBridge'

// AEConnectionManager - Manages After Effects connection state and lifecycle
export class AEConnectionManager {
  constructor(plugin) {
    this.plugin = plugin
    this.connected = false
    this.reconnectAttempts = 0
    this.maxReconnectAttempts = 3
    this.reconnectDelay = 5000 // 5 seconds
  }

  async initialize() {
    this.connected = !!(this.plugin.host?.connected && !this.plugin.host?.mockMode)
    this.reconnectAttempts = 0
    return this
  }

  async connect() {
    try {
      if (!this.plugin.host?.connected || this.plugin.host?.mockMode) {
        await this.plugin.host.connect()
      }
      this.connected = !!(this.plugin.host?.connected && !this.plugin.host?.mockMode)
      return this
    } catch (error) {
      console.error('AE connection failed:', error)
      throw error
    }
  }

  async disconnect() {
    try {
      if (this.plugin.host) {
        await this.plugin.host.disconnect()
        this.connected = false
      }
      return this
    } catch (error) {
      console.error('AE disconnection error:', error)
      throw error
    }
  }

  async reconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++
      try {
        await this.disconnect()
        return await this.connect()
      } catch (error) {
        console.error(`Reconnection attempt ${this.reconnectAttempts} failed:`, error)
        throw error
      }
    } else {
      throw new Error('Max reconnection attempts reached')
    }
  }

  isConnected() {
    return this.connected
  }

  destroy() {
    this.connected = false
  }
}