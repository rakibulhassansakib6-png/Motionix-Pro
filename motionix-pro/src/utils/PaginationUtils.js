class PaginationUtils {
  static async paginate(fetchPage, opts = {}) {
    const {
      maxPages = Infinity,
      maxItems = Infinity,
      concurrency = 1,
      onPage = null
    } = opts;
    const results = [];
    let cursor = null;
    let pagesFetched = 0;
    let hasMore = true;
    const active = new Set();
    while (hasMore && pagesFetched < maxPages && results.length < maxItems) {
      while (active.size < concurrency && hasMore && pagesFetched < maxPages) {
        const pagePromise = this._fetchPage(fetchPage, cursor, pagesFetched);
        active.add(pagePromise);
        pagesFetched++;
        const page = await pagePromise;
        active.delete(pagePromise);
        if (!page || !page.items || page.items.length === 0) {
          hasMore = false;
          break;
        }
        for (const item of page.items) {
          results.push(item);
          if (results.length >= maxItems) break;
        }
        if (onPage) onPage(page, pagesFetched);
        cursor = page.nextCursor;
        hasMore = page.hasMore === true && cursor != null;
      }
    }
    return results;
  }

  static async paginateStream(fetchPage, onItem, opts = {}) {
    const {
      maxPages = Infinity,
      maxItems = Infinity,
      batchSize = 25
    } = opts;
    let cursor = null;
    let pagesFetched = 0;
    let itemsProcessed = 0;
    let hasMore = true;
    while (hasMore && pagesFetched < maxPages && itemsProcessed < maxItems) {
      const page = await fetchPage(cursor);
      if (!page || !page.items || page.items.length === 0) {
        hasMore = false;
        break;
      }
      for (const item of page.items) {
        const shouldContinue = onItem(item);
        itemsProcessed++;
        if (shouldContinue === false || itemsProcessed >= maxItems) {
          hasMore = false;
          break;
        }
      }
      pagesFetched++;
      cursor = page.nextCursor;
      hasMore = page.hasMore === true && cursor != null;
    }
    return { pagesFetched, itemsProcessed };
  }

  static parseCursor(response, provider) {
    const strategies = {
      pinterest: (r) => r.bookmark || null,
      behance: (r) => `page=${(r.page || 1) + 1}`,
      dribbble: (r) => r.next_page_url ? new URL(r.next_page_url).searchParams.get('page') : null
    };
    const strategy = strategies[provider] || strategies.behance;
    return strategy(response);
  }

  static hasMore(response, provider) {
    const strategies = {
      pinterest: (r) => r.resource_response?.bookmark != null,
      behance: (r) => (r.total_pages || 1) > (r.page || 1),
      dribbble: (r) => !!r.next_page_url
    };
    const strategy = strategies[provider] || (() => false);
    return strategy(response);
  }

  static createCursorPaginator(baseUrl, extractItems) {
    return async (cursor) => {
      const url = cursor ? `${baseUrl}&cursor=${cursor}` : baseUrl;
      const response = await fetch(url).then(r => r.json());
      return {
        items: extractItems(response),
        nextCursor: PaginationUtils.parseCursor(response, 'custom'),
        hasMore: PaginationUtils.hasMore(response, 'custom')
      };
    };
  }

  static createOffsetPaginator(baseUrl, perPage = 20, extractItems) {
    let page = 0;
    return async (cursor) => {
      page++;
      const url = `${baseUrl}&offset=${(page - 1) * perPage}&limit=${perPage}`;
      const response = await fetch(url).then(r => r.json());
      return {
        items: extractItems(response),
        nextCursor: String(page + 1),
        hasMore: response.length >= perPage
      };
    };
  }

  static async batchProcess(items, processFn, concurrency = 3) {
    const results = [];
    const chunks = [];
    for (let i = 0; i < items.length; i += concurrency) {
      chunks.push(items.slice(i, i + concurrency));
    }
    for (const chunk of chunks) {
      const batch = await Promise.all(chunk.map(item => processFn(item)));
      results.push(...batch);
    }
    return results;
  }

  static async batchProcessLazy(items, processFn, opts = {}) {
    const { concurrency = 3, onItem = null, signal = null } = opts;
    const results = [];
    const iterator = items[Symbol.iterator]();
    const workers = [];
    let stopped = false;
    for (let i = 0; i < concurrency; i++) {
      workers.push(this._worker(iterator, processFn, results, {
        onItem, signal, stopped: () => stopped
      }));
    }
    await Promise.all(workers);
    return results;
  }

  static async _worker(iterator, processFn, results, opts) {
    for (const item of iterator) {
      if (opts.stopped()) break;
      if (opts.signal?.aborted) break;
      try {
        const result = await processFn(item);
        results.push(result);
        if (opts.onItem) opts.onItem(result);
      } catch {}
    }
  }

  static async fetchAllPages(fetchPage) {
    const allItems = [];
    let cursor = null;
    let hasMore = true;
    while (hasMore) {
      const page = await fetchPage(cursor);
      if (!page || !page.items) break;
      allItems.push(...page.items);
      cursor = page.nextCursor;
      hasMore = page.hasMore === true && cursor != null;
    }
    return allItems;
  }
}

module.exports = PaginationUtils;
