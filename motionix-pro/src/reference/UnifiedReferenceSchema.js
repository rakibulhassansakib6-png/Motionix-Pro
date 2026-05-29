class UnifiedReferenceSchema {
  static normalize(raw, source) {
    return {
      id: this.generateId(raw, source),
      source,
      externalId: raw.id || raw.externalId || '',
      title: this.sanitize(raw.title || raw.name || ''),
      description: this.sanitize(raw.description || raw.caption || ''),
      url: raw.url || raw.link || raw.permalink || '',
      author: this.normalizeAuthor(raw.author || raw.user || raw.creator),
      images: this.normalizeImages(raw.images || raw.media || []),
      tags: this.normalizeTags(raw.tags || raw.categories || []),
      metadata: this.extractMetadata(raw, source),
      fetchedAt: new Date().toISOString()
    };
  }

  static generateId(raw, source) {
    if (raw.id) return `${source}:${raw.id}`;
    if (raw.url) return `${source}:${Buffer.from(raw.url).toString('base64url')}`;
    return `${source}:${Date.now()}:${Math.random().toString(36).slice(2)}`;
  }

  static sanitize(text) {
    if (!text) return '';
    return String(text).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').trim();
  }

  static normalizeAuthor(author) {
    if (!author) return null;
    if (typeof author === 'string') return { name: author, url: null };
    return {
      name: author.display_name || author.name || author.username || 'Unknown',
      url: author.url || author.profile_url || author.link || null
    };
  }

  static normalizeImages(images) {
    if (!Array.isArray(images)) return [];
    return images.slice(0, 50).map(img => {
      if (typeof img === 'string') return { url: img, width: null, height: null };
      return {
        url: img.url || img.src || img.original || img.thumbnail || '',
        width: img.width || null,
        height: img.height || null,
        alt: img.alt || ''
      };
    }).filter(img => img.url);
  }

  static normalizeTags(tags) {
    if (!Array.isArray(tags)) return [];
    return tags.map(t => typeof t === 'string' ? t : (t.name || t.slug || t.title || '')).filter(Boolean);
  }

  static extractMetadata(raw, source) {
    return {
      source,
      rawSource: raw._source || source,
      pageUrl: raw.page_url || raw.permalink || null,
      publishedAt: raw.published_at || raw.created_at || null,
      updatedAt: raw.updated_at || raw.modified_at || null,
      stats: {
        likes: raw.likes_count || raw.stats?.likes || 0,
        comments: raw.comments_count || raw.stats?.comments || 0,
        views: raw.views_count || raw.stats?.views || 0
      },
      raw: null
    };
  }

  static validate(entry) {
    const errors = [];
    if (!entry.id) errors.push('Missing id');
    if (!entry.source) errors.push('Missing source');
    if (!entry.url && !entry.externalId) errors.push('Missing url or externalId');
    return { valid: errors.length === 0, errors };
  }

  static deduplicate(entries) {
    const seen = new Set();
    return entries.filter(e => {
      const key = e.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  static compactSchema() {
    return {
      id: '',
      source: '',
      externalId: '',
      title: '',
      description: '',
      url: '',
      author: { name: '', url: null },
      images: [],
      tags: [],
      metadata: { source: '', rawSource: '', pageUrl: null, publishedAt: null, updatedAt: null, stats: { likes: 0, comments: 0, views: 0 }, raw: null },
      fetchedAt: ''
    };
  }
}

module.exports = UnifiedReferenceSchema;
