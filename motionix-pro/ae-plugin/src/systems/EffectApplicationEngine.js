// EffectApplicationEngine - Manages After Effects effect application
export class EffectApplicationEngine {
  constructor(plugin) {
    this.plugin = plugin
    this.ae = this.plugin.ae
  }

  async initialize() {
    return this
  }

  async applyEffect(compId, layerIndex, effectName) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp.layer(${layerIndex}).Effects) {
        var effect = comp.layer(${layerIndex}).Effects.addProperty("${effectName}"); 
      }
    `
    return await this.ae.executeScript(script)
  }

  async removeEffect(compId, layerIndex, effectIndex) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp.layer(${layerIndex})) {
        var layer = comp.layer(${layerIndex});
        if (layer.Effect && layer.Effect.property(${effectIndex})) {
          layer.Effect.property(${effectIndex}).remove();
        }
      }
    `
    return await this.ae.executeScript(script)
  }

  async getEffectNames(compId, layerIndex) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp.layer(${layerIndex})) {
        var layer = comp.layer(${layerIndex});
        var effects = [];
        if (layer.Effects) {
          for (var i = 1; i <= layer.Effects.numProperties; i++) {
            effects.push(layer.Effects.property(i).name);
          }
        }
        JSON.stringify(effects);
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async setEffectProperty(compId, layerIndex, effectIndex, propertyName, value) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp.layer(${layerIndex})) {
        var effect = comp.layer(${layerIndex}).Effects.property(${effectIndex});
        if (effect) {
          var prop = effect.property("${propertyName}");
          if (prop) {
            prop.setValue(${JSON.stringify(value)});
          }
        }
      }
    `
    return await this.ae.executeScript(script)
  }

  async destroy() {
    // Cleanup handled by parent
  }
}
