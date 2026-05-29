const EventEmitter = require('events');
const fs = require('fs');
const path = require('path');

class ErrorRecoveryCoordinator extends EventEmitter {
  constructor(opts = {}) {
    super();
    this.basePath = opts.recoveryPath || './data/recovery';
    this.recoveryStrategies = new Map();
    this.maxRetries = opts.maxRecoveryRetries || 3;
    this.failedAttempts = new Map();
  }

  async initialize() {
    if (!fs.existsSync(this.basePath)) fs.mkdirSync(this.basePath, { recursive: true });
  }

  registerStrategy(errorType, handler) {
    this.recoveryStrategies.set(errorType, handler);
  }

  async recover(error, context = {}) {
    const errorKey = error.code || error.name || error.message || 'unknown';
    const strategy = this.recoveryStrategies.get(errorKey) || this.recoveryStrategies.get('default');
    const attempts = this.failedAttempts.get(errorKey) || 0;
    if (attempts >= this.maxRetries) {
      this.emit('recovery:exhausted', { error: errorKey, attempts });
      return { recovered: false, exhausted: true, error: errorKey };
    }
    this.emit('recovery:attempt', { error: errorKey, attempt: attempts + 1 });
    if (strategy) {
      try {
        const result = await strategy(error, context);
        this.failedAttempts.set(errorKey, 0);
        this.emit('recovery:success', { error: errorKey });
        return { recovered: true, result };
      } catch {
        this.failedAttempts.set(errorKey, attempts + 1);
        this.emit('recovery:failed', { error: errorKey, attempt: attempts + 1 });
        return { recovered: false, retryable: attempts + 1 < this.maxRetries };
      }
    }
    this.failedAttempts.set(errorKey, attempts + 1);
    this.emit('recovery:no_strategy', { error: errorKey });
    return { recovered: false, retryable: false, reason: 'no_strategy' };
  }

  registerDefaults() {
    this.registerStrategy('default', async (err) => ({ action: 'logged', error: err.message }));
    this.registerStrategy('ETIMEDOUT', async () => ({ action: 'retry_with_backoff' }));
    this.registerStrategy('ECONNRESET', async () => ({ action: 'retry_with_backoff' }));
    this.registerStrategy('ENOENT', async (err, ctx) => {
      const dir = path.dirname(err.path || '');
      if (dir) { fs.mkdirSync(dir, { recursive: true }); return { action: 'created_directory' }; }
      return { action: 'skipped' };
    });
    this.registerStrategy('EEXIST', async () => ({ action: 'ignored' }));
  }

  getState() {
    return { strategies: this.recoveryStrategies.size, failedAttempts: [...this.failedAttempts.entries()] };
  }

  destroy() {
    this.recoveryStrategies.clear();
    this.failedAttempts.clear();
    this.removeAllListeners();
  }
}

module.exports = ErrorRecoveryCoordinator;
