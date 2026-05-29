// ExecutionValidationLayer - Validates AE operations before execution for safety
export class ExecutionValidationLayer {
  constructor(plugin) {
    this.plugin = plugin
    this.ae = this.plugin.ae
  }

  async initialize() {
    return this
  }

  async validateCompExists(compId) {
    const script = `
      var comp = app.project.item(${compId});
      JSON.stringify({ exists: comp !== null && comp instanceof CompItem });
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async validateLayerExists(compId, layerIndex) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        JSON.stringify({ exists: layer !== null });
      } else {
        JSON.stringify({ exists: false, error: "Comp not found" });
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async validatePropertyPath(compId, layerIndex, propertyPath) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var prop = layer.property("${propertyPath}");
          JSON.stringify({
            valid: prop !== null,
            matchName: prop ? prop.matchName : null,
            propertyValueType: prop ? prop.propertyValueType : null,
            canSetExpression: prop ? prop.canSetExpression : null
          });
        } else {
          JSON.stringify({ valid: false, error: "Layer not found" });
        }
      } else {
        JSON.stringify({ valid: false, error: "Comp not found" });
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async validateCanModify(compId, layerIndex) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          JSON.stringify({
            canModify: !layer.locked && layer.enabled,
            locked: layer.locked,
            enabled: layer.enabled,
            isNull: layer.isNull
          });
        } else {
          JSON.stringify({ canModify: false, error: "Layer not found" });
        }
      } else {
        JSON.stringify({ canModify: false, error: "Comp not found" });
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async validateExpressionSafe(expression) {
    const dangerous = [
      'app.project', 'File(', 'Folder(', 'Socket',
      'system', 'eval(', 'unescape', 'doScript',
      'new File', 'write', 'saveAs'
    ]
    for (const pattern of dangerous) {
      if (expression.includes(pattern)) {
        return { safe: false, reason: `Expression contains dangerous pattern: ${pattern}` }
      }
    }
    return { safe: true }
  }

  async preflightOperation(compId, operation) {
    const compCheck = await this.validateCompExists(compId)
    if (!compCheck.exists) {
      return { allowed: false, reason: 'Composition does not exist' }
    }
    if (operation.layerIndex) {
      const layerCheck = await this.validateLayerExists(compId, operation.layerIndex)
      if (!layerCheck.exists) {
        return { allowed: false, reason: `Layer ${operation.layerIndex} does not exist` }
      }
      const modifyCheck = await this.validateCanModify(compId, operation.layerIndex)
      if (!modifyCheck.canModify) {
        return { allowed: false, reason: `Layer ${operation.layerIndex} is locked or disabled` }
      }
    }
    if (operation.propertyPath) {
      const propCheck = await this.validatePropertyPath(compId, operation.layerIndex, operation.propertyPath)
      if (!propCheck.valid) {
        return { allowed: false, reason: `Property ${operation.propertyPath} not found` }
      }
    }
    if (operation.expression) {
      const exprCheck = await this.validateExpressionSafe(operation.expression)
      if (!exprCheck.safe) {
        return { allowed: false, reason: exprCheck.reason }
      }
    }
    return { allowed: true }
  }

  async validateBatchOperations(compId, operations) {
    const results = []
    for (let i = 0; i < operations.length; i++) {
      const op = operations[i]
      const validation = await this.preflightOperation(compId, op)
      results.push({ index: i, ...validation })
      if (!validation.allowed) {
        return { valid: false, failedAt: i, results }
      }
    }
    return { valid: true, results }
  }

  async getCompHealth(compId) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var issues = [];
        for (var i = 1; i <= comp.layers.length; i++) {
          var layer = comp.layer(i);
          if (layer.locked) {
            issues.push({ type: "locked", layerIndex: i, name: layer.name });
          }
          if (!layer.enabled) {
            issues.push({ type: "disabled", layerIndex: i, name: layer.name });
          }
          if (layer.shy && !layer.enabled) {
            issues.push({ type: "shy_disabled", layerIndex: i, name: layer.name });
          }
        }
        JSON.stringify({
          healthy: issues.length === 0,
          totalLayers: comp.layers.length,
          issues: issues
        });
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  destroy() {
    // Cleanup handled by parent
  }
}
