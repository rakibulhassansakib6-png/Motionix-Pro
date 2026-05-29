// MotionDataExtractionEngine - Extracts motion data from layers for analysis
export class MotionDataExtractionEngine {
  constructor(plugin) {
    this.plugin = plugin
    this.ae = this.plugin.ae
  }

  async initialize() {
    return this
  }

  async extractPositionData(compId, layerIndex) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var pos = layer.property("Position");
          if (pos) {
            var data = { numKeys: pos.numKeys, values: [] };
            for (var i = 1; i <= pos.numKeys; i++) {
              data.values.push({
                time: pos.keyTime(i),
                value: [pos.keyValue(i)[0], pos.keyValue(i)[1]],
                easeIn: pos.keyInInterpolationType(i),
                easeOut: pos.keyOutInterpolationType(i)
              });
            }
            JSON.stringify(data);
          }
        }
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async extractScaleData(compId, layerIndex) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var scale = layer.property("Scale");
          if (scale) {
            var data = { numKeys: scale.numKeys, values: [] };
            for (var i = 1; i <= scale.numKeys; i++) {
              data.values.push({
                time: scale.keyTime(i),
                value: [scale.keyValue(i)[0], scale.keyValue(i)[1]],
                easeIn: scale.keyInInterpolationType(i),
                easeOut: scale.keyOutInterpolationType(i)
              });
            }
            JSON.stringify(data);
          }
        }
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async extractRotationData(compId, layerIndex) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var rot = layer.property("Rotation");
          if (rot) {
            var data = { numKeys: rot.numKeys, values: [] };
            for (var i = 1; i <= rot.numKeys; i++) {
              data.values.push({
                time: rot.keyTime(i),
                value: rot.keyValue(i),
                easeIn: rot.keyInInterpolationType(i),
                easeOut: rot.keyOutInterpolationType(i)
              });
            }
            JSON.stringify(data);
          }
        }
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async extractOpacityData(compId, layerIndex) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var opacity = layer.property("Opacity");
          if (opacity) {
            var data = { numKeys: opacity.numKeys, values: [] };
            for (var i = 1; i <= opacity.numKeys; i++) {
              data.values.push({
                time: opacity.keyTime(i),
                value: opacity.keyValue(i),
                easeIn: opacity.keyInInterpolationType(i),
                easeOut: opacity.keyOutInterpolationType(i)
              });
            }
            JSON.stringify(data);
          }
        }
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async extractAllTransformData(compId, layerIndex) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var result = { transform: {} };
          var props = ["Position", "Scale", "Rotation", "Opacity", "Anchor Point"];
          for (var p = 0; p < props.length; p++) {
            var prop = layer.property(props[p]);
            if (prop) {
              var data = { numKeys: prop.numKeys, values: [] };
              for (var i = 1; i <= prop.numKeys; i++) {
                data.values.push({
                  time: prop.keyTime(i),
                  value: prop.keyValue(i),
                  easeIn: prop.keyInInterpolationType(i),
                  easeOut: prop.keyOutInterpolationType(i)
                });
              }
              result.transform[props[p]] = data;
            }
          }
          JSON.stringify(result);
        }
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async extractAllLayersMotionData(compId) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var result = {};
        for (var i = 1; i <= comp.layers.length; i++) {
          var layer = comp.layer(i);
          var layerData = { name: layer.name, index: layer.index, transform: {} };
          var props = ["Position", "Scale", "Rotation", "Opacity", "Anchor Point"];
          for (var p = 0; p < props.length; p++) {
            var prop = layer.property(props[p]);
            if (prop && prop.numKeys > 0) {
              var data = { numKeys: prop.numKeys, values: [] };
              for (var k = 1; k <= prop.numKeys; k++) {
                data.values.push({
                  time: prop.keyTime(k),
                  value: prop.keyValue(k)
                });
              }
              layerData.transform[props[p]] = data;
            }
          }
          result[i] = layerData;
        }
        JSON.stringify(result);
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async computeVelocity(compId, layerIndex) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var pos = layer.property("Position");
          if (pos && pos.numKeys > 1) {
            var velocities = [];
            for (var i = 2; i <= pos.numKeys; i++) {
              var t1 = pos.keyTime(i - 1);
              var t2 = pos.keyTime(i);
              var v1 = pos.keyValue(i - 1);
              var v2 = pos.keyValue(i);
              var dt = t2 - t1;
              if (dt > 0) {
                var speed = Math.sqrt(
                  Math.pow(v2[0] - v1[0], 2) + Math.pow(v2[1] - v1[1], 2)
                ) / dt;
                velocities.push({
                  fromTime: t1,
                  toTime: t2,
                  speed: speed,
                  dx: (v2[0] - v1[0]) / dt,
                  dy: (v2[1] - v1[1]) / dt
                });
              }
            }
            JSON.stringify({ velocities: velocities });
          }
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
