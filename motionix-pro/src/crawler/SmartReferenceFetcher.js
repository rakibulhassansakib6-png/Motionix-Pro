const ProviderHealthTracker = require('../adapters/ProviderHealthTracker');
const AdaptiveRetryManager = require('../queue/AdaptiveRetryManager');
const ReferenceFingerprintSystem = require('../reference/ReferenceFingerprintSystem');

class SmartReferenceFetcher {
  constructor(opts = {}) {
    this.health = new ProviderHealthTracker(opts);
    this.retry = new AdaptiveRetryManager(opts);
    this.fingerprint = new ReferenceFingerprintSystem(opts);
    this.providers = new Map();
    this.defaultTimeout = opts.fetchTimeout || 30000;
  }

  registerProvider(name, adapter) {
    this.providers.set(name, adapter);
    this.health.register(name);
  }

  async fetchPage(session) {
    const adapter = this.providers.get(session.provider);
    if (!adapter) throw new Error(`No adapter for ${session.provider}`);
    if (!this.health.isHealthy(session.provider)) {
      const cooldown = this.health.getCooldown(session.provider);
      throw new Error(`Provider ${session.provider} in cooldown for ${cooldown}ms`);
    }
    return this.retry.withRetry(session.provider, async () => {
      const start = Date.now();
      try {
        const page = await adapter.fetch({ query: session.query, cursor: session.cursor });
        const duration = Date.now() - start;
        this.health.recordSuccess(session.provider, duration);
        return page;
      } catch (err) {
        this.health.recordError(session.provider);
        throw err;
      }
    });
  }

  normalize(raw, source) {
    const adapter = this.providers.get(source);
    if (adapter && adapter.toNormalized) {
      return adapter.toNormalized(raw);
    }
    const schema = require('../reference/UnifiedReferenceSchema');
    return schema.normalize(raw, source);
  }

  async prefetch(url, provider) {
    const adapter = this.providers.get(provider);
    if (!adapter) return null;
    try {
      return await adapter.fetch({ url });
    } catch {
      return null;
    }
  }

  getState() {
    const providerState = {};
    for (const [name] of this.providers) {
      providerState[name] = {
        healthy: this.health.isHealthy(name),
        cooldown: this.health.getCooldown(name)
      };
    }
    return {
      providers: providerState,
      health: this.health.getState(),
      retry: this.retry.getState()
    };
  }
}

module.exports = SmartReferenceFetcher;
