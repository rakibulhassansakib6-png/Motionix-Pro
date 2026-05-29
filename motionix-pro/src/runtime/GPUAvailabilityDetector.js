const EventEmitter = require('events');

class GPUAvailabilityDetector extends EventEmitter {
  constructor(opts = {}) {
    super();
    this.detected = false;
    this.backend = null;
    this.vendor = null;
    this.tier = null;
    this._checked = false;
  }

  async detect() {
    if (this._checked) return this.detected;
    this._checked = true;
    try {
      const sharp = require('sharp');
      const simd = sharp.simd();
      const cache = sharp.cache();
      this.detected = true;
      this.backend = simd ? 'sharp-simd' : 'sharp';
      this.tier = 'cpu-optimized';
      this.emit('gpu:detected', { backend: this.backend, tier: this.tier });
    } catch {}
    try {
      const tf = require('@tensorflow/tfjs-node');
      const backend = tf.getBackend();
      this.detected = true;
      this.backend = backend;
      this.tier = backend === 'tensorflow' ? 'gpu-available' : 'cpu-fallback';
      this.vendor = process.platform;
      this.emit('gpu:detected', { backend: this.backend, tier: this.tier });
    } catch {}
    return this.detected;
  }

  isAvailable() {
    return this.detected;
  }

  getCapabilities() {
    return { available: this.detected, backend: this.backend, tier: this.tier, vendor: this.vendor, supportsGPU: this.tier === 'gpu-available' || this.tier === 'webgl' };
  }

  getState() {
    return { detected: this.detected, backend: this.backend, tier: this.tier };
  }

  destroy() {
    this.removeAllListeners();
  }
}

module.exports = GPUAvailabilityDetector;
