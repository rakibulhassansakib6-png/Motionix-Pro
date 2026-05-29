const EventEmitter = require('events');

class MemoryPressureController extends EventEmitter {
  constructor(opts = {}) {
    super();
    this.warningMB = opts.memoryWarningMB || 400;
    this.criticalMB = opts.memoryCriticalMB || 600;
    this.maxHeapMB = opts.maxHeapMB || 800;
    this._checkTimer = null;
    this.checkInterval = opts.memoryCheckInterval || 5000;
    this.pressureLevel = 'none';
    this.listeners = [];
  }

  async initialize() {
    this._startMonitoring();
  }

  registerPressureListener(fn) {
    this.listeners.push(fn);
  }

  getPressure() {
    const usage = this._getHeapMB();
    if (usage > this.criticalMB) return 'critical';
    if (usage > this.warningMB) return 'warning';
    return 'normal';
  }

  isUnderPressure() {
    return this.getPressure() !== 'normal';
  }

  getHeapMB() {
    return this._getHeapMB();
  }

  getSuggestedActions() {
    const level = this.getPressure();
    const actions = [];
    if (level === 'critical') {
      actions.push('clear_image_cache', 'reduce_concurrency', 'flush_buffers', 'pause_background_jobs');
    } else if (level === 'warning') {
      actions.push('reduce_batch_size', 'clear_old_cache');
    }
    return actions;
  }

  _getHeapMB() {
    try {
      return Math.round(process.memoryUsage().heapUsed / 1024 / 1024);
    } catch { return 0; }
  }

  _startMonitoring() {
    this._checkTimer = setInterval(() => {
      const newLevel = this.getPressure();
      if (newLevel !== this.pressureLevel) {
        this.pressureLevel = newLevel;
        this.emit('pressure:change', { level: newLevel, heapMB: this._getHeapMB(), actions: this.getSuggestedActions() });
        for (const fn of this.listeners) fn(newLevel);
      }
    }, this.checkInterval);
    this._checkTimer.unref();
  }

  getState() {
    return {
      pressureLevel: this.pressureLevel,
      heapMB: this._getHeapMB(),
      warningMB: this.warningMB,
      criticalMB: this.criticalMB,
      maxHeapMB: this.maxHeapMB
    };
  }

  destroy() {
    if (this._checkTimer) clearInterval(this._checkTimer);
    this.listeners = [];
    this.removeAllListeners();
  }
}

module.exports = MemoryPressureController;
