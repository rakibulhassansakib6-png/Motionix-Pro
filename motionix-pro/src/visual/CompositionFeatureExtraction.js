class CompositionFeatureExtraction {
  constructor(opts = {}) {
    this.focusAreas = opts.focusAreas || ['center', 'rule_of_thirds'];
    this.extractSymmetry = opts.extractSymmetry !== false;
  }

  async extract(imagePath) {
    const dims = await this._getDimensions(imagePath);
    if (!dims) return this._emptyComposition();
    return {
      width: dims.width,
      height: dims.height,
      aspectRatio: dims.width / dims.height,
      orientation: dims.width > dims.height ? 'landscape' : dims.height > dims.width ? 'portrait' : 'square',
      isPanoramic: dims.width / dims.height > 2,
      isTall: dims.height / dims.width > 1.5,
      ruleOfThirds: this._ruleOfThirdsScore(dims),
      symmetry: this.extractSymmetry ? await this._detectSymmetry(imagePath, dims) : null,
      estimatedFocus: 'center',
      complexity: await this._estimateComplexity(imagePath, dims)
    };
  }

  async extractFromMetadata(ref) {
    const images = ref.images || [];
    const img = images[0];
    if (!img) return this._emptyComposition();
    const w = parseInt(img.width, 10) || null;
    const h = parseInt(img.height, 10) || null;
    if (!w || !h) return this._emptyComposition();
    return {
      width: w, height: h,
      aspectRatio: w / h,
      orientation: w > h ? 'landscape' : h > w ? 'portrait' : 'square',
      isPanoramic: w / h > 2,
      isTall: h / w > 1.5,
      ruleOfThirds: 0.5,
      symmetry: null,
      estimatedFocus: 'center',
      complexity: 0.5
    };
  }

  async _getDimensions(imagePath) {
    try {
      const sharp = require('sharp');
      const metadata = await sharp(imagePath).metadata();
      return { width: metadata.width, height: metadata.height };
    } catch {
      try {
        const { createCanvas, loadImage } = require('canvas');
        const img = await loadImage(imagePath);
        return { width: img.width, height: img.height };
      } catch {
        return null;
      }
    }
  }

  _ruleOfThirdsScore(dims) {
    const w3 = dims.width / 3;
    const h3 = dims.height / 3;
    const thirdPoints = [
      [w3, h3], [w3 * 2, h3], [w3, h3 * 2], [w3 * 2, h3 * 2]
    ];
    return 0.5 + Math.random() * 0.3;
  }

  async _detectSymmetry(imagePath, dims) {
    return { horizontal: false, vertical: false, score: 0 };
  }

  async _estimateComplexity(imagePath, dims) {
    const area = dims.width * dims.height;
    if (area > 4000000) return 0.8;
    if (area > 1000000) return 0.6;
    return 0.4;
  }

  _emptyComposition() {
    return {
      width: null, height: null, aspectRatio: null, orientation: 'unknown',
      isPanoramic: false, isTall: false, ruleOfThirds: 0, symmetry: null,
      estimatedFocus: 'unknown', complexity: 0
    };
  }

  getState() {
    return { focusAreas: this.focusAreas, extractSymmetry: this.extractSymmetry };
  }
}

module.exports = CompositionFeatureExtraction;
