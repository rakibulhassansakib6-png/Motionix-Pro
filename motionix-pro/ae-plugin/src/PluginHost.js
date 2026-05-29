export class PluginHost {
  constructor() {
    this.csInterface = null
    this.connected = false
    this.mockMode = false
    this.listeners = new Map()
  }

  async connect() {
    try {
      this.csInterface = new CSInterface()
      this.connected = true
      this.mockMode = false
      this._setupEventListeners()
    } catch (e) {
      console.warn('Running outside CEP environment — entering mock/preview mode')
      this._setupMockMode()
    }
  }

  _setupEventListeners() {
    this.csInterface?.addEventListener('com.motionix.pro.command', (event) => {
      this._dispatch('command', event.data)
    })
  }

  _setupMockMode() {
    this.connected = false
    this.mockMode = true
    this.csInterface = {
      evalScript: () => {},
      addEventListener: () => {},
      dispatchEvent: () => {}
    }
  }

  _dispatch(type, data) {
    const handlers = this.listeners.get(type) || []
    handlers.forEach(h => h(data))
  }

  on(type, handler) {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, [])
    }
    this.listeners.get(type).push(handler)
  }

  async sendToAE(script) {
    return new Promise((resolve, reject) => {
      if (this.mockMode) {
        return reject(new Error('After Effects not connected — running in preview mode'))
      }
      if (!this.csInterface) {
        return reject(new Error('CSInterface not connected'))
      }
      this.csInterface.evalScript(script, (result) => {
        if (result?.startsWith('Error:')) reject(new Error(result))
        else resolve(result)
      })
    })
  }

  async dispatchToFrontend(type, data) {
    if (this.mockMode) return
    const event = new CSEvent('com.motionix.pro.response', 'APPLICATION')
    event.data = JSON.stringify({ type, data })
    this.csInterface?.dispatchEvent(event)
  }

  getStatus() {
    return {
      connected: this.connected,
      mockMode: this.mockMode,
      hasCSInterface: !!this.csInterface
    }
  }

  disconnect() {
    this.csInterface = null
    this.connected = false
    this.mockMode = false
    this.listeners.clear()
  }
}