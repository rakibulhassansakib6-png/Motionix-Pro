const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const PREVIEWS_DIR = path.resolve(__dirname, '../../data/previews')

class SnapshotService {
  constructor() {
    this.cache = new Map()
    this._ensureDir()
  }

  _ensureDir() {
    if (!fs.existsSync(PREVIEWS_DIR)) {
      fs.mkdirSync(PREVIEWS_DIR, { recursive: true })
    }
  }

  generateId() {
    return 'snap_' + Date.now() + '_' + crypto.randomBytes(4).toString('hex')
  }

  getOutputPath(snapshotId, ext = 'png') {
    return path.join(PREVIEWS_DIR, `${snapshotId}.${ext}`)
  }

  getUrlPath(snapshotId, ext = 'png') {
    return `/previews/${snapshotId}.${ext}`
  }

  buildSnapshotScript(compName, snapshotId, outputPath) {
    const escapedPath = outputPath.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
    return `
try {
  var comp = app.project.activeItem;
  if (!comp || !(comp instanceof CompItem)) {
    var comps = app.project.items;
    for (var i = 1; i <= comps.length; i++) {
      var item = comps[i];
      if (item instanceof CompItem && item.name === "${compName.replace(/"/g, '\\"')}") {
        comp = item;
        break;
      }
    }
  }
  if (comp && comp instanceof CompItem && comp.openFrame) {
    comp.openFrame(0, false);
    var file = new File("${escapedPath}");
    var frame = comp.openFrame(0);
    if (frame) {
      frame.saveTo(file);
      frame.close();
      JSON.stringify({ success: true, snapshotId: "${snapshotId}", path: "${escapedPath}", compName: comp.name, compWidth: comp.width, compHeight: comp.height, compDuration: comp.duration, layerCount: comp.numLayers });
    } else {
      JSON.stringify({ success: false, error: "Could not open frame" });
    }
  } else {
    var rqItem = app.project.renderQueue.items.add(comp);
    if (rqItem) {
      var om = rqItem.outputModule(1);
      var file = new File("${escapedPath}");
      om.file = file;
      om.applyTemplate("PNG Sequence");
      try { om.remove() } catch(e) {}
      rqItem.render = false;
      rqItem.skipFrames = 0;
      rqItem.camera = comp.selectedProperties;
      app.project.renderQueue.render();
      JSON.stringify({ success: true, snapshotId: "${snapshotId}", path: "${escapedPath}", compName: comp.name, compWidth: comp.width, compHeight: comp.height, compDuration: comp.duration, layerCount: comp.numLayers });
    } else {
      JSON.stringify({ success: false, error: "Could not add comp to render queue" });
    }
  }
} catch (e) {
  JSON.stringify({ success: false, error: e.toString(), snapshotId: "${snapshotId}" });
}
`
  }

  buildHierarchyScript() {
    return `
try {
  var comp = app.project.activeItem;
  if (!comp || !(comp instanceof CompItem)) {
    JSON.stringify({ success: false, error: "No active comp" });
  } else {
    var result = {
      compName: comp.name,
      compWidth: comp.width,
      compHeight: comp.height,
      compDuration: comp.duration,
      compFrameRate: comp.frameRate,
      layerCount: comp.numLayers,
      layers: [],
      folders: []
    };
    for (var i = 1; i <= comp.numLayers; i++) {
      var layer = comp.layer(i);
      var layerInfo = {
        index: i,
        name: layer.name,
        type: layer.matchName || "unknown",
        enabled: layer.enabled,
        locked: layer.locked,
        shy: layer.shy,
        solo: layer.solo,
        hasVideo: layer.hasVideo,
        hasAudio: layer.hasAudio,
        inPoint: layer.inPoint,
        outPoint: layer.outPoint,
        startTime: layer.startTime,
        stretch: layer.stretch,
        opacity: layer.opacity,
        properties: []
      };
      try {
        var transform = layer.property("ADBE Transform Group");
        if (transform) {
          for (var pi = 1; pi <= transform.numProperties; pi++) {
            var prop = transform.property(pi);
            if (prop && prop.numKeys > 0) {
              var propInfo = { name: prop.name, keyframeCount: prop.numKeys };
              var keyframes = [];
              for (var ki = 1; ki <= prop.numKeys; ki++) {
                keyframes.push({ index: ki, time: prop.keyTime(ki), value: prop.keyValue(ki).toString() });
              }
              propInfo.keyframes = keyframes;
              layerInfo.properties.push(propInfo);
            }
          }
        }
      } catch(e) {}
      result.layers.push(layerInfo);
    }
    var folders = app.project.items;
    for (var fi = 1; fi <= folders.length; fi++) {
      var item = folders[fi];
      if (item instanceof FolderItem) {
        result.folders.push({ index: fi, name: item.name, numItems: item.numItems });
      }
    }
    JSON.stringify(result);
  }
} catch (e) {
  JSON.stringify({ success: false, error: e.toString() });
}
`
  }

  saveBase64Image(snapshotId, base64Data) {
    const ext = base64Data.startsWith('/9j') ? 'jpg' : 'png'
    const outputPath = this.getOutputPath(snapshotId, ext)
    const buffer = Buffer.from(base64Data, 'base64')
    fs.writeFileSync(outputPath, buffer)
    return {
      snapshotId,
      path: outputPath,
      url: this.getUrlPath(snapshotId, ext),
      size: buffer.length
    }
  }

  getSnapshot(snapshotId) {
    const pngPath = this.getOutputPath(snapshotId, 'png')
    const jpgPath = this.getOutputPath(snapshotId, 'jpg')
    if (fs.existsSync(pngPath)) return { path: pngPath, url: this.getUrlPath(snapshotId, 'png') }
    if (fs.existsSync(jpgPath)) return { path: jpgPath, url: this.getUrlPath(snapshotId, 'jpg') }
    return null
  }

  getLatestSnapshots(limit = 10) {
    const cacheKey = 'latest_snapshots'
    const cached = this.cache.get(cacheKey)
    if (cached && (Date.now() - cached.timestamp) < 5000) {
      return cached.data.slice(0, limit)
    }
    try {
      const files = fs.readdirSync(PREVIEWS_DIR)
        .filter(f => f.match(/\.(png|jpg)$/))
        .map(f => ({
          snapshotId: f.replace(/\.(png|jpg)$/, ''),
          url: `/previews/${f}`,
          path: path.join(PREVIEWS_DIR, f),
          mtime: fs.statSync(path.join(PREVIEWS_DIR, f)).mtimeMs
        }))
        .sort((a, b) => b.mtime - a.mtime)
        .slice(0, limit)
      this.cache.set(cacheKey, { data: files, timestamp: Date.now() })
      return files
    } catch {
      return []
    }
  }

  destroy() {
    this.cache.clear()
  }
}

module.exports = { SnapshotService }
