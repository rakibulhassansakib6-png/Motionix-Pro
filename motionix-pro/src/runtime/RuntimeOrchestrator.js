const EventEmitter = require('events');
const BackgroundJobCoordinator = require('./BackgroundJobCoordinator');
const WorkspaceSessionManager = require('./WorkspaceSessionManager');
const MemoryPressureController = require('./MemoryPressureController');
const RuntimeHealthDashboard = require('./RuntimeHealthDashboard');
const ErrorRecoveryCoordinator = require('./ErrorRecoveryCoordinator');

class RuntimeOrchestrator extends EventEmitter {
  constructor(opts = {}) {
    super();
    this.state = 'stopped';
    this.jobs = new BackgroundJobCoordinator(opts);
    this.sessions = new WorkspaceSessionManager(opts);
    this.memory = new MemoryPressureController(opts);
    this.health = new RuntimeHealthDashboard(opts);
    this.recovery = new ErrorRecoveryCoordinator(opts);
    this.plugins = new Map();
    this.startedAt = null;
  }

  async start() {
    if (this.state === 'running') return;
    this.state = 'starting';
    this.startedAt = Date.now();
    await this.memory.initialize();
    await this.health.initialize();
    this.jobs.start();
    this.state = 'running';
    this.emit('started', { startedAt: this.startedAt });
  }

  async stop() {
    if (this.state === 'stopped') return;
    this.state = 'stopping';
    this.jobs.stop();
    await this.sessions.saveAll();
    this.state = 'stopped';
    this.emit('stopped');
  }

  async restart() {
    await this.stop();
    await this.start();
  }

  registerPlugin(name, plugin) {
    this.plugins.set(name, plugin);
    this.emit('plugin:registered', name);
  }

  getState() {
    return {
      state: this.state,
      uptime: this.startedAt ? Date.now() - this.startedAt : 0,
      jobs: this.jobs.getState(),
      sessions: this.sessions.getState(),
      memory: this.memory.getState(),
      health: this.health.getState(),
      plugins: [...this.plugins.keys()]
    };
  }

  async destroy() {
    await this.stop();
    this.jobs.destroy();
    this.sessions.destroy();
    this.memory.destroy();
    this.health.destroy();
    this.plugins.clear();
    this.removeAllListeners();
  }
}

module.exports = RuntimeOrchestrator;
