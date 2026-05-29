const VisualHashEngine = require('./VisualHashEngine');

class PerceptualSimilarityLayer {
  constructor(opts = {}) {
    this.hashEngine = new VisualHashEngine(opts);
    this.similarityCache = new Map();
    this.maxCacheSize = opts.similarityCacheSize || 10000;
    this.threshold = opts.perceptualThreshold || 10;
  }

  async compare(imagePathA, imagePathB) {
    const hashA = await this.hashEngine.computeAll(imagePathA);
    const hashB = await this.hashEngine.computeAll(imagePathB);
    const dhashDist = this.hashEngine.hammingDistance(hashA.dhash, hashB.dhash);
    const ahashDist = this.hashEngine.hammingDistance(hashA.ahash, hashB.ahash);
    const contentMatch = hashA.contentMD5 && hashA.contentMD5 === hashB.contentMD5;
    const avgDist = (dhashDist + ahashDist) / 2;
    return {
      dhashDistance: dhashDist,
      ahashDistance: ahashDist,
      averageDistance: avgDist,
      similarity: 1 - avgDist / 64,
      contentMatch,
      isDuplicate: contentMatch || dhashDist <= this.threshold
    };
  }

  async findDuplicates(targetPath, candidates) {
    const targetHash = await this.hashEngine.computeAll(targetPath);
    const results = [];
    for (const candidate of candidates) {
      const cacheKey = candidate.hash?.dhash || candidate.path;
      const cached = this.similarityCache.get(cacheKey);
      const candHash = cached || (candidate.hash || await this.hashEngine.computeAll(candidate.path));
      if (!cached && candidate.path) {
        this._cacheResult(cacheKey, candHash);
      }
      const dist = this.hashEngine.hammingDistance(targetHash.dhash, candHash.dhash);
      results.push({
        path: candidate.path,
        refId: candidate.refId,
        distance: dist,
        similarity: dist >= 0 ? 1 - dist / 64 : 0,
        isDuplicate: dist >= 0 && dist <= this.threshold
      });
    }
    return results.sort((a, b) => b.similarity - a.similarity);
  }

  async findSimilar(targetPath, candidates, minSimilarity = 0.5) {
    const results = await this.findDuplicates(targetPath, candidates);
    return results.filter(r => r.similarity >= minSimilarity);
  }

  async buildHashIndex(imagePaths) {
    const index = new Map();
    for (let i = 0; i < imagePaths.length; i++) {
      const path = imagePaths[i].path || imagePaths[i];
      const refId = imagePaths[i].refId || null;
      const hash = await this.hashEngine.computeAll(path);
      index.set(path, { ...hash, refId, path });
      this._cacheResult(path, hash);
      if (i % 10 === 9) await new Promise(r => setImmediate(r));
    }
    return index;
  }

  findClusters(hashes, threshold) {
    const clusters = [];
    const assigned = new Set();
    const entries = [...hashes.entries()];
    for (let i = 0; i < entries.length; i++) {
      if (assigned.has(i)) continue;
      const cluster = [entries[i]];
      assigned.add(i);
      for (let j = i + 1; j < entries.length; j++) {
        if (assigned.has(j)) continue;
        const dist = this.hashEngine.hammingDistance(entries[i][1].dhash, entries[j][1].dhash);
        if (dist >= 0 && dist <= (threshold || this.threshold)) {
          cluster.push(entries[j]);
          assigned.add(j);
        }
      }
      if (cluster.length > 1) clusters.push(cluster);
    }
    return clusters;
  }

  _cacheResult(key, hash) {
    if (this.similarityCache.size >= this.maxCacheSize) {
      const firstKey = this.similarityCache.keys().next().value;
      this.similarityCache.delete(firstKey);
    }
    this.similarityCache.set(key, hash);
  }

  clearCache() {
    this.similarityCache.clear();
  }

  getState() {
    return {
      cacheSize: this.similarityCache.size,
      maxCacheSize: this.maxCacheSize,
      threshold: this.threshold
    };
  }
}

module.exports = PerceptualSimilarityLayer;
