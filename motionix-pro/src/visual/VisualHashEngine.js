const crypto = require('crypto');
const fs = require('fs');

class VisualHashEngine {
  constructor(opts = {}) {
    this.hashSize = opts.hashSize || 8;
    this.medianThreshold = opts.medianThreshold || 0.5;
    this.dHashSize = opts.dHashSize || 8;
  }

  async averageHash(imagePath) {
    if (!fs.existsSync(imagePath)) return null;
    const pixels = await this._readPixels(imagePath, this.hashSize, this.hashSize);
    if (!pixels) return null;
    const avg = pixels.reduce((s, v) => s + v, 0) / pixels.length;
    const hash = pixels.map(v => v >= avg ? '1' : '0').join('');
    return this._toHex(hash);
  }

  async differenceHash(imagePath) {
    if (!fs.existsSync(imagePath)) return null;
    const size = this.dHashSize + 1;
    const pixels = await this._readPixels(imagePath, size, this.dHashSize);
    if (!pixels) return null;
    const hash = [];
    for (let row = 0; row < this.dHashSize; row++) {
      for (let col = 0; col < this.dHashSize; col++) {
        const left = pixels[row * size + col];
        const right = pixels[row * size + col + 1];
        hash.push(left >= right ? '1' : '0');
      }
    }
    return this._toHex(hash.join(''));
  }

  async perceptualHash(imagePath) {
    return this.differenceHash(imagePath);
  }

  hammingDistance(a, b) {
    if (a.length !== b.length) return -1;
    const aBin = this._hexToBin(a);
    const bBin = this._hexToBin(b);
    let dist = 0;
    for (let i = 0; i < aBin.length; i++) {
      if (aBin[i] !== bBin[i]) dist++;
    }
    return dist;
  }

  similarity(a, b) {
    const dist = this.hammingDistance(a, b);
    if (dist < 0) return 0;
    const maxDist = Math.max(a.length, b.length) * 4;
    return 1 - dist / maxDist;
  }

  areDuplicates(hashA, hashB, threshold = 10) {
    const dist = this.hammingDistance(hashA, hashB);
    return dist >= 0 && dist <= threshold;
  }

  composeHash(imagePath) {
    return {
      ahash: null,
      dhash: null,
      phash: null,
      contentMD5: null
    };
  }

  async computeAll(imagePath) {
    const ahash = await this.averageHash(imagePath);
    const dhash = await this.differenceHash(imagePath);
    const contentMD5 = this._contentHash(imagePath);
    return { ahash, dhash, phash: dhash, contentMD5 };
  }

  hashToFingerprint(hash) {
    return crypto.createHash('md5').update(hash || '').digest('hex');
  }

  _toHex(binStr) {
    const hex = [];
    for (let i = 0; i < binStr.length; i += 4) {
      const nibble = binStr.slice(i, i + 4);
      hex.push(parseInt(nibble.padEnd(4, '0'), 2).toString(16));
    }
    return hex.join('');
  }

  _hexToBin(hex) {
    return hex.split('').map(c => parseInt(c, 16).toString(2).padStart(4, '0')).join('');
  }

  _contentHash(imagePath) {
    try {
      const fd = fs.openSync(imagePath, 'r');
      const buffer = Buffer.alloc(4096);
      fs.readSync(fd, buffer, 0, 4096, 0);
      fs.closeSync(fd);
      return crypto.createHash('md5').update(buffer).digest('hex');
    } catch {
      return null;
    }
  }

  async _readPixels(imagePath, width, height) {
    try {
      const sharp = require('sharp');
      const { data } = await sharp(imagePath)
        .resize(width, height, { fit: 'fill' })
        .grayscale()
        .raw()
        .toBuffer({ resolveWithObject: true });
      return [...data];
    } catch {
      try {
        const { createCanvas, loadImage } = require('canvas');
        const img = await loadImage(imagePath);
        const canvas = createCanvas(width, height);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const imageData = ctx.getImageData(0, 0, width, height);
        const pixels = [];
        for (let i = 0; i < imageData.data.length; i += 4) {
          pixels.push(0.299 * imageData.data[i] + 0.587 * imageData.data[i + 1] + 0.114 * imageData.data[i + 2]);
        }
        return pixels;
      } catch {
        return null;
      }
    }
  }

  getState() {
    return {
      hashSize: this.hashSize,
      dHashSize: this.dHashSize,
      methods: ['ahash', 'dhash', 'phash']
    };
  }
}

module.exports = VisualHashEngine;
