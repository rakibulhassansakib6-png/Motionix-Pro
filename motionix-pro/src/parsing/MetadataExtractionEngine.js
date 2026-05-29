class MetadataExtractionEngine {
  constructor(opts = {}) {
    this.extractors = {
      pinterest: this._extractPinterest.bind(this),
      behance: this._extractBehance.bind(this),
      dribbble: this._extractDribbble.bind(this)
    };
    this.stats = { processed: 0, enriched: 0 };
  }

  extract(raw, source) {
    this.stats.processed++;
    const extractor = this.extractors[source] || this._extractGeneric.bind(this);
    const base = extractor(raw);
    const enriched = this._enrich(base, raw);
    this.stats.enriched++;
    return enriched;
  }

  toBase(raw, source) {
    return {
      id: raw.id || raw.externalId || '',
      source,
      title: raw.title || raw.name || '',
      description: raw.description || raw.caption || raw.note || '',
      url: raw.url || raw.link || raw.permalink || '',
      author: raw.author || raw.user || raw.owner || raw.pinner || null,
      images: raw.images || raw.media || raw.covers || [],
      tags: raw.tags || raw.hashtags || raw.fields || raw.categories || [],
      createdAt: raw.createdAt || raw.published_at || raw.created_at || null,
      stats: raw.stats || {},
      metadata: raw.metadata || {}
    };
  }

  _extractPinterest(raw) {
    return {
      board: raw.board?.name || raw.metadata?.board || null,
      pinType: raw.metadata?.pinType || raw.media?.type || 'pin',
      dominantColor: raw.dominant_color || raw.metadata?.dominantColor || null,
      hashtags: (raw.note || '').match(/#\w+/g) || [],
      isVideo: !!(raw.video || raw.media?.type === 'video')
    };
  }

  _extractBehance(raw) {
    return {
      fields: raw.fields || [],
      tools: raw.tools || [],
      styles: raw.styles || [],
      colors: this._extractColors(raw),
      modules: (raw.modules || []).filter(m => m.type === 'image').length,
      publishedOn: raw.published_on || raw.published_at || null,
      creativeField: raw.creative_field || null
    };
  }

  _extractDribbble(raw) {
    return {
      shotType: raw.metadata?.shotType || 'shot',
      animated: !!(raw.videos?.length || raw.animated),
      attachments: raw.attachments_count || 0,
      videoUrls: (raw.videos || []).map(v => v.url),
      team: raw.team?.name || null,
      project: raw.project?.name || null
    };
  }

  _extractGeneric(raw) {
    return {
      type: raw.type || 'reference',
      externalId: raw.externalId || null,
      language: raw.language || null
    };
  }

  _enrich(base, raw) {
    const tags = new Set(base.tags || []);
    if (base.hashtags) base.hashtags.forEach(t => tags.add(t.replace('#', '')));
    if (base.fields) base.fields.forEach(f => tags.add(f));
    return {
      ...base,
      tags: [...tags],
      stats: {
        likes: raw.likes_count || raw.stats?.likes || raw.stats?.appreciations || raw.likes || 0,
        comments: raw.comments_count || raw.stats?.comments || raw.comments || 0,
        views: raw.views_count || raw.stats?.views || raw.views || 0,
        shares: raw.shares_count || raw.stats?.shares || raw.shares || 0,
        saves: raw.saves_count || raw.stats?.saves || raw.saves || 0
      },
      engagement: this._computeEngagement(raw),
      provider: base.source,
      collated: { ...base }
    };
  }

  _computeEngagement(raw) {
    const likes = raw.likes_count || raw.stats?.likes || raw.stats?.appreciations || raw.likes || 0;
    const comments = raw.comments_count || raw.stats?.comments || raw.comments || 0;
    const views = raw.views_count || raw.stats?.views || raw.views || 0;
    const score = likes * 2 + comments * 3 + Math.log10(views + 1) * 10;
    return { score, likes, comments, views };
  }

  _extractColors(raw) {
    const colors = raw.colors || raw.palette || raw.dominant_colors || [];
    if (typeof colors[0] === 'string') return colors.map(c => ({ hex: c }));
    if (typeof colors[0] === 'object') return colors.map(c => c.hex || c.color || c.value).filter(Boolean).map(h => ({ hex: h }));
    return [];
  }

  getStats() {
    return { ...this.stats };
  }
}

module.exports = MetadataExtractionEngine;
