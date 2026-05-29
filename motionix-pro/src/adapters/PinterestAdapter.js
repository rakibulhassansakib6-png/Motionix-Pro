const ProviderAdapter = require('./ProviderAdapter');

class PinterestAdapter extends ProviderAdapter {
  constructor(config = {}) {
    super({
      ...config,
      providerName: 'pinterest',
      baseUrl: config.baseUrl || 'https://api.pinterest.com/v5',
      concurrencyLimit: config.concurrencyLimit || 2
    });
    this.accessToken = config.accessToken;
    this.bookmark = null;
  }

  async validateCredentials() {
    try {
      await this.httpGet(`${this.baseUrl}/user_account`, {
        headers: { 'Authorization': `Bearer ${this.accessToken}` }
      });
      return true;
    } catch {
      return false;
    }
  }

  async fetchRemote(params) {
    const { query, cursor, boardId } = params;
    let url;
    if (boardId) {
      url = `${this.baseUrl}/boards/${boardId}/pins`;
    } else if (query) {
      url = `${this.baseUrl}/search/pins?query=${encodeURIComponent(query)}`;
    } else {
      url = `${this.baseUrl}/pins`;
    }
    if (cursor) url += `${url.includes('?') ? '&' : '?'}bookmark=${cursor}`;
    url += `${url.includes('?') ? '&' : '?'}page_size=50`;
    const data = await this.rateLimitedFetch(url, {
      headers: { 'Authorization': `Bearer ${this.accessToken}` }
    });
    const items = (data.items || data.data || data.pins || []).map(raw => ({
      id: raw.id,
      title: raw.title || raw.description || '',
      description: raw.description || raw.note || '',
      url: raw.link || `https://www.pinterest.com/pin/${raw.id}/`,
      images: (raw.media || raw.images || [raw.image]).filter(Boolean).map(img => ({
        url: img.original?.url || img.url || img.original,
        width: img.original?.width || img.width,
        height: img.original?.height || img.height
      })),
      tags: raw.hashtags || [],
      author: {
        name: raw.board?.name || raw.pinner?.username || 'Unknown',
        url: raw.pinner?.url || null
      },
      metadata: { board: raw.board?.id || null },
      _source: 'pinterest'
    }));
    const nextBookmark = data.bookmark || data.page?.cursor || null;
    return {
      items,
      nextCursor: nextBookmark,
      hasMore: nextBookmark != null
    };
  }

  toNormalized(raw) {
    return {
      ...super.toNormalized(raw),
      metadata: {
        ...raw.metadata,
        board: raw.metadata?.board || null,
        pinType: raw.metadata?.pinType || null,
        dominantColor: raw.metadata?.dominantColor || null
      }
    };
  }
}

module.exports = PinterestAdapter;
