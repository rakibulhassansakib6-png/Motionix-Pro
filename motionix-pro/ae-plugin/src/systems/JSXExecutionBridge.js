// JSXExecutionBridge - Handles execution of JSX scripts in After Effects
export class JSXExecutionBridge {
  constructor(plugin) {
    this.plugin = plugin
    this.ae = this.plugin.ae
    this.scriptCache = new Map()
  }

  // Register common JSX script templates
  _registerCommonScripts() {
    this.scriptCache.set('createComp', `
      function createComp(name, width, height, duration, framerate) {
        var comp = app.project.items.addComp(name, width, height, 1, duration, framerate);
        comp.bgColor = [0, 0, 0];
        return comp.id;
      }
      createComp("%name%", %width%, %height%, %duration%, %framerate%);
    `)
    
    this.scriptCache.set('addLayer', `
      function addLayer(compId, type, name) {
        var comp = app.project.item(%compId%);
        var layer;
        switch("%type%") {
          case "text":
            var textLayer = comp.layers.addText("%name%");
            var textDoc = textLayer.property("Source Text").value;
            textDoc.resetToDefault();
            textLayer.property("Source Text").setValue(textDoc);
            layer = textLayer;
            break;
          case "solid":
            layer = comp.layers.addSolid([1,1,1], "%name%", comp.width, comp.height, 1);
            break;
          case "null":
            layer = comp.layers.addNull();
            layer.name = "%name%";
            break;
          case "camera":
            layer = comp.layers.addCamera("%name%", [comp.width/2, comp.height/2]);
            break;
          case "light":
            layer = comp.layers.addLight("%name%", [comp.width/2, comp.height/2]);
            break;
          default:
            layer = comp.layers.addShape();
            layer.name = "%name%";
        }
        return layer.index;
      }
      addLayer(%compId%, "%type%", "%name%");
    `)
  }

  async initialize() {
    this._registerCommonScripts()
    return this
  }

  // Execute a JSX script with parameters
  async executeScript(name, params = {}) {
    const scriptTemplate = this.scriptCache.get(name)
    if (!scriptTemplate) {
      throw new Error(`Script template ${name} not found`)
    }
    
    let script = scriptTemplate
    // Replace placeholders with actual values
    for (const [key, value] of Object.entries(params)) {
      script = script.replace(new RegExp(`%${key}%`, 'g'), value)
    }
    
    return await this.ae.executeScript(script)
  }

  destroy() {
    this.scriptCache.clear()
  }
}