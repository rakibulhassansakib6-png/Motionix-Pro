// PropertyTraversalSystem - Incremental lazy traversal of layer property trees
export class PropertyTraversalSystem {
  constructor(plugin) {
    this.plugin = plugin
    this.ae = this.plugin.ae
    this.traversalCache = new Map()
  }

  async initialize() {
    return this
  }

  async getPropertyTree(compId, layerIndex, maxDepth = 5) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          function traverse(prop, depth) {
            if (depth > ${maxDepth}) return null;
            var result = {
              name: prop.name,
              matchName: prop.matchName,
              propertyType: prop.propertyType,
              numProperties: prop.numProperties,
              canSetExpression: prop.canSetExpression,
              hasExpression: prop.expression ? true : false,
              children: []
            };
            for (var i = 1; i <= prop.numProperties; i++) {
              var child = prop.property(i);
              if (child) {
                var childResult = traverse(child, depth + 1);
                if (childResult) {
                  result.children.push(childResult);
                }
              }
            }
            return result;
          }
          JSON.stringify(traverse(layer, 0));
        }
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async getPropertyAtPath(compId, layerIndex, propertyPath) {
    const escapedPath = propertyPath.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var prop = layer.property("${escapedPath}");
          if (prop) {
            JSON.stringify({
              name: prop.name,
              matchName: prop.matchName,
              propertyValueType: prop.propertyValueType,
              numKeys: prop.numKeys,
              hasExpression: prop.expression ? true : false,
              expression: prop.expression ? prop.expression : "",
              isTimeVarying: prop.isTimeVarying,
              dimensions: prop.dimensions ? prop.dimensions : 1
            });
          } else {
            JSON.stringify({ error: "Property not found" });
          }
        }
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async getPropertyValue(compId, layerIndex, propertyPath, time) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var prop = layer.property("${propertyPath}");
          if (prop) {
            var val = (${time} !== undefined) ? prop.valueAtTime(${time}, true) : prop.value;
            JSON.stringify({ value: val, type: typeof val });
          }
        }
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async getEffectsProperties(compId, layerIndex) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer && layer.Effects) {
          var effects = [];
          for (var e = 1; e <= layer.Effects.numProperties; e++) {
            var effect = layer.Effects.property(e);
            var props = [];
            for (var p = 1; p <= effect.numProperties; p++) {
              var prop = effect.property(p);
              props.push({
                name: prop.name,
                matchName: prop.matchName,
                value: prop.value
              });
            }
            effects.push({
              name: effect.name,
              matchName: effect.matchName,
              enabled: effect.enabled,
              properties: props
            });
          }
          JSON.stringify(effects);
        }
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async getMaskProperties(compId, layerIndex) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer && layer.mask) {
          var masks = [];
          var mp = layer.mask;
          for (var m = 1; m <= mp.numProperties; m++) {
            var mask = mp.property(m);
            masks.push({
              name: mask.name,
              maskMode: mask.maskMode,
              inverted: mask.inverted,
              feather: mask.feather,
              opacity: mask.opacity
            });
          }
          JSON.stringify(masks);
        }
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async findPropertyByName(compId, layerIndex, propertyName) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var results = [];
          function search(prop, depth) {
            if (depth > 10) return;
            if (prop.name === "${propertyName}") {
              results.push({
                name: prop.name,
                matchName: prop.matchName,
                propertyDepth: depth
              });
            }
            for (var i = 1; i <= prop.numProperties; i++) {
              var child = prop.property(i);
              if (child) search(child, depth + 1);
            }
          }
          search(layer, 0);
          JSON.stringify(results);
        }
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  clearCache() {
    this.traversalCache.clear()
  }

  destroy() {
    this.traversalCache.clear()
  }
}
