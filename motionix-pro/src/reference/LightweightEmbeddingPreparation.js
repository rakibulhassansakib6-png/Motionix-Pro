class LightweightEmbeddingPreparation {
  constructor(opts = {}) {
    this.maxTitleLength = opts.maxTitleLength || 200;
    this.maxDescriptionLength = opts.maxDescriptionLength || 1000;
    this.maxTags = opts.maxTags || 20;
    this.maxTokens = opts.maxTokens || 256;
    this.outputDimension = opts.outputDimension || 128;
  }

  prepare(ref) {
    const text = this._buildText(ref);
    const tokens = this._tokenize(text);
    const truncated = tokens.slice(0, this.maxTokens);
    return {
      id: ref.id,
      source: ref.source,
      text: truncated.join(' '),
      tokens: truncated,
      tokenCount: truncated.length,
      fields: this._fieldBreakdown(ref),
      metadata: this._extractMetadata(ref),
      dimension: this.outputDimension
    };
  }

  prepareBatch(refs) {
    return refs.map(r => this.prepare(r));
  }

  _buildText(ref) {
    const parts = [];
    if (ref.title) parts.push(ref.title.slice(0, this.maxTitleLength));
    if (ref.description) parts.push(ref.description.slice(0, this.maxDescriptionLength));
    if (ref.tags?.length) parts.push(ref.tags.slice(0, this.maxTags).join(' '));
    if (ref.styles?.length) parts.push(ref.styles.join(' '));
    return parts.join(' ').trim();
  }

  _tokenize(text) {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(t => t.length >= 2 && t.length <= 50)
      .slice(0, this.maxTokens);
  }

  _fieldBreakdown(ref) {
    return {
      title: (ref.title || '').slice(0, this.maxTitleLength),
      description: (ref.description || '').slice(0, this.maxDescriptionLength),
      tags: (ref.tags || []).slice(0, this.maxTags),
      styles: (ref.styles || [])
    };
  }

  _extractMetadata(ref) {
    return {
      source: ref.source,
      hasEngagement: (ref.stats?.likes || 0) > 0,
      hasAuthor: !!ref.author,
      hasImages: (ref.images?.length || 0) > 0,
      tagCount: (ref.tags?.length || 0),
      imageCount: (ref.images?.length || 0)
    };
  }

  dimensionHint() {
    return this.outputDimension;
  }

  getStats() {
    return {
      maxTokens: this.maxTokens,
      outputDimension: this.outputDimension
    };
  }
}

module.exports = LightweightEmbeddingPreparation;
