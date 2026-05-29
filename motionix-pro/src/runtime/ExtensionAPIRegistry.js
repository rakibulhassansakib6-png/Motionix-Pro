class ExtensionAPIRegistry {
  constructor(opts = {}) {
    this.extensions = new Map();
    this.middleware = [];
    this.version = opts.apiVersion || '1.0.0';
  }

  register(name, definition) {
    if (this.extensions.has(name)) return false;
    this.extensions.set(name, {
      name,
      version: definition.version || '1.0.0',
      methods: definition.methods || {},
      events: definition.events || [],
      permissions: definition.permissions || [],
      hooks: definition.hooks || [],
      registeredAt: Date.now()
    });
    return true;
  }

  get(name) {
    return this.extensions.get(name) || null;
  }

  callMethod(extension, method, ...args) {
    const ext = this.extensions.get(extension);
    if (!ext) throw new Error(`Extension not found: ${extension}`);
    const fn = ext.methods[method];
    if (!fn) throw new Error(`Method ${method} not found on ${extension}`);
    for (const mw of this.middleware) mw({ extension, method, args });
    return fn(...args);
  }

  use(fn) {
    this.middleware.push(fn);
  }

  listExtensions() {
    return [...this.extensions.values()].map(e => ({ name: e.name, version: e.version, methods: Object.keys(e.methods), events: e.events }));
  }

  hasMethod(extension, method) {
    const ext = this.extensions.get(extension);
    return ext ? !!ext.methods[method] : false;
  }

  getState() {
    return {
      version: this.version,
      extensions: this.extensions.size,
      middleware: this.middleware.length,
      names: [...this.extensions.keys()]
    };
  }

  destroy() {
    this.extensions.clear();
    this.middleware = [];
  }
}

module.exports = ExtensionAPIRegistry;
