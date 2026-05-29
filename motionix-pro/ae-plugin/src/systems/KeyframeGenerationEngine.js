// KeyframeGenerationEngine - Generates keyframes for property animations
export class KeyframeGenerationEngine {
  constructor(plugin) {
    this.plugin = plugin
    this.ae = this.plugin.ae
  }

  async initialize() {
    return this
  }

  async generatePositionKeyframes(compId, layerIndex, keyframeData) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var pos = layer.property("Position");
          var data = ${JSON.stringify(keyframeData)};
          for (var i = 0; i < data.length; i++) {
            if (i === 0) {
              pos.setValueAtTime(data[i].time, data[i].value);
            } else {
              pos.addKey(data[i].time);
              pos.setValueAtTime(data[i].time, data[i].value);
            }
          }
        }
      }
    `
    return await this.ae.executeScript(script)
  }

  async generatePropertyKeyframes(compId, layerIndex, propertyPath, keyframeData) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var prop = layer.property("${propertyPath}");
          var data = ${JSON.stringify(keyframeData)};
          for (var i = 0; i < data.length; i++) {
            if (i === 0) {
              prop.setValueAtTime(data[i].time, data[i].value);
            } else {
              prop.addKey(data[i].time);
              prop.setValueAtTime(data[i].time, data[i].value);
            }
          }
        }
      }
    `
    return await this.ae.executeScript(script)
  }

  async clearKeyframes(compId, layerIndex, propertyPath) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var prop = layer.property("${propertyPath}");
          while (prop.numKeys > 0) {
            prop.removeKey(1);
          }
        }
      }
    `
    return await this.ae.executeScript(script)
  }

  async getKeyframeData(compId, layerIndex, propertyPath) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var prop = layer.property("${propertyPath}");
          var result = [];
          for (var i = 1; i <= prop.numKeys; i++) {
            result.push({
              time: prop.keyTime(i),
              value: prop.keyValue(i),
              easeIn: [prop.keyInInterpolationType(i), prop.keyInTemporalEase(i)],
              easeOut: [prop.keyOutInterpolationType(i), prop.keyOutTemporalEase(i)]
            });
          }
          JSON.stringify(result);
        }
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  destroy() {
    // Cleanup handled by parent
  }
}
