import { PluginHost } from '../src/PluginHost'

export class AEBridge {
  constructor() {
    this.host = null
    this.initialized = false
    this.scripts = new Map()
  }

  async initialize() {
    this.host = new PluginHost()
    await this.host.connect()
    this._registerScripts()
    this.initialized = true
  }

  _registerScripts() {
    this.scripts.set('createComp', this._buildScript('createComp'))
    this.scripts.set('addLayer', this._buildScript('addLayer'))
    this.scripts.set('applyEffect', this._buildScript('applyEffect'))
    this.scripts.set('setKeyframe', this._buildScript('setKeyframe'))
    this.scripts.set('renderPreview', this._buildScript('renderPreview'))
    this.scripts.set('renderAnimation', this._buildScript('renderAnimation'))
  }

  _buildScript(name) {
    const templates = {
      createComp: `
        function createComp(name, width, height, duration, framerate) {
          var comp = app.project.items.addComp(name, width, height, 1, duration, framerate);
          comp.bgColor = [0, 0, 0];
          return comp.id;
        }
        createComp("%name%", %width%, %height%, %duration%, %framerate%);
      `,
      addLayer: `
        function addLayer(compId, type, name) {
          var comp = app.project.item(compId);
          var layer;
          switch(type) {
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
      `,
      renderPreview: `
        function renderPreview(compId, quality) {
          var comp = app.project.item(compId);
          var tempFolder = Folder.temp;
          var outputFile = new File(tempFolder.fsName + "/motionix_preview_" + comp.id + ".png");
          var renderQueue = app.project.renderQueue;
          var renderItem = renderQueue.items.add(comp);
          renderItem.outputModule(1).file = outputFile;
          var om = renderItem.outputModule(1);
          switch(quality) {
            case "thumbnail": om.setting("CompSettings", "ResolutionFactor", 0.25); break;
            case "proxy": om.setting("CompSettings", "ResolutionFactor", 0.5); break;
            default: om.setting("CompSettings", "ResolutionFactor", 1.0);
          }
          renderItem.render();
          renderQueue.items.remove(renderItem);
          return outputFile.fsName;
        }
        renderPreview(%compId%, "%quality%");
      `,
      renderAnimation: `
        function renderAnimation(compId, quality, fps) {
          var comp = app.project.item(compId);
          var tempFolder = Folder.temp;
          var outputFile = new File(tempFolder.fsName + "/motionix_preview_" + comp.id + ".mp4");
          var renderQueue = app.project.renderQueue;
          var renderItem = renderQueue.items.add(comp);
          renderItem.outputModule(1).file = outputFile;
          var om = renderItem.outputModule(1);
          switch(quality) {
            case "thumbnail": om.setting("CompSettings", "ResolutionFactor", 0.25); break;
            case "proxy": om.setting("CompSettings", "ResolutionFactor", 0.5); break;
            default: om.setting("CompSettings", "ResolutionFactor", 1.0);
          }
          renderItem.render();
          renderQueue.items.remove(renderItem);
          return outputFile.fsName;
        }
        renderAnimation(%compId%, "%quality%", %fps%);
      `
    }
    return templates[name] || ''
  }

  async executeScript(script) {
    if (!this.host?.connected) throw new Error('AE Bridge not connected')
    return await this.host.sendToAE(script)
  }

  async createComp(name, width = 1920, height = 1080, duration = 10, framerate = 30) {
    const script = this._buildScript('createComp')
      .replace('%name%', name)
      .replace('%width%', width)
      .replace('%height%', height)
      .replace('%duration%', duration)
      .replace('%framerate%', framerate)
    return await this.executeScript(script)
  }

  async addLayer(compId, type, name) {
    const script = this._buildScript('addLayer')
      .replace('%compId%', compId)
      .replace('%type%', type)
      .replace('%name%', name)
    return await this.executeScript(script)
  }

  async renderPreview(params) {
    const { design, quality = 'thumbnail' } = params
    const compId = await this.createComp('Preview', 1920, 1080, 1, 24)
    const script = this._buildScript('renderPreview')
      .replace('%compId%', compId)
      .replace('%quality%', quality)
    return await this.executeScript(script)
  }

  async renderAnimation(params) {
    const { design, motion, quality = 'proxy', fps = 15 } = params
    const duration = motion?.timing?.sceneDuration || 4
    const compId = await this.createComp('Animation Preview', 1920, 1080, duration, fps)
    const script = this._buildScript('renderAnimation')
      .replace('%compId%', compId)
      .replace('%quality%', quality)
      .replace('%fps%', fps)
    return await this.executeScript(script)
  }

  async getCompInfo(compId) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        JSON.stringify({
          id: comp.id,
          name: comp.name,
          width: comp.width,
          height: comp.height,
          duration: comp.duration,
          frameRate: comp.frameRate,
          numLayers: comp.layers.length
        });
      } else {
        "Error: Comp not found";
      }
    `
    const result = await this.executeScript(script)
    return typeof result === 'string' ? JSON.parse(result) : result
  }

  destroy() {
    this.scripts.clear()
    this.host?.disconnect()
  }
}