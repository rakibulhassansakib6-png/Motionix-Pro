class VisualRelationshipGraph {
  constructor(opts = {}) {
    this.nodes = new Map();
    this.edges = new Map();
    this.maxNodes = opts.maxGraphNodes || 5000;
    this.edgeWeightThreshold = opts.edgeWeightThreshold || 2;
  }

  addNode(id, metadata = {}) {
    if (this.nodes.size >= this.maxNodes) return;
    if (!this.nodes.has(id)) {
      this.nodes.set(id, { id, tags: new Set(metadata.tags || []), styles: new Set(metadata.styles || []), source: metadata.source, lastSeen: Date.now() });
    }
  }

  addEdge(idA, idB, weight = 1) {
    if (idA === idB) return;
    const key = [idA, idB].sort().join('::');
    if (!this.edges.has(key)) this.edges.set(key, { source: idA, target: idB, weight: 0, lastSeen: Date.now() });
    const edge = this.edges.get(key);
    edge.weight += weight;
    edge.lastSeen = Date.now();
  }

  connectByTags(idA, idB, tagsA, tagsB) {
    this.addNode(idA, { tags: tagsA });
    this.addNode(idB, { tags: tagsB });
    const shared = (tagsA || []).filter(t => (tagsB || []).includes(t));
    if (shared.length >= this.edgeWeightThreshold) {
      this.addEdge(idA, idB, shared.length);
    }
  }

  getNeighbors(id, minWeight = 1) {
    const neighbors = [];
    for (const [, edge] of this.edges) {
      if (edge.weight < minWeight) continue;
      if (edge.source === id) neighbors.push({ id: edge.target, weight: edge.weight, direction: 'out' });
      if (edge.target === id) neighbors.push({ id: edge.source, weight: edge.weight, direction: 'in' });
    }
    return neighbors.sort((a, b) => b.weight - a.weight);
  }

  findClusters() {
    const visited = new Set();
    const clusters = [];
    for (const id of this.nodes.keys()) {
      if (visited.has(id)) continue;
      const cluster = [];
      const queue = [id];
      while (queue.length > 0) {
        const current = queue.shift();
        if (visited.has(current)) continue;
        visited.add(current);
        cluster.push(current);
        const neighbors = this.getNeighbors(current, 1);
        for (const n of neighbors) {
          if (!visited.has(n.id)) queue.push(n.id);
        }
      }
      if (cluster.length > 1) clusters.push(cluster);
    }
    return clusters.sort((a, b) => b.length - a.length);
  }

  getRelatedByTag(tag) {
    const tagged = [];
    for (const [id, node] of this.nodes) {
      if (node.tags.has(tag)) tagged.push(id);
    }
    const related = new Map();
    for (const id of tagged) {
      const neighbors = this.getNeighbors(id, 1);
      for (const n of neighbors) {
        if (!tagged.includes(n.id)) related.set(n.id, (related.get(n.id) || 0) + n.weight);
      }
    }
    return [...related.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20).map(([id]) => id);
  }

  prune(maxNodes) {
    const target = maxNodes || this.maxNodes;
    if (this.nodes.size <= target) return;
    const sorted = [...this.nodes.values()].sort((a, b) => a.lastSeen - b.lastSeen);
    const toRemove = this.nodes.size - target;
    for (let i = 0; i < toRemove; i++) {
      this.nodes.delete(sorted[i].id);
    }
    this._cleanEdges();
  }

  _cleanEdges() {
    for (const [key, edge] of this.edges) {
      if (!this.nodes.has(edge.source) || !this.nodes.has(edge.target)) {
        this.edges.delete(key);
      }
    }
  }

  getState() {
    return { nodes: this.nodes.size, edges: this.edges.size, clusters: this.findClusters().length };
  }

  async destroy() {
    this.nodes.clear();
    this.edges.clear();
  }
}

module.exports = VisualRelationshipGraph;
