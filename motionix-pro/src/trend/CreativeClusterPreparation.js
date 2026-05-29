class CreativeClusterPreparation {
  constructor(opts = {}) {
    this.clusters = new Map();
    this.maxClusters = opts.maxClusters || 100;
    this.minClusterSize = opts.minClusterSize || 3;
  }

  prepare(tags, styles, colors, refId) {
    const signature = this._computeSignature(tags, styles, colors);
    let assigned = false;
    for (const [clusterId, cluster] of this.clusters) {
      if (this._matchesCluster(cluster, signature)) {
        cluster.refs.push(refId);
        cluster.size = cluster.refs.length;
        cluster.avgSignature = this._mergeSignatures(cluster.avgSignature, signature, cluster.size);
        assigned = true;
        break;
      }
    }
    if (!assigned && this.clusters.size < this.maxClusters) {
      const cid = `cluster_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      this.clusters.set(cid, { id: cid, refs: [refId], size: 1, tags: new Set(tags), styles: new Set(styles || []), avgSignature: signature, createdAt: Date.now() });
    }
    return assigned;
  }

  getClusters() {
    return [...this.clusters.values()]
      .filter(c => c.size >= this.minClusterSize)
      .sort((a, b) => b.size - a.size)
      .map(c => ({
        id: c.id, size: c.size, tags: [...c.tags].slice(0, 10),
        styles: [...c.styles].slice(0, 5), refCount: c.refs.length
      }));
  }

  getClusterTags(clusterId) {
    const cluster = this.clusters.get(clusterId);
    return cluster ? [...cluster.tags] : [];
  }

  getRefClusters(refId) {
    return [...this.clusters.values()].filter(c => c.refs.includes(refId)).map(c => ({ id: c.id, size: c.size }));
  }

  _computeSignature(tags, styles, colors) {
    const t = [...new Set((tags || []).slice(0, 10).map(t => t.toLowerCase()))].sort();
    const s = [...new Set((styles || []).slice(0, 5).map(t => t.toLowerCase()))].sort();
    const c = (colors || []).slice(0, 5).map(c => c.hex || c).sort();
    return { tags: t, styles: s, colors: c };
  }

  _matchesCluster(cluster, signature) {
    const shared = cluster.avgSignature.tags.filter(t => signature.tags.includes(t));
    const styleShared = cluster.avgSignature.styles.filter(s => signature.styles.includes(s));
    const totalUnique = new Set([...cluster.avgSignature.tags, ...signature.tags]).size;
    const tagOverlap = totalUnique > 0 ? shared.length / totalUnique : 0;
    const styleOverlap = Math.max(cluster.avgSignature.styles.length, signature.styles.length) > 0
      ? styleShared.length / Math.max(cluster.avgSignature.styles.length, signature.styles.length) : 0;
    return tagOverlap >= 0.4 || styleOverlap >= 0.6;
  }

  _mergeSignatures(a, b, size) {
    const merged = { tags: [...new Set([...a.tags, ...b.tags])].slice(0, 15), styles: [...new Set([...a.styles, ...b.styles])].slice(0, 8), colors: [...new Set([...a.colors, ...b.colors])].slice(0, 8) };
    return merged;
  }

  getState() {
    return { clusters: this.clusters.size, maxClusters: this.maxClusters, minClusterSize: this.minClusterSize };
  }

  async destroy() {
    this.clusters.clear();
  }
}

module.exports = CreativeClusterPreparation;
