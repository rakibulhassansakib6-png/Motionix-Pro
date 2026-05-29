export class TimelineGenerator {
  constructor(plugin) {
    this.plugin = plugin
    this.timelines = new Map()
  }

  async initialize() {
    this.ae = this.plugin.ae
  }

  async build(params) {
    const { design, motion, preview } = params
    const timeline = await this.ae.executeScript(this._buildCompositionScript(design, motion))
    await this._organizeProject(timeline)
    await this._applyMotion(timeline, motion)
    await this._applyEffects(timeline, design)
    await this._setupControllers(timeline)
    this.timelines.set(timeline.id, timeline)
    return timeline
  }

  _buildCompositionScript(design, motion) {
    return `
      var comp = app.project.items.addComp("Motionix Pro - Main", 1920, 1080, 1, ${motion.timing.sceneDuration || 10}, 24);
      comp.bgColor = [0.05, 0.05, 0.1];
      var folder = app.project.items.addFolder("Motionix Pro - Assets");
      var scenes = app.project.items.addFolder("Scenes");
      var controllers = app.project.items.addFolder("Controllers");
      var typography = app.project.items.addFolder("Typography");
      comp;
    `
  }

  async _organizeProject(timeline) {
    const script = `
      var folders = ["Assets", "Scenes", "Controllers", "Typography", "Cameras", "VFX", "Audio", "Precomps"];
      for (var i = 0; i < folders.length; i++) {
        app.project.items.addFolder("Motionix - " + folders[i]);
      }
    `
    await this.ae.executeScript(script)
  }

  async _applyMotion(timeline, motion) {
    const script = `
      var comp = app.project.item(${timeline.id});
      var nullLayer = comp.layers.addNull();
      nullLayer.name = "Motion Controller";
      nullLayer.position.setValueAtTime(0, [960, 540, 0]);
      nullLayer.position.setValueAtTime(${motion.timing.sceneDuration}, [960, 540, 50]);
    `
    await this.ae.executeScript(script)
  }

  async _applyEffects(timeline, design) {
    const effects = design.effects || {}
    const scriptParts = []
    if (effects.glow) {
      scriptParts.push(`
        var adjLayer = comp.layers.addAdjustmentLayer();
        adjLayer.name = "Cinematic Glow";
        var glow = adjLayer.property("ADBE Effect Parade").addProperty("ADBE Glo2");
        glow.property("ADBE Glo2-0001").setValue(30);
        glow.property("ADBE Glo2-0002").setValue(0.5);
      `)
    }
    if (scriptParts.length > 0) {
      await this.ae.executeScript(scriptParts.join('\n'))
    }
  }

  async _setupControllers(timeline) {
    const script = `
      var comp = app.project.item(${timeline.id});
      var masterCtrl = comp.layers.addNull();
      masterCtrl.name = "Master Controller";
      var slider = masterCtrl.property("ADBE Effect Parade").addProperty("ADBE Slider Control");
      slider.name = "Motion Intensity";
    `
    await this.ae.executeScript(script)
  }

  async addLayer(layerConfig) {
    const { type, name, content, properties, parent } = layerConfig
    const typeMap = {
      text: 'addText',
      shape: 'addShape',
      solid: 'addSolid',
      null: 'addNull',
      camera: 'addCamera',
      light: 'addLight',
      image: 'addFootage'
    }
    const method = typeMap[type]
    if (!method) throw new Error(`Unknown layer type: ${type}`)
    return await this.ae.executeScript(`
      var comp = app.project.activeItem;
      var layer = comp.${method}();
      layer.name = "${name}";
    `)
  }

  destroy() {
    this.timelines.clear()
  }
}