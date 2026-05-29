const ProviderAdapter = require('./ProviderAdapter');

class DribbbleAdapter extends ProviderAdapter {
  constructor(config = {}) {
    super({
      ...config,
      providerName: 'dribbble',
      baseUrl: config.baseUrl || 'https://api.dribbble.com/v2',
      concurrencyLimit: config.concurrencyLimit || 3
    });
    this.accessToken = config.accessToken;
  }

  async validateCredentials() {
    try {
      await this.httpGet(`${this.baseUrl}/user`, {
        headers: { 'Authorization': `Bearer ${this.accessToken}` }
      });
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
      url = `${this.baseUrl}/users/${userId}/shots`;
    } else if (query) {
      url = `${this.baseUrl}/shots?search=${encodeURIComponent(query)}`;
    } else {
      url = `${this.baseUrl}/shots`;
    }
    url += `${url.includes('?') ? '&' : '?'}page=${page}&per_page=30`;
    const data = await this.rateLimitedFetch(url, {
      headers: { 'Authorization': `Bearer ${this.accessToken}` }
    });
    const shots = Array.isArray(data) ? data : (data.shots || []);
    const items = shots.map(raw => ({
      id: String(raw.id),
      title: raw.title || '',
      description: raw.description || raw.attachments?.first?.description || '',
      url: raw.url || raw.html_url || `https://dribbble.com/shots/${raw.id}`,
      images: [
        { url: raw.images?.hidpi || raw.images?.normal || raw.images?.teaser || '', width: null, height: null },
        ...(raw.videos || []).map(v => ({ url: v.url, width: null, height: null }))
      ].filter(img => img.url),
      tags: raw.tags || [],
      author: {
        name: raw.user?.name || raw.user?.username || 'Unknown',
        url: raw.user?.html_url || raw.user?.url || null
      },
      stats: {
        likes: raw.likes_count || 0,
        comments: raw.comments_count || 0,
        views: raw.views_count || 0
      },
      _source: 'dribbble'
    }));
    const hasMore = items.length >= 30;
    return {
      items,
      nextCursor: hasMore ? String(page + 1) : null,
      hasMore
    };
  }

  toNormalized(raw) {
    return {
      ...super.toNormalized(raw),
      metadata: {
        ...raw.metadata,
        shotType: raw.metadata?.shotType || null,
        animated: raw.metadata?.animated || false,
        attachments: raw.metadata?.attachments || []
      }
    };
  }
}

module.exports = DribbbleAdapter;
