const EventEmitter = require('events');

class FutureAgentHooks extends EventEmitter {
  constructor(opts = {}) {
    super();
    this.hooks = new Map();
    this.hookHistory = [];
    this.maxHistory = opts.maxHookHistory || 500;
  }

  registerHook(name, fn, opts = {}) {
    const hook = { name, fn, priority: opts.priority || 0, async: opts.async !== false, once: opts.once || false, callCount: 0 };
    if (!this.hooks.has(name)) this.hooks.set(name, []);
    this.hooks.get(name).push(hook);
    this.hooks.get(name).sort((a, b) => b.priority - a.priority);
  }

  async executeHook(name, context = {}) {
    const hooks = this.hooks.get(name);
    if (!hooks || hooks.length === 0) return null;
    const results = [];
    for (const hook of hooks) {
      try {
        const result = hook.async ? await hook.fn(context) : hook.fn(context);
        hook.callCount++;
        this._log({ hook: name, result: 'success', time: Date.now() });
        results.push({ hook: name, result });
        if (hook.once) this._removeHook(name, hook);
      } catch (err) {
        this._log({ hook: name, result: 'error', error: err.message, time: Date.now() });
        results.push({ hook: name, error: err.message });
      }
    }
    return results;
  }

  hasHook(name) {
    return this.hooks.has(name) && this.hooks.get(name).length > 0;
  }

  removeHook(name, fn) {
    const hooks = this.hooks.get(name);
    if (!hooks) return;
    if (fn) this.hooks.set(name, hooks.filter(h => h.fn !== fn));
    else this.hooks.delete(name);
  }

  getHookNames() {
    return [...this.hooks.keys()];
  }

  getHookStats(name) {
    const hooks = this.hooks.get(name);
    if (!hooks) return null;
    return { count: hooks.length, totalCalls: hooks.reduce((s, h) => s + h.callCount, 0) };
  }

  _log(entry) {
    this.hookHistory.push(entry);
    if (this.hookHistory.length > this.maxHistory) this.hookHistory.shift();
  }

  _removeHook(name, hook) {
    const hooks = this.hooks.get(name);
    if (hooks) this.hooks.set(name, hooks.filter(h => h !== hook));
  }

  getState() {
    return { hooks: this.hooks.size, history: this.hookHistory.length };
  }

  destroy() {
    this.hooks.clear();
    this.hookHistory = [];
    this.removeAllListeners();
  }
}

module.exports = FutureAgentHooks;
