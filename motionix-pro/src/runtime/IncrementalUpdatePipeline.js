const EventEmitter = require('events');

class IncrementalUpdatePipeline extends EventEmitter {
  constructor(opts = {}) {
    super();
    this.stages = [];
    this.handlers = new Map();
  }

  registerStage(name, handler) {
    this.stages.push(name);
    this.handlers.set(name, handler);
  }

  async process(update, context = {}) {
    let data = update;
    const results = [];
    for (const stage of this.stages) {
      const handler = this.handlers.get(stage);
      if (!handler) continue;
      this.emit('stage:start', { stage, id: update?.id });
      try {
        data = await handler(data, context);
        results.push({ stage, success: true, data });
        this.emit('stage:complete', { stage, id: update?.id });
      } catch (err) {
        this.emit('stage:error', { stage, id: update?.id, error: err.message });
        results.push({ stage, success: false, error: err.message });
        if (handler.rollback) await handler.rollback(data, context);
        break;
      }
    }
    return { success: results.every(r => r.success), results, data };
  }

  async processBatch(updates, context = {}) {
    const all = [];
    for (const update of updates) {
      all.push(await this.process(update, context));
      await new Promise(r => setImmediate(r));
    }
    return all;
  }

  getState() {
    return { stages: this.stages };
  }

  destroy() {
    this.stages = [];
    this.handlers.clear();
    this.removeAllListeners();
  }
}

module.exports = IncrementalUpdatePipeline;
