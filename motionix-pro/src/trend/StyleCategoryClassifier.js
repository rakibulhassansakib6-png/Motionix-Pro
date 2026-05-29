class StyleCategoryClassifier {
  constructor(opts = {}) {
    this.categories = new Map();
    this.defaultCategory = opts.defaultCategory || 'uncategorized';
    this.categories.set('minimal', { name: 'Minimal', keywords: ['minimal', 'clean', 'simple', 'whitespace', 'bare', 'subtle'] });
    this.categories.set('modern', { name: 'Modern', keywords: ['modern', 'contemporary', 'sleek', 'current', 'trendy'] });
    this.categories.set('vintage', { name: 'Vintage', keywords: ['vintage', 'retro', 'classic', 'old-school', 'nostalgic', 'antique'] });
    this.categories.set('bold', { name: 'Bold', keywords: ['bold', 'vibrant', 'bright', 'loud', 'striking', 'dramatic'] });
    this.categories.set('organic', { name: 'Organic', keywords: ['organic', 'natural', 'earthy', 'rustic', 'botanical', 'handmade'] });
    this.categories.set('geometric', { name: 'Geometric', keywords: ['geometric', 'abstract', 'pattern', 'grid', 'symmetry', 'structured'] });
    this.categories.set('dark', { name: 'Dark', keywords: ['dark', 'noir', 'gothic', 'shadow', 'moody', 'black'] });
    this.categories.set('playful', { name: 'Playful', keywords: ['playful', 'fun', 'whimsical', 'colorful', 'cheerful', 'quirky'] });
    this.categories.set('luxury', { name: 'Luxury', keywords: ['luxury', 'elegant', 'premium', 'sophisticated', 'high-end', 'gold'] });
    this.categories.set('industrial', { name: 'Industrial', keywords: ['industrial', 'raw', 'urban', 'brutalist', 'concrete', 'warehouse'] });
  }

  classify(tags, styles, colors) {
    const textFeatures = [
      ...(tags || []).map(t => t.toLowerCase()),
      ...(styles || []).map(s => s.toLowerCase())
    ];
    const scores = new Map();
    for (const [, cat] of this.categories) {
      let score = 0;
      for (const kw of cat.keywords) {
        if (textFeatures.includes(kw)) score += 3;
        if (textFeatures.some(f => f.includes(kw))) score += 1;
      }
      if (score > 0) scores.set(cat.name, score);
    }
    if (scores.size === 0) return { primary: this.defaultCategory, scores: [[this.defaultCategory, 0]] };
    const sorted = [...scores.entries()].sort((a, b) => b[1] - a[1]);
    return { primary: sorted[0][0], scores: sorted.slice(0, 3) };
  }

  classifyBatch(refs) {
    return refs.map(r => ({ id: r.id, ...this.classify(r.tags, r.styles, r.colors) }));
  }

  addCategory(name, keywords) {
    this.categories.set(name.toLowerCase(), { name, keywords: keywords.map(k => k.toLowerCase()) });
  }

  getCategory(name) {
    return this.categories.get(name.toLowerCase()) || null;
  }

  getCategories() {
    return [...this.categories.values()].map(c => c.name);
  }

  getState() {
    return { categories: this.categories.size };
  }
}

module.exports = StyleCategoryClassifier;
