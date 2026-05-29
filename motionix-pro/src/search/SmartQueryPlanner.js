class SmartQueryPlanner {
  constructor(opts = {}) {
    this.providers = ['pinterest', 'behance', 'dribbble'];
    this.providerCapabilities = {
      pinterest: { search: true, boardSearch: true, relatedPins: true, maxPerQuery: 100 },
      behance: { search: true, userProjects: true, collectionSearch: true, maxPerQuery: 20 },
      dribbble: { search: true, userShots: true, popularShots: true, maxPerQuery: 30 }
    };
    this.defaultStrategy = opts.defaultStrategy || 'balanced';
  }

  plan(userQuery, opts = {}) {
    const strategy = opts.strategy || this.defaultStrategy;
    const targetProviders = opts.providers || this.providers;
    const queries = [];
    const normalized = this._normalizeQuery(userQuery);
    for (const provider of targetProviders) {
      const planned = this._planForProvider(provider, normalized, strategy, opts);
      queries.push(...planned);
    }
    return {
      query: normalized,
      strategy,
      totalPlanned: queries.length,
      providers: targetProviders,
      queries: this._prioritize(queries, strategy)
    };
  }

  planProgressive(userQuery, opts = {}) {
    const plan = this.plan(userQuery, opts);
    const groups = [];
    let group = [];
    let count = 0;
    for (const q of plan.queries) {
      group.push(q);
      count += q.maxResults || 20;
      if (count >= 100 || group.length >= 3) {
        groups.push(group);
        group = [];
        count = 0;
      }
    }
    if (group.length > 0) groups.push(group);
    return { ...plan, groups };
  }

  _planForProvider(provider, query, strategy, opts) {
    const cap = this.providerCapabilities[provider];
    if (!cap) return [];
    const queries = [];
    const maxResults = opts.maxResults || cap.maxPerQuery || 50;
    if (cap.search && query.text) {
      queries.push({
        provider,
        type: 'search',
        params: { query: query.text },
        priority: 1,
        maxResults,
        estimatedCost: 1
      });
    }
    if (query.tags && cap.search) {
      for (const tag of query.tags.slice(0, 3)) {
        queries.push({
          provider,
          type: 'tag_search',
          params: { query: tag },
          priority: 2,
          maxResults: Math.floor(maxResults / 2),
          estimatedCost: 1
        });
      }
    }
    if (query.style && cap.search) {
      queries.push({
        provider,
        type: 'style_search',
        params: { query: query.style },
        priority: 3,
        maxResults: Math.floor(maxResults / 2),
        estimatedCost: 1
      });
    }
    if (strategy === 'deep' && query.author) {
      queries.push({
        provider,
        type: 'author_search',
        params: { author: query.author },
        priority: 4,
        maxResults: maxResults,
        estimatedCost: 2
      });
    }
    if (opts.incremental) {
      const deduped = queries.filter(q => {
        if (opts.seenQueries?.has(`${q.provider}:${q.type}:${JSON.stringify(q.params)}`)) return false;
        return true;
      });
      return deduped;
    }
    return queries;
  }

  _normalizeQuery(query) {
    if (typeof query === 'string') {
      return {
        text: query,
        tags: this._extractTags(query),
        style: null,
        author: null,
        original: query
      };
    }
    return {
      text: query.text || query.query || '',
      tags: query.tags || this._extractTags(query.text || ''),
      style: query.style || null,
      author: query.author || null,
      original: query.text || query.query || ''
    };
  }

  _extractTags(text) {
    if (!text) return [];
    return text.toLowerCase().split(/\s+/).filter(t => t.length >= 3).slice(0, 5);
  }

  _prioritize(queries, strategy) {
    const ordered = [...queries].sort((a, b) => {
      if (strategy === 'coverage') return a.priority - b.priority;
      if (strategy === 'efficient') return a.estimatedCost - b.estimatedCost;
      return a.priority - b.priority;
    });
    if (strategy === 'fast') return ordered.slice(0, 3);
    return ordered;
  }

  estimateCost(plan) {
    return plan.queries.reduce((sum, q) => sum + (q.estimatedCost || 1), 0);
  }

  getProviderCapabilities(provider) {
    return this.providerCapabilities[provider] || null;
  }

  getState() {
    return {
      providers: this.providers,
      strategies: ['balanced', 'fast', 'deep', 'coverage', 'efficient'],
      defaultStrategy: this.defaultStrategy
    };
  }
}

module.exports = SmartQueryPlanner;
