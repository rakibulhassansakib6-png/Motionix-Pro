// ExpressionExecutionHelper - Manages After Effects property expressions
export class ExpressionExecutionHelper {
  constructor(plugin) {
    this.plugin = plugin
    this.ae = this.plugin.ae
  }

  async initialize() {
    return this
  }

  async setExpression(compId, layerIndex, propertyPath, expression) {
    const escapedExpr = expression.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var prop = layer.property("${propertyPath}");
          if (prop && prop.canSetExpression) {
            prop.expression = "${escapedExpr}";
            prop.expressionEnabled = true;
          }
        }
      }
    `
    return await this.ae.executeScript(script)
  }

  async getExpression(compId, layerIndex, propertyPath) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var prop = layer.property("${propertyPath}");
          if (prop && prop.expression) {
            JSON.stringify({
              expression: prop.expression,
              enabled: prop.expressionEnabled,
              canSet: prop.canSetExpression
            });
          } else {
            JSON.stringify({ expression: null, enabled: false });
          }
        }
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async enableExpression(compId, layerIndex, propertyPath, enabled) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var prop = layer.property("${propertyPath}");
          if (prop) {
            prop.expressionEnabled = ${enabled};
          }
        }
      }
    `
    return await this.ae.executeScript(script)
  }

  async removeExpression(compId, layerIndex, propertyPath) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var prop = layer.property("${propertyPath}");
          if (prop) {
            prop.expression = "";
            prop.expressionEnabled = false;
          }
        }
      }
    `
    return await this.ae.executeScript(script)
  }

  async getExpressionsOnLayer(compId, layerIndex) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var results = [];
          function search(prop, path) {
            if (prop.expression && prop.expression.length > 0) {
              results.push({
                path: path + "." + prop.name,
                matchName: prop.matchName,
                expression: prop.expression,
                enabled: prop.expressionEnabled
              });
            }
            for (var i = 1; i <= prop.numProperties; i++) {
              var child = prop.property(i);
              if (child) search(child, path + "." + prop.name);
            }
          }
          search(layer, "layer");
          JSON.stringify(results);
        }
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async getExpressionErrors(compId, layerIndex) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer) {
          var errors = [];
          function search(prop, path) {
            if (prop.expressionEnabled && prop.expression && prop.expression.length > 0) {
              try {
                prop.value;
              } catch (e) {
                errors.push({
                  path: path + "." + prop.name,
                  error: e.toString()
                });
              }
            }
            for (var i = 1; i <= prop.numProperties; i++) {
              var child = prop.property(i);
              if (child) search(child, path + "." + prop.name);
            }
          }
          search(layer, "layer");
          JSON.stringify(errors);
        }
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async evaluateExpression(expression, time) {
    const escapedExpr = expression.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')
    const script = `
      var tempComp = app.project.items.addComp("_motionix_eval", 100, 100, 1, 1, 30);
      var tempLayer = tempComp.layers.addSolid([1,1,1], "eval", 100, 100, 1);
      var tempProp = tempLayer.property("Opacity");
      tempProp.expression = "${escapedExpr}";
      tempProp.expressionEnabled = true;
      var val = tempProp.valueAtTime(${time}, true);
      tempComp.remove();
      JSON.stringify({ value: val, error: null });
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  destroy() {
    // Cleanup handled by parent
  }
}
