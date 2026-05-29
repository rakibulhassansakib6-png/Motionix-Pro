class MotionStylePreparationLayer {
  constructor(opts = {}) {
    this.motionSignals = { animated: 0, video: 0, interactive: 0, static: 0 };
    this.providerMotion = new Map();
  }

  record(ref) {
    const isAnimated = ref.metadata?.animated || ref.metadata?.isVideo || false;
    const provider = ref.source || 'unknown';
    if (isAnimated) {
      this.motionSignals.animated++;
      this._recordProvider(provider, 'animated');
    } else {
      this.motionSignals.static++;
      this._recordProvider(provider, 'static');
    }
    return { isAnimated, motionType: isAnimated ? 'animated' : 'static' };
  }

  prepare(ref) {
    const provider = ref.source || 'unknown';
    const animated = !!(ref.metadata?.animated || ref.providerSpecific?.animated || ref.metadata?.isVideo);
    const videoUrls = ref.metadata?.videoUrls || ref.providerSpecific?.videoUrls || [];
    return {
      id: ref.id,
      source: provider,
      motionType: animated ? 'animated' : 'static',
      animated,
      videoCount: videoUrls.length,
      hasVideo: videoUrls.length > 0,
      providerMotionProbability: this._providerMotionProb(provider),
      globalMotionTrend: this.motionSignals.animated / Math.max(1, this.motionSignals.animated + this.motionSignals.static)
    };
  }

  getMotionDistribution() {
    const total = this.motionSignals.animated + this.motionSignals.static;
    return {
      animated: this.motionSignals.animated,
      static: this.motionSignals.static,
      animatedRatio: total > 0 ? this.motionSignals.animated / total : 0,
      providers: Object.fromEntries(this.providerMotion)
    };
  }

  _recordProvider(provider, type) {
    if (!this.providerMotion.has(provider)) this.providerMotion.set(provider, { animated: 0, static: 0 });
    const pm = this.providerMotion.get(provider);
    pm[type] = (pm[type] || 0) + 1;
  }

  _providerMotionProb(provider) {
    const pm = this.providerMotion.get(provider);
    if (!pm) return 0;
    const total = pm.animated + pm.static;
    return total > 0 ? pm.animated / total : 0;
  }

  getState() {
    return {
      motionSignals: { ...this.motionSignals },
      distribution: this.getMotionDistribution()
    };
  }
}

module.exports = MotionStylePreparationLayer;
