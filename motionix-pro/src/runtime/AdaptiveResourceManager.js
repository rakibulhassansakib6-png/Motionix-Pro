class AdaptiveResourceManager {
  constructor(opts = {}) {
    this.maxMemoryMB = opts.maxMemoryMB || 512;
    this.maxConcurrency = opts.maxConcurrency || 4;
    this.maxImageCache = opts.maxImageCache || 200;
    this.throttleThreshold = opts.throttleThreshold || 0.8;
    this.currentLoad = 0;
  }

  adapt(context = {}) {
    const load = this._estimateLoad(context);
    this.currentLoad = load;
    return {
      concurrency: load > 0.8 ? Math.max(1, Math.floor(this.maxConcurrency * (1 - load) * 5)) : this.maxConcurrency,
      imageCacheLimit: load > 0.8 ? Math.floor(this.maxImageCache * 0.3) : this.maxImageCache,
      throttleEnabled: load > this.throttleThreshold,
      batchSize: load > 0.8 ? 10 : load > 0.5 ? 25 : 50,
      priority: load > 0.8 ? 'critical' : 'normal'
    };
  }

  _estimateLoad(context) {
    const memUsage = process.memoryUsage();
    const heapUsedMB = memUsage.heapUsed / 1024 / 1024;
    const heapLoad = heapUsedMB / this.maxMemoryMB;
    const activeOps = (context.activeJobs || 0) / (context.maxJobs || this.maxConcurrency);
    const cpuLoad = context.cpuUsage || 0;
    return Math.min(1, Math.max(0, heapLoad * 0.5 + activeOps * 0.3 + cpuLoad * 0.2));
  }

  getState() {
    return {
      maxMemoryMB: this.maxMemoryMB,
      maxConcurrency: this.maxConcurrency,
      currentLoad: this.currentLoad,
      throttleThreshold: this.throttleThreshold
    };
  }
}

module.exports = AdaptiveResourceManager;
