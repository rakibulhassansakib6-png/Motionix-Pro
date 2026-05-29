class ReferenceNormalizer {
  constructor(opts = {}) {
    this.maxTags = opts.maxTags || 30;
    this.maxDescriptionLength = opts.maxDescriptionLength || 2000;
    this.stats = { normalized: 0, skipped: 0 };
  }

  normalize(base, metadata) {
    this.stats.normalized++;
    return {
      id: this._normalizeId(base, metadata),
      source: base.source,
      externalId: String(base.id || base.externalId || ''),
      title: this._sanitize(base.title, 300),
      description: this._sanitize(base.description, this.maxDescriptionLength),
      url: base.url || '',
      author: this._normalizeAuthor(base.author),
      images: this._normalizeImages(base.images),
      tags: this._normalizeTags(base.tags, metadata),
      styles: this._normalizeStyles(metadata),
      colors: this._normalizeColors(metadata),
      stats: base.stats || { likes: 0, comments: 0, views: 0, shares: 0, saves: 0 },
      engagement: base.engagement || { score: 0, likes: 0, comments: 0, views: 0 },
      provider: base.source,
      providerSpecific: this._extractProviderSpecific(base, metadata),
      fetchedAt: base.fetchedAt || new Date().toISOString(),
      publishedAt: base.createdAt || metadata.publishedOn || metadata.publishedAt || null
    };
  }

  _normalizeId(base, metadata) {
    if (base.id) return `${base.source}:${base.id}`;
    if (base.url) return `${base.source}:${Buffer.from(base.url).toString('base64url').slice(0, 32)}`;
    return `${base.source}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
  }

  _sanitize(text, maxLen) {
    if (!text) return '';
    return String(text).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').trim().slice(0, maxLen);
  }

  _normalizeAuthor(author) {
    if (!author) return null;
    if (typeof author === 'string') return { name: author, url: null };
    return {
      name: author.display_name || author.name || author.username || author.login || 'Unknown',
      url: author.url || author.profile_url || author.html_url || author.link || null,
      avatarUrl: author.avatar_url || author.avatar || author.profile_image || null
    };
  }

  _normalizeImages(images) {
    if (!Array.isArray(images)) return [];
    return images.slice(0, 20).map(img => {
      if (typeof img === 'string') return { url: img, width: null, height: null };
      return {
        url: img.url || img.src || img.original || img.display || img.normal || img.hidpi || '',
        width: img.width || null,
        height: img.height || null,
        alt: img.alt || ''
      };
    }).filter(img => img.url);
  }

  _normalizeTags(tags, metadata) {
    const unique = new Set();
    if (Array.isArray(tags)) {
      tags.forEach(t => { if (t) unique.add(String(t).toLowerCase().trim()); });
    }
    if (metadata.hashtags) {
      metadata.hashtags.forEach(t => unique.add(String(t).replace('#', '').toLowerCase().trim()));
    }
    if (metadata.fields) {
      metadata.fields.forEach(f => unique.add(String(f).toLowerCase().trim()));
    }
    if (metadata.tools) {
      metadata.tools.forEach(t => unique.add(`tool:${String(t).toLowerCase().trim()}`));
    }
    return [...unique].slice(0, this.maxTags);
  }

  _normalizeStyles(metadata) {
    const styles = new Set();
    if (metadata.styles) metadata.styles.forEach(s => styles.add(s));
    if (metadata.creativeField) styles.add(metadata.creativeField);
    if (metadata.shotType) styles.add(metadata.shotType);
    if (metadata.pinType) styles.add(metadata.pinType);
    return [...styles];
  }

  _normalizeColors(metadata) {
    return (metadata.colors || []).slice(0, 10);
  }

  _extractProviderSpecific(base, metadata) {
    const specific = {};
    if (base.source === 'pinterest') {
      specific.board = metadata.board;
      specific.pinType = metadata.pinType;
      specific.dominantColor = metadata.dominantColor;
      specific.isVideo = metadata.isVideo;
    } else if (base.source === 'behance') {
      specific.fields = metadata.fields;
      specific.tools = metadata.tools;
      specific.styles = metadata.styles;
      specific.imageModuleCount = metadata.modules;
    } else if (base.source === 'dribbble') {
      specific.shotType = metadata.shotType;
      specific.animated = metadata.animated;
      specific.attachments = metadata.attachments;
      specific.team = metadata.team;
    }
    return Object.keys(specific).length > 0 ? specific : undefined;
  }

  validate(normalized) {
    const errors = [];
    if (!normalized.id) errors.push('Missing id');
    if (!normalized.source) errors.push('Missing source');
    if (!normalized.url && !normalized.externalId) errors.push('Missing url or externalId');
    return { valid: errors.length === 0, errors };
  }

  getStats() {
    return { ...this.stats };
  }
}

module.exports = ReferenceNormalizer;
