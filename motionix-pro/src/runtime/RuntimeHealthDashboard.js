const EventEmitter = require('events');

class RuntimeHealthDashboard extends EventEmitter {
  constructor(opts = {}) {
    super();
    this.metrics = { uptime: 0, memoryUsage: [], activeJobs: 0, queueDepth: 0, errorRate: 0, lastHealthCheck: Date.now(), status: 'healthy' };
    this.alerts = [];
    this.maxAlerts = opts.maxAlerts || 100;
    this.errorCount = 0;
    this.totalOps = 0;
  }

  async initialize() {
    this.metrics.uptime = 0;
    this.emit('dashboard:ready');
  }

  recordOperation(type) {
    this.totalOps++;
    this.metrics.lastHealthCheck = Date.now();
  }

  recordError(type) {
    this.errorCount++;
    this.metrics.lastHealthCheck = Date.now();
    this._addAlert({ severity: 'error', type, time: Date.now() });
    this._updateStatus();
  }

  recordAlert(severity, message) {
    this._addAlert({ severity, message, time: Date.now() });
    this._updateStatus();
  }

  updateMetrics(data = {}) {
    Object.assign(this.metrics, data);
    this.metrics.uptime = this.metrics.uptime || 0;
    this._updateStatus();
  }

  getHealth() {
    const heapMB = Math.round(process.memoryUsage().heapUsed / 1024 / 1024);
    const errorRate = this.totalOps > 0 ? this.errorCount / this.totalOps : 0;
    return {
      status: this.metrics.status,
      uptime: this.metrics.uptime || (Date.now() - this.metrics.lastHealthCheck) / 1000,
      heapMB,
      totalOps: this.totalOps,
      errorRate: Math.round(errorRate * 1000) / 1000,
      activeJobs: this.metrics.activeJobs,
      queueDepth: this.metrics.queueDepth,
      memoryUsage: this.metrics.memoryUsage.slice(-10),
      lastCheck: this.metrics.lastHealthCheck
    };
  }

  getAlerts(severity) {
    if (severity) return this.alerts.filter(a => a.severity === severity);
    return this.alerts;
  }

  _addAlert(alert) {
    this.alerts.push(alert);
    if (this.alerts.length > this.maxAlerts) this.alerts.shift();
    this.emit('alert', alert);
  }

  _updateStatus() {
    const recent = this.alerts.slice(-20);
    const errorCount = recent.filter(a => a.severity === 'error' || a.severity === 'critical').length;
    if (errorCount > 5) this.metrics.status = 'critical';
    else if (errorCount > 2) this.metrics.status = 'degraded';
    else this.metrics.status = 'healthy';
  }

  getState() {
    return { ...this.getHealth(), alerts: this.alerts.length, status: this.metrics.status };
  }

  destroy() {
    this.alerts = [];
    this.removeAllListeners();
  }
}

module.exports = RuntimeHealthDashboard;
