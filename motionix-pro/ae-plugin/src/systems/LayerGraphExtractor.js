// LayerGraphExtractor - Builds parent-child layer dependency graph from composition
export class LayerGraphExtractor {
  constructor(plugin) {
    this.plugin = plugin
    this.ae = this.plugin.ae
  }

  async initialize() {
    return this
  }

  async extractLayerGraph(compId) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var graph = { nodes: [], edges: [] };
        for (var i = 1; i <= comp.layers.length; i++) {
          var layer = comp.layer(i);
          var node = {
            index: layer.index,
            name: layer.name,
            type: layer.matchName,
            enabled: layer.enabled,
            locked: layer.locked,
            shy: layer.shy,
            solo: layer.solo,
            hasParent: layer.parent !== null,
            parentIndex: layer.parent ? layer.parent.index : null,
            inPoint: layer.inPoint,
            outPoint: layer.outPoint
          };
          graph.nodes.push(node);
          if (layer.parent) {
            graph.edges.push({
              from: layer.parent.index,
              to: layer.index,
              type: "parent"
            });
          }
        }
        JSON.stringify(graph);
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async getParentChain(compId, layerIndex) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        var chain = [];
        if (layer) {
          var current = layer;
          while (current.parent) {
            chain.push({
              index: current.parent.index,
              name: current.parent.name
            });
            current = current.parent;
          }
        }
        JSON.stringify(chain);
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async getChildren(compId, parentIndex) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var children = [];
        for (var i = 1; i <= comp.layers.length; i++) {
          var layer = comp.layer(i);
          if (layer.parent && layer.parent.index === ${parentIndex}) {
            children.push({
              index: layer.index,
              name: layer.name,
              type: layer.matchName
            });
          }
        }
        JSON.stringify(children);
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async getTopLevelLayers(compId) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var roots = [];
        for (var i = 1; i <= comp.layers.length; i++) {
          var layer = comp.layer(i);
          if (!layer.parent) {
            roots.push({
              index: layer.index,
              name: layer.name,
              type: layer.matchName
            });
          }
        }
        JSON.stringify(roots);
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async getLayerOrder(compId) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var order = [];
        for (var i = 1; i <= comp.layers.length; i++) {
          var layer = comp.layer(i);
          order.push({
            index: layer.index,
            name: layer.name,
            type: layer.matchName
          });
        }
        JSON.stringify(order);
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async getPrecomposedSources(compId) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var sources = [];
        for (var i = 1; i <= comp.layers.length; i++) {
          var layer = comp.layer(i);
          if (layer.source && layer.source instanceof CompItem) {
            sources.push({
              layerIndex: layer.index,
              layerName: layer.name,
              sourceId: layer.source.id,
              sourceName: layer.source.name
            });
          }
        }
        JSON.stringify(sources);
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  destroy() {
    // Cleanup handled by parent
  }
}
