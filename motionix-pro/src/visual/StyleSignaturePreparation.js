const crypto = require('crypto');

class StyleSignaturePreparation {
  constructor(opts = {}) {
    this.signatureFields = [
      'tags', 'styles', 'colors', 'composition', 'aspectRatio',
      'imageCount', 'isMonochrome', 'colorHarmony', 'dominantColor'
    ];
  }

  prepare(ref, visualFeatures = {}) {
    const components = [];
    if (ref.tags?.length) components.push(ref.tags.slice(0, 10).sort().join(','));
    if (ref.styles?.length) components.push(`style:${ref.styles.slice(0, 5).sort().join(',')}`);
    if (visualFeatures.dominantColor) components.push(`dc:${visualFeatures.dominantColor.hex}`);
    if (visualFeatures.isMonochrome) components.push('monochrome');
    if (visualFeatures.harmony) components.push(`harmony:${visualFeatures.harmony}`);
    if (visualFeatures.aspectRatio) components.push(`ar:${visualFeatures.aspectRatio.toFixed(2)}`);
    if (visualFeatures.colorCount) components.push(`cc:${visualFeatures.colorCount}`);
    if (ref.colors?.length) {
      const colorHexes = ref.colors.slice(0, 5).map(c => c.hex || c).join(',');
      components.push(`colors:${colorHexes}`);
    }
    const raw = components.join('|');
    const signature = crypto.createHash('sha256').update(raw).digest('hex').slice(0, 24);
    return {
      id: ref.id,
      source: ref.source,
      signature,
      raw,
      components: components.length,
      vectorHint: this._vectorHint(components)
    };
  }

  prepareBatch(refs, visualFeatures) {
    return refs.map((r, i) => this.prepare(r, visualFeatures?.[i]));
  }

  _vectorHint(components) {
    let hint = 0;
    for (const c of components) {
      hint += c.length;
    }
    return hint;
  }

  compare(sigA, sigB) {
    if (sigA.signature === sigB.signature) return 1;
    const aParts = sigA.raw.split('|');
    const bParts = sigB.raw.split('|');
    let matches = 0;
    for (const a of aParts) {
      if (bParts.some(b => b.startsWith(a.split(':')[0]) && b === a)) matches++;
    }
    const union = new Set([...aParts, ...bParts]).size;
    return union === 0 ? 0 : matches / union;
  }

  findSimilar(target, candidates, threshold = 0.3) {
    const targetSig = typeof target === 'string' ? { signature: target, raw: '' } : target;
    return candidates
      .map(c => ({ ref: c, similarity: this.compare(targetSig, c) }))
      .filter(r => r.similarity >= threshold)
      .sort((a, b) => b.similarity - a.similarity);
  }

  signatureToVector(signature) {
    const bytes = [];
    for (let i = 0; i < signature.length; i += 2) {
      bytes.push(parseInt(signature.slice(i, i + 2), 16) / 255);
    }
    return bytes;
  }

  getState() {
    return {
      signatureFields: this.signatureFields,
      signatureLength: 24
    };
  }
}

module.exports = StyleSignaturePreparation;
