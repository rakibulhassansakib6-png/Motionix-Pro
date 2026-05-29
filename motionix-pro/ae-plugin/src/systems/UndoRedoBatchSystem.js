// UndoRedoBatchSystem - Batches AE operations into grouped undoable transactions
export class UndoRedoBatchSystem {
  constructor(plugin) {
    this.plugin = plugin
    this.ae = this.plugin.ae
    this.batchStack = []
  }

  async initialize() {
    return this
  }

  async beginUndoGroup(groupName) {
    const script = `
      app.beginUndoGroup("${groupName}");
    `
    const result = await this.ae.executeScript(script)
    this.batchStack.push({ name: groupName, active: true })
    return result
  }

  async endUndoGroup() {
    const script = `
      app.endUndoGroup();
    `
    const result = await this.ae.executeScript(script)
    if (this.batchStack.length > 0) {
      this.batchStack.pop()
    }
    return result
  }

  async executeInBatch(groupName, operations) {
    if (operations.length === 0) return []
    const results = []
    await this.beginUndoGroup(groupName)
    try {
      for (const op of operations) {
        const result = await op()
        results.push(result)
      }
    } finally {
      await this.endUndoGroup()
    }
    return results
  }

  async suspendAutoUndo() {
    const script = `
      app.suspendAutoUndo();
    `
    return await this.ae.executeScript(script)
  }

  async resumeAutoUndo() {
    const script = `
      app.endAutoUndo();
    `
    return await this.ae.executeScript(script)
  }

  async batchPropertySet(compId, layerIndex, properties) {
    const propsStr = JSON.stringify(properties)
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var props = ${propsStr};
          for (var key in props) {
            var prop = layer.property(key);
            if (prop) {
              prop.setValue(props[key]);
            }
          }
        }
      }
    `
    return await this.ae.executeScript(script)
  }

  async batchLayerOperations(compId, operations) {
    const opsStr = JSON.stringify(operations)
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var ops = ${opsStr};
        app.beginUndoGroup("Motionix Batch");
        for (var i = 0; i < ops.length; i++) {
          var op = ops[i];
          if (op.type === "add") {
            if (op.layerType === "text") {
              var layer = comp.layers.addText(op.name || "");
            } else if (op.layerType === "solid") {
              var layer = comp.layers.addSolid([1,1,1], op.name || "", comp.width, comp.height, 1);
            } else if (op.layerType === "null") {
              var layer = comp.layers.addNull();
              layer.name = op.name || "";
            } else if (op.layerType === "shape") {
              var layer = comp.layers.addShape();
              layer.name = op.name || "";
            } else if (op.layerType === "camera") {
              var layer = comp.layers.addCamera(op.name || "", [comp.width/2, comp.height/2]);
            } else if (op.layerType === "light") {
              var layer = comp.layers.addLight(op.name || "", [comp.width/2, comp.height/2]);
            }
          } else if (op.type === "remove" && op.layerIndex) {
            var layer = comp.layer(op.layerIndex);
            if (layer) layer.remove();
          } else if (op.type === "duplicate" && op.layerIndex) {
            var layer = comp.layer(op.layerIndex);
            if (layer) layer.duplicate();
          } else if (op.type === "reorder" && op.layerIndex && op.newIndex) {
            var layer = comp.layer(op.layerIndex);
            if (layer) layer.moveAfter(comp.layer(op.newIndex));
          }
        }
        app.endUndoGroup();
      }
    `
    return await this.ae.executeScript(script)
  }

  isBatchActive() {
    return this.batchStack.length > 0
  }

  getBatchDepth() {
    return this.batchStack.length
  }

  destroy() {
    this.batchStack = []
  }
}
