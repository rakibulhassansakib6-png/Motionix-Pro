// RenderQueueInteractionLayer - Manages AE render queue and output processing
export class RenderQueueInteractionLayer {
  constructor(plugin) {
    this.plugin = plugin
    this.ae = this.plugin.ae
  }

  async initialize() {
    return this
  }

  async getRenderQueueStatus() {
    const script = `
      var rq = app.project.renderQueue;
      JSON.stringify({
        canQueueInNotify: rq.canQueueInNotify,
        queueIsEmpty: rq.numItems === 0,
        numItems: rq.numItems,
        rendering: rq.rendering
      });
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async getItemDetails(compId) {
    const script = `
      var comp = app.project.item(${compId});
      if (comp && comp instanceof CompItem) {
        var rq = app.project.renderQueue;
        var items = [];
        for (var i = 1; i <= rq.numItems; i++) {
          var item = rq.item(i);
          items.push({
            index: i,
            name: item.name,
            compId: item.comp ? item.comp.id : null,
            status: item.status,
            elapsed: item.elapsed,
            skip: item.skip,
            startTime: item.startTime,
            duration: item.duration,
            timeSpanStart: item.timeSpanStart,
            timeSpanDuration: item.timeSpanDuration,
            hasEncoded: item.encoded ? item.encoded() : false,
            hasOutput: item.outputModule(1) ? item.outputModule(1).file !== null : false
          });
        }
        JSON.stringify(items);
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async renderItem(itemIndex) {
    const script = `
      var rq = app.project.renderQueue;
      if (rq.numItems >= ${itemIndex}) {
        var item = rq.item(${itemIndex});
        item.render = true;
        JSON.stringify({ status: item.status, rendering: true });
      }
    `
    return await this.ae.executeScript(script)
  }

  async renderAll() {
    const script = `
      var rq = app.project.renderQueue;
      var count = 0;
      for (var i = 1; i <= rq.numItems; i++) {
        if (!rq.item(i).skip) {
          rq.item(i).render = true;
          count++;
        }
      }
      JSON.stringify({ queued: count });
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async stopRendering() {
    const script = `
      app.project.renderQueue.stopRendering();
    `
    return await this.ae.executeScript(script)
  }

  async setOutputFile(itemIndex, filePath) {
    const script = `
      var rq = app.project.renderQueue;
      if (rq.numItems >= ${itemIndex}) {
        var item = rq.item(${itemIndex});
        var om = item.outputModule(1);
        if (om) {
          om.file = new File("${filePath}");
        }
      }
    `
    return await this.ae.executeScript(script)
  }

  async setOutputFormat(itemIndex, format) {
    const script = `
      var rq = app.project.renderQueue;
      if (rq.numItems >= ${itemIndex}) {
        var item = rq.item(${itemIndex});
        var om = item.outputModule(1);
        if (om) {
          om.format = "${format}";
        }
      }
    `
    return await this.ae.executeScript(script)
  }

  async setRenderSettings(itemIndex, settings) {
    const s = JSON.stringify(settings)
    const script = `
      var rq = app.project.renderQueue;
      if (rq.numItems >= ${itemIndex}) {
        var item = rq.item(${itemIndex});
        var rs = item.renderSettings;
        var opts = ${s};
        if (opts.quality !== undefined) rs.quality = opts.quality;
        if (opts.resolution !== undefined) rs.resolution = opts.resolution;
        if (opts.timeSpanStart !== undefined) item.timeSpanStart = opts.timeSpanStart;
        if (opts.timeSpanDuration !== undefined) item.timeSpanDuration = opts.timeSpanDuration;
        if (opts.skip !== undefined) item.skip = opts.skip;
      }
    `
    return await this.ae.executeScript(script)
  }

  async getRenderProgress() {
    const script = `
      var rq = app.project.renderQueue;
      if (rq.rendering) {
        var progress = [];
        for (var i = 1; i <= rq.numItems; i++) {
          var item = rq.item(i);
          if (item.status === RQItemStatus.RENDERING) {
            progress.push({
              index: i,
              name: item.name,
              elapsed: item.elapsed,
              status: item.status
            });
          }
        }
        JSON.stringify({ rendering: true, items: progress });
      } else {
        JSON.stringify({ rendering: false });
      }
    `
    const raw = await this.ae.executeScript(script)
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  }

  async removeFromQueue(itemIndex) {
    const script = `
      var rq = app.project.renderQueue;
      if (rq.numItems >= ${itemIndex}) {
        rq.item(${itemIndex}).remove();
      }
    `
    return await this.ae.executeScript(script)
  }

  async clearQueue() {
    const script = `
      var rq = app.project.renderQueue;
      while (rq.numItems > 0) {
        rq.item(1).remove();
      }
    `
    return await this.ae.executeScript(script)
  }

  destroy() {
    // Cleanup handled by parent
  }
}
