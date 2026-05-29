const ProviderAdapter = require('./ProviderAdapter');

class BehanceAdapter extends ProviderAdapter {
  constructor(config = {}) {
    super({
      ...config,
      providerName: 'behance',
      baseUrl: config.baseUrl || 'https://api.behance.net/v2',
      concurrencyLimit: config.concurrencyLimit || 3
    });
    this.apiKey = config.apiKey;
    this.clientId = config.clientId;
  }

  async validateCredentials() {
    try {
      await this.httpGet(`${this.baseUrl}/projects?q=test&client_id=${this.clientId || this.apiKey}`);
      return true;
    } catch {
      return false;
    }
  }

  async fetchRemote(params) {
    const { query, cursor, userId } = params;
    const page = cursor ? parseInt(cursor, 10) : 1;
    let url;
    if (userId) {
      url = `${this.baseUrl}/users/${userId}/projects`;
    } else if (query) {
      url = `${this.baseUrl}/projects?q=${encodeURIComponent(query)}`;
    } else {
      url = `${this.baseUrl}/collected_projects`;
    }
    url += `${url.includes('?') ? '&' : '?'}page=${page}&per_page=20`;
    if (this.clientId) url += `&client_id=${this.clientId}`;
    const data = await this.rateLimitedFetch(url);
    const projects = data.projects || [];
    const items = projects.map(raw => ({
      id: String(raw.id),
      title: raw.name || '',
      description: raw.description || raw.creatives_field || '',
      url: raw.url || `https://www.behance.net/gallery/${raw.id}`,
      images: (raw.covers || []).concat(raw.modules?.filter(m => m.type === 'image').map(m => ({
        url: m.src || m.sizes?.original || m.sizes?.display,
        width: m.sizes?.original?.width || null,
        height: m.sizes?.original?.height || null
      })) || []).filter(Boolean).map(img => ({
        url: typeof img === 'string' ? img : (img.original || img.display || img.url),
        width: typeof img === 'string' ? null : (img.width || null),
        height: typeof img === 'string' ? null : (img.height || null)
      })),
      tags: raw.tags || raw.fields || [],
      author: {
        name: raw.owners?.[0]?.display_name || raw.owner?.username || 'Unknown',
        url: raw.owners?.[0]?.url || raw.owner?.url || null
      },
      stats: {
        likes: raw.stats?.views || raw.stats?.appreciations || 0,
        comments: raw.stats?.comments || 0,
        views: raw.stats?.views || 0
      },
      _source: 'behance'
    }));
    const totalPages = data.total_pages || 1;
    return {
      items,
      nextCursor: page < totalPages ? String(page + 1) : null,
      hasMore: page < totalPages
    };
  }

  toNormalized(raw) {
    return {
      ...super.toNormalized(raw),
      metadata: {
        ...raw.metadata,
        fields: raw.tags || [],
        stats: raw.stats || {}
      }
    };
  }
}

module.exports = BehanceAdapter;
