// LayerOperationEngine - Handles layer operations in After Effects
export class LayerOperationEngine {
  constructor(plugin) {
    this.plugin = plugin
    this.ae = this.plugin.ae
  }

  async initialize() {
    return this
  }

  async addLayer(compId, layerType, layerName) {
    const layerIndex = await this.ae.addLayer(compId, layerType, layerName)
    return layerIndex
  }

  async removeLayer(compId, layerIndex) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          layer.remove();
        }
      }
    `
    return await this.ae.executeScript(script)
  }

  async setLayerProperty(compId, layerIndex, property, value) {
    // Build script to set layer properties
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          layer.${property}.setValue(${value});
        }
      }
    `
    return await this.ae.executeScript(script)
  }

  destroy() {
    // Cleanup handled by parent
  }
}