const EventEmitter = require('events');

class PluginBridgePreparation extends EventEmitter {
  constructor(opts = {}) {
    super();
    this.plugins = new Map();
    this.apiExposed = new Set();
  }

  registerAPI(name, handler) {
    this.apiExposed.add(name);
    this.plugins.set(name, { name, handler, type: 'api' });
    this.emit('api:registered', name);
  }

  registerPluginManifest(manifest) {
    const { name, version, apis } = manifest;
    if (!name || !version) return false;
    this.plugins.set(name, { name, version, apis: apis || [], type: 'plugin', registeredAt: Date.now() });
    this.emit('plugin:registered', { name, version });
    return true;
  }

  callAPI(apiName, ...args) {
    const entry = this.plugins.get(apiName);
    if (!entry || entry.type !== 'api') throw new Error(`API not found: ${apiName}`);
    return entry.handler(...args);
  }

  getPlugin(name) {
    return this.plugins.get(name) || null;
  }

  listPlugins() {
    return [...this.plugins.values()].filter(p => p.type === 'plugin');
  }

  listAPIs() {
    return [...this.plugins.values()].filter(p => p.type === 'api').map(p => p.name);
  }

  createBridge(hostProcess) {
    return {
      send: (channel, data) => {
        this.emit(`bridge:${channel}`, data);
        if (hostProcess && hostProcess.send) hostProcess.send({ channel, data });
      },
      on: (channel, handler) => this.on(`bridge:${channel}`, handler),
      call: (apiName, ...args) => this.callAPI(apiName, ...args)
    };
  }

  getState() {
    return { plugins: this.listPlugins().length, apis: this.listAPIs().length };
  }

  destroy() {
    this.plugins.clear();
    this.apiExposed.clear();
    this.removeAllListeners();
  }
}

module.exports = PluginBridgePreparation;
