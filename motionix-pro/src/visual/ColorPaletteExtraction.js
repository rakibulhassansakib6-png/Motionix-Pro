const crypto = require('crypto');

class ColorPaletteExtraction {
  constructor(opts = {}) {
    this.maxColors = opts.maxPaletteColors || 12;
    this.minColorDistance = opts.minColorDistance || 30;
    this.quantizeLevels = opts.quantizeLevels || 4;
  }

  async extract(imagePath) {
    const pixels = await this._samplePixels(imagePath);
    if (!pixels || pixels.length === 0) return this._emptyPalette();
    const quantized = this._quantize(pixels);
    const palette = this._buildPalette(quantized);
    return {
      palette: palette.slice(0, this.maxColors),
      dominant: palette[0] || null,
      colorCount: palette.length,
      isMonochrome: this._isMonochrome(palette),
      harmony: this._detectHarmony(palette)
    };
  }

  async extractFromUrl(imageUrl) {
    return { palette: [], dominant: null, colorCount: 0, isMonochrome: false, harmony: 'unknown' };
  }

  _quantize(pixels) {
    const level = 256 / this.quantizeLevels;
    const buckets = new Map();
    for (const [r, g, b] of pixels) {
      const qr = Math.floor(r / level) * level;
      const qg = Math.floor(g / level) * level;
      const qb = Math.floor(b / level) * level;
      const key = `${qr},${qg},${qb}`;
      buckets.set(key, (buckets.get(key) || 0) + 1);
    }
    return [...buckets.entries()]
      .map(([key, count]) => {
        const [r, g, b] = key.split(',').map(Number);
        return { r, g, b, count, hex: this._rgbToHex(r, g, b) };
      })
      .sort((a, b) => b.count - a.count);
  }

  _buildPalette(quantized) {
    const palette = [];
    for (const color of quantized) {
      if (palette.length === 0) {
        palette.push(color);
        continue;
      }
      const isDistinct = palette.every(c => this._colorDistance(c, color) >= this.minColorDistance);
      if (isDistinct) palette.push(color);
      if (palette.length >= this.maxColors * 2) break;
    }
    return palette.slice(0, this.maxColors).map(c => ({
      hex: c.hex,
      rgb: [c.r, c.g, c.b],
      weight: c.count,
      name: this._nameColor(c.r, c.g, c.b)
    }));
  }

  async _samplePixels(imagePath) {
    try {
      const sharp = require('sharp');
      const { data, info } = await sharp(imagePath)
        .resize(32, 32, { fit: 'cover' })
        .raw()
        .toBuffer({ resolveWithObject: true });
      const pixels = [];
      for (let i = 0; i < data.length; i += info.channels) {
        pixels.push([data[i], data[i + 1], data[i + 2]]);
      }
      return this._sampleSubset(pixels, 200);
    } catch {
      try {
        const { createCanvas, loadImage } = require('canvas');
        const img = await loadImage(imagePath);
        const canvas = createCanvas(32, 32);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, 32, 32);
        const imageData = ctx.getImageData(0, 0, 32, 32);
        const pixels = [];
        for (let i = 0; i < imageData.data.length; i += 4) {
          pixels.push([imageData.data[i], imageData.data[i + 1], imageData.data[i + 2]]);
        }
        return this._sampleSubset(pixels, 200);
      } catch {
        return null;
      }
    }
  }

  _sampleSubset(pixels, max) {
    if (pixels.length <= max) return pixels;
    const step = Math.floor(pixels.length / max);
    return pixels.filter((_, i) => i % step === 0).slice(0, max);
  }

  _colorDistance(a, b) {
    return Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2);
  }

  _rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(c => Math.round(c).toString(16).padStart(2, '0')).join('');
  }

  _isMonochrome(palette) {
    if (palette.length === 0) return false;
    const grayCount = palette.filter(c => {
      const max = Math.max(c.r, c.g, c.b);
      const min = Math.min(c.r, c.g, c.b);
      return max - min < 20;
    }).length;
    return grayCount / palette.length > 0.7;
  }

  _detectHarmony(palette) {
    if (palette.length < 2) return 'monochromatic';
    const hues = palette.map(c => this._rgbToHue(c.r, c.g, c.b));
    const diffs = [];
    for (let i = 0; i < hues.length; i++) {
      for (let j = i + 1; j < hues.length; j++) {
        let diff = Math.abs(hues[i] - hues[j]);
        diffs.push(Math.min(diff, 360 - diff));
      }
    }
    if (diffs.length === 0) return 'monochromatic';
    const avgDiff = diffs.reduce((s, d) => s + d, 0) / diffs.length;
    if (avgDiff < 30) return 'monochromatic';
    if (avgDiff > 140) return 'complementary';
    return 'analogous';
  }

  _rgbToHue(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    if (max === min) return 0;
    let hue;
    if (max === r) hue = 60 * ((g - b) / (max - min));
    else if (max === g) hue = 60 * (2 + (b - r) / (max - min));
    else hue = 60 * (4 + (r - g) / (max - min));
    return hue < 0 ? hue + 360 : hue;
  }

  _nameColor(r, g, b) {
    const named = [
      { name: 'red', r: 255, g: 0, b: 0 },
      { name: 'orange', r: 255, g: 165, b: 0 },
      { name: 'yellow', r: 255, g: 255, b: 0 },
      { name: 'green', r: 0, g: 128, b: 0 },
      { name: 'blue', r: 0, g: 0, b: 255 },
      { name: 'purple', r: 128, g: 0, b: 128 },
      { name: 'pink', r: 255, g: 192, b: 203 },
      { name: 'brown', r: 165, g: 42, b: 42 },
      { name: 'gray', r: 128, g: 128, b: 128 },
      { name: 'black', r: 0, g: 0, b: 0 },
      { name: 'white', r: 255, g: 255, b: 255 },
      { name: 'teal', r: 0, g: 128, b: 128 }
    ];
    let closest = named[0];
    let minDist = Infinity;
    for (const n of named) {
      const dist = this._colorDistance(n, { r, g, b });
      if (dist < minDist) { minDist = dist; closest = n; }
    }
    return closest.name;
  }

  _emptyPalette() {
    return { palette: [], dominant: null, colorCount: 0, isMonochrome: false, harmony: 'unknown' };
  }

  getState() {
    return { maxColors: this.maxColors, quantizeLevels: this.quantizeLevels };
  }
}

module.exports = ColorPaletteExtraction;
