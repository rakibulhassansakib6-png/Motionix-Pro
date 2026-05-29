// TimelineAnalysisEngine - Analyzes composition timeline structure and markers
export class TimelineAnalysisEngine {
  constructor(plugin) {
    this.plugin = plugin
    this.ae = this.plugin.ae
  }

  async initialize() {
    return this
  }

  async getTimelineInfo(compId) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        JSON.stringify({
          duration: comp.duration,
          frameRate: comp.frameRate,
          frameDuration: comp.frameDuration,
          numLayers: comp.layers.length,
          width: comp.width,
          height: comp.height,
          workAreaStart: comp.workAreaStart,
          workAreaDuration: comp.workAreaDuration,
          displayStartTime: comp.displayStartTime,
          hasVideo: comp.hasVideo,
          hasAudio: comp.hasAudio
        });
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async getMarkers(compId) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var markers = [];
        if (comp.markerProperty) {
          var mp = comp.markerProperty;
          for (var i = 1; i <= mp.numKeys; i++) {
            markers.push({
              time: mp.keyTime(i),
              value: mp.keyValue(i),
              index: i
            });
          }
        }
        JSON.stringify(markers);
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async getWorkArea(compId) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        JSON.stringify({
          start: comp.workAreaStart,
          duration: comp.workAreaDuration,
          end: comp.workAreaStart + comp.workAreaDuration
        });
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async setWorkArea(compId, startTime, duration) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        comp.workAreaStart = ${startTime};
        comp.workAreaDuration = ${duration};
      }
    `
    return await this.ae.executeScript(script)
  }

  async timeToFrame(compId, timeInSeconds) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        comp.timeToFrames(${timeInSeconds});
      }
    `
    return await this.ae.executeScript(script)
  }

  async frameToTime(compId, frameNumber) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        comp.frameToTime(${frameNumber});
      }
    `
    return await this.ae.executeScript(script)
  }

  async getCurrentTime(compId) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        JSON.stringify({
          time: comp.time,
          frame: comp.frame
        });
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async setCurrentTime(compId, time) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        comp.time = ${time};
      }
    `
    return await this.ae.executeScript(script)
  }

  async getLayerTimes(compId) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layers = [];
        for (var i = 1; i <= comp.layers.length; i++) {
          var layer = comp.layer(i);
          layers.push({
            index: layer.index,
            name: layer.name,
            inPoint: layer.inPoint,
            outPoint: layer.outPoint,
            startTime: layer.startTime,
            stretch: layer.stretch,
            duration: layer.outPoint - layer.inPoint,
            enabled: layer.enabled
          });
        }
        JSON.stringify(layers);
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async getTimeRemapInfo(compId, layerIndex) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer && layer.timeRemapEnabled) {
          var tr = layer.property("Time Remap");
          var data = { enabled: true, keys: [] };
          for (var i = 1; i <= tr.numKeys; i++) {
            data.keys.push({
              time: tr.keyTime(i),
              value: tr.keyValue(i)
            });
          }
          JSON.stringify(data);
        } else {
          JSON.stringify({ enabled: false });
        }
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async getAudioInfo(compId, layerIndex) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var layer = comp.layer(${layerIndex});
        if (layer && layer.hasAudio) {
          JSON.stringify({
            hasAudio: layer.hasAudio,
            audioEnabled: layer.audioEnabled,
            audioLevels: layer.property("Audio Levels") ? true : false,
            stereo: layer.stereo ? true : false
          });
        } else {
          JSON.stringify({ hasAudio: false });
        }
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  destroy() {
    // Cleanup handled by parent
  }
}
