// KeyframeInterpolationHelper - Manages keyframe interpolation and easing operations
export class KeyframeInterpolationHelper {
  constructor(plugin) {
    this.plugin = plugin
    this.ae = this.plugin.ae
  }

  async initialize() {
    return this
  }

  async setKeyframeEasing(compId, layerIndex, propertyPath, keyIndex, easeIn, easeOut) {
    const easeInStr = JSON.stringify(easeIn)
    const easeOutStr = JSON.stringify(easeOut)
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var prop = layer.property("${propertyPath}");
          if (prop && prop.numKeys >= ${keyIndex}) {
            var ei = ${easeInStr};
            prop.setTemporalEaseAtKey(${keyIndex}, [ei], [${easeOutStr}]);
          }
        }
      }
    `
    return await this.ae.executeScript(script)
  }

  async setKeyframeInterpolation(compId, layerIndex, propertyPath, keyIndex, inType, outType) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var prop = layer.property("${propertyPath}");
          if (prop && prop.numKeys >= ${keyIndex}) {
            prop.setInterpolationTypeAtKey(${keyIndex}, ${inType}, ${outType});
          }
        }
      }
    `
    return await this.ae.executeScript(script)
  }

  async convertToLinear(compId, layerIndex, propertyPath) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var prop = layer.property("${propertyPath}");
          if (prop) {
            for (var i = 1; i <= prop.numKeys; i++) {
              prop.setInterpolationTypeAtKey(i, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
            }
          }
        }
      }
    `
    return await this.ae.executeScript(script)
  }

  async convertToBezier(compId, layerIndex, propertyPath) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var prop = layer.property("${propertyPath}");
          if (prop) {
            for (var i = 1; i <= prop.numKeys; i++) {
              prop.setInterpolationTypeAtKey(i, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
            }
          }
        }
      }
    `
    return await this.ae.executeScript(script)
  }

  async convertToHold(compId, layerIndex, propertyPath) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var prop = layer.property("${propertyPath}");
          if (prop) {
            for (var i = 1; i <= prop.numKeys; i++) {
              prop.setInterpolationTypeAtKey(i, KeyframeInterpolationType.HOLD, KeyframeInterpolationType.HOLD);
            }
          }
        }
      }
    `
    return await this.ae.executeScript(script)
  }

  async getKeyframeEasing(compId, layerIndex, propertyPath, keyIndex) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var prop = layer.property("${propertyPath}");
          if (prop && prop.numKeys >= ${keyIndex}) {
            JSON.stringify({
              inType: prop.keyInInterpolationType(${keyIndex}),
              outType: prop.keyOutInterpolationType(${keyIndex}),
              inEase: prop.keyInTemporalEase(${keyIndex}),
              outEase: prop.keyOutTemporalEase(${keyIndex})
            });
          }
        }
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async interpolateAtTime(compId, layerIndex, propertyPath, time) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var prop = layer.property("${propertyPath}");
          if (prop) {
            JSON.stringify({
              value: prop.valueAtTime(${time}, true),
              hasKeyframes: prop.numKeys > 0
            });
          }
        }
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async easeKeyframes(compId, layerIndex, propertyPath, easeInfluence) {
    const easeStr = JSON.stringify(easeInfluence)
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var prop = layer.property("${propertyPath}");
          if (prop && prop.numKeys > 2) {
            var ei = ${easeStr};
            for (var i = 2; i < prop.numKeys; i++) {
              var ease = [
                ei.influence[0], ei.influence[1],
                ei.influence[2], ei.influence[3]
              ];
              prop.setTemporalEaseAtKey(i, [ease], [ease]);
            }
          }
        }
      }
    `
    return await this.ae.executeScript(script)
  }

  destroy() {
    // Cleanup handled by parent
  }
}
