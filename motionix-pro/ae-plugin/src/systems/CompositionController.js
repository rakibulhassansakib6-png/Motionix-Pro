// CompositionController - Manages After Effects composition operations
export class CompositionController {
  constructor(plugin) {
    this.plugin = plugin
    this.ae = this.plugin.ae
  }

  async initialize() {
    return this
  }

  // Create a new composition
  async createComposition(params) {
    const { name, width = 1920, height = 1080, duration = 10, framerate = 30 } = params
    const compId = await this.ae.createComp(name, width, height, duration, framerate)
    return compId
  }

  // Get composition by ID
  async getComposition(compId) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        JSON.stringify({
          id: comp.id,
          name: comp.name,
          width: comp.width,
          height: comp.height,
          duration: comp.duration,
          frameRate: comp.frameRate
        });
      } else {
        "Error: Comp not found";
      }
    `
    const result = await this.ae.executeScript(script)
    return typeof result === 'string' ? JSON.parse(result) : result
  }

  // List all compositions
  async listCompositions() {
    const script = `
      var projectComps = []
      var items = app.project.items
      for (var i = 1; i <= items.length; i++) {
        var item = items[i]
        if (item instanceof CompItem) {
          projectComps.push({
            id: item.id,
            name: item.name
          })
        }
      }
      JSON.stringify(projectComps)
    `
    return await this.ae.executeScript(script)
  }

  destroy() {
    // Cleanup handled by parent
  }
}