// CompositionExportParser - Parses composition export settings and output modules
export class CompositionExportParser {
  constructor(plugin) {
    this.plugin = plugin
    this.ae = this.plugin.ae
  }

  async initialize() {
    return this
  }

  async getExportSettings(compId) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        JSON.stringify({
          width: comp.width,
          height: comp.height,
          frameRate: comp.frameRate,
          duration: comp.duration,
          pixelAspect: comp.pixelAspect,
          frameDuration: comp.frameDuration,
          workAreaStart: comp.workAreaStart,
          workAreaDuration: comp.workAreaDuration,
          bgColor: comp.bgColor
        });
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async getRenderQueueItems(compId) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var items = [];
        var rq = app.project.renderQueue;
        for (var i = 1; i <= rq.numItems; i++) {
          var rqItem = rq.item(i);
          if (rqItem.comp.id === comp.id) {
            var om = rqItem.outputModule(1);
            items.push({
              index: i,
              name: rqItem.name,
              status: rqItem.status,
              elapsed: rqItem.elapsed,
              skip: rqItem.skip,
              startTime: rqItem.startTime,
              duration: rqItem.duration,
              outputFile: om ? om.file.toString() : null,
              outputFormat: om ? om.format : null,
              includesVideo: rqItem.includeInProject
            });
          }
        }
        JSON.stringify(items);
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async addToRenderQueue(compId, outputPath, format) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var rqItem = app.project.renderQueue.items.add(comp);
        rqItem.name = comp.name;
        var om = rqItem.outputModule(1);
        if (om) {
          om.file = new File("${outputPath}");
          if ("${format}") {
            om.format = "${format}";
          }
        }
        JSON.stringify({
          index: rqItem.id,
          name: rqItem.name,
          status: rqItem.status
        });
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async getOutputModuleSettings(compId, rqItemIndex) {
    const script = `
      var rqItem = app.project.renderQueue.item(${rqItemIndex});
      if (rqItem && rqItem.comp.id === ${compId}) {
        var om = rqItem.outputModule(1);
        if (om) {
          JSON.stringify({
            format: om.format,
            file: om.file ? om.file.toString() : null,
            postRenderAction: om.postRenderAction,
            includeInProject: rqItem.includeInProject,
            embedProfile: om.embedProfile,
            maxDepth: om.maxDepth,
            stereoOutput: om.stereoOutput
          });
        }
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async getCompositionFootage(compId) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var files = [];
        for (var i = 1; i <= comp.layers.length; i++) {
          var layer = comp.layer(i);
          if (layer && layer.source) {
            var src = layer.source;
            if (src instanceof FootageItem && src.file) {
              files.push({
                layerIndex: i,
                layerName: layer.name,
                filePath: src.file.toString(),
                footageType: src.footageType,
                duration: src.duration,
                width: src.width,
                height: src.height
              });
            }
          }
        }
        JSON.stringify(files);
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async getCompositionStats(compId) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var stats = {
          totalLayers: comp.layers.length,
          videoLayers: 0,
          audioLayers: 0,
          shapeLayers: 0,
          textLayers: 0,
          solidLayers: 0,
          nullLayers: 0,
          adjustmentLayers: 0,
          precomps: 0,
          totalEffects: 0,
          totalKeyframes: 0,
          totalExpressions: 0
        };
        for (var i = 1; i <= comp.layers.length; i++) {
          var layer = comp.layer(i);
          if (layer.hasVideo) stats.videoLayers++;
          if (layer.hasAudio) stats.audioLayers++;
          if (layer.matchName.indexOf("Shape") >= 0) stats.shapeLayers++;
          if (layer.matchName.indexOf("Text") >= 0) stats.textLayers++;
          if (layer.matchName.indexOf("Solid") >= 0) stats.solidLayers++;
          if (layer.isNull) stats.nullLayers++;
          if (layer.adjustmentLayer) stats.adjustmentLayers++;
          if (layer.source instanceof CompItem) stats.precomps++;
          if (layer.Effects) stats.totalEffects += layer.Effects.numProperties;
        }
        JSON.stringify(stats);
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  destroy() {
    // Cleanup handled by parent
  }
}
