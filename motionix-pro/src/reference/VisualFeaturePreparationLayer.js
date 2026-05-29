const crypto = require('crypto');

class VisualFeaturePreparationLayer {
  constructor(opts = {}) {
    this.maxImages = opts.maxImagesPerRef || 5;
    this.maxDimension = opts.maxDimension || 512;
    this.extractDominant = opts.extractDominant !== false;
    this.hooks = [];
  }

  registerHook(name, fn) {
    this.hooks.push({ name, fn });
  }

  async prepare(ref) {
    const images = (ref.images || []).slice(0, this.maxImages);
    const prepared = {
      id: ref.id,
      source: ref.source,
      imageCount: images.length,
      images: images.map(img => this._prepareImage(img)),
      aspectRatio: this._estimateAspectRatio(images),
      hasImages: images.length > 0,
      dominantColors: this._extractDominantColors(ref),
      signatures: images.map(img => this._imageSignature(img))
    };
    for (const hook of this.hooks) {
      try { await hook.fn(prepared, ref); } catch {}
    }
    return prepared;
  }

  async prepareBatch(refs) {
    const results = [];
    for (let i = 0; i < refs.length; i++) {
      results.push(await this.prepare(refs[i]));
      if (i % 20 === 19) await new Promise(r => setImmediate(r));
    }
    return results;
  }

  _prepareImage(img) {
    return {
      url: img.url || '',
      width: this._clampDimension(img.width),
      height: this._clampDimension(img.height),
      aspectRatio: img.width && img.height ? (img.width / img.height) : null,
      isWide: img.width && img.height ? (img.width / img.height) > 1.5 : false,
      isTall: img.width && img.height ? (img.height / img.width) > 1.5 : false
    };
  }

  _clampDimension(val) {
    if (!val) return null;
    const num = parseInt(val, 10);
    if (isNaN(num)) return null;
    return Math.min(num, 4096);
  }

  _estimateAspectRatio(images) {
    const valid = images.filter(i => i.width && i.height);
    if (valid.length === 0) return null;
    const avg = valid.reduce((sum, i) => sum + i.width / i.height, 0) / valid.length;
    return Math.round(avg * 100) / 100;
  }

  _extractDominantColors(ref) {
    const meta = ref.metadata || ref.providerSpecific || {};
    const raw = meta.dominantColor || meta.dominant_colors || ref.colors || [];
    if (typeof raw === 'string') return [{ hex: raw, weight: 1 }];
    if (Array.isArray(raw)) return raw.slice(0, 8).map(c => ({
      hex: c.hex || c.color || c.value || String(c),
      weight: c.weight || c.score || c.frequency || 1
    }));
    return [];
  }

  _imageSignature(img) {
    const url = img.url || '';
    const dims = `${img.width || ''}x${img.height || ''}`;
    return crypto.createHash('md5').update(`${url}|${dims}`).digest('hex').slice(0, 12);
  }

  imageUrlFingerprint(url) {
    if (!url) return '';
    const normalized = url.replace(/^https?:\/\//, '').replace(/\/$/, '').toLowerCase();
    return crypto.createHash('sha256').update(normalized).digest('hex').slice(0, 16);
  }

  async destroy() {
    this.hooks = [];
  }
}

module.exports = VisualFeaturePreparationLayer;
