class ToolRouter {
  constructor(geminiSessionManager) {
    this.sessionManager = geminiSessionManager
    this._tools = new Map()
    this._initialized = false
  }

  initialize() {
    this._registerBuiltInTools()
    this._initialized = true
  }

  registerTool(name, handler) {
    if (this._tools.has(name)) {
      throw new Error(`Tool already registered: ${name}`)
    }
    this._tools.set(name, handler)
  }

  async executeTool(name, params = {}) {
    const handler = this._tools.get(name)
    if (!handler) {
      throw new Error(`Unknown tool: ${name}`)
    }
    return handler(params)
  }

  _registerBuiltInTools() {
    this._tools.set('runtime.status', async () => {
      return this.sessionManager.getState()
    })
    this._tools.set('runtime.diagnostics', async () => {
      return this.sessionManager.getDiagnostics()
    })
    this._tools.set('runtime.connect', async () => {
      return this.sessionManager.connectRuntime()
    })
  }

  getAvailableTools() {
    return Array.from(this._tools.keys()).map(name => ({ name, description: `${name} tool` }))
  }

  destroy() {
    this._tools.clear()
    this._initialized = false
  }
}

module.exports = { ToolRouter }
