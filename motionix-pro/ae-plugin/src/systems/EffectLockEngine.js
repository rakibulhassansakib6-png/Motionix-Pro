export class EffectLockEngine {
  constructor(plugin) {
    this.plugin = plugin
    this.locks = new Map()
    this.lockModes = ['position', 'rotation', 'scale', 'depth', 'motion', 'full']
  }

  async initialize() {
    this.ae = this.plugin.ae
  }

  async lock(layerId, effectName, mode = 'position', controllerTarget = null) {
    if (!this.lockModes.includes(mode)) {
      throw new Error(`Invalid lock mode: ${mode}. Valid: ${this.lockModes.join(', ')}`)
    }

    const lockId = `${layerId}_${effectName}_${Date.now()}`
    const lockConfig = {
      id: lockId,
      layerId,
      effectName,
      mode,
      controllerTarget,
      expressions: {},
      active: true,
      createdAt: Date.now()
    }

    const expressions = this._buildLockExpressions(layerId, effectName, mode, controllerTarget)
    lockConfig.expressions = expressions

    const script = this._generateLockScript(layerId, effectName, expressions)
    await this.ae.executeScript(script)

    this.locks.set(lockId, lockConfig)
    return lockConfig
  }

  _buildLockExpressions(layerId, effectName, mode, controllerTarget) {
    const expressions = {}

    if (mode === 'position' || mode === 'full') {
      expressions.posX = `
        var target = ${controllerTarget ? `thisComp.layer("${controllerTarget}")` : 'thisLayer'};
        var delta = target.transform.position[0] - ${this._defaultPos(layerId)}[0];
        value + delta * 0.1;
      `
      expressions.posY = `
        var target = ${controllerTarget ? `thisComp.layer("${controllerTarget}")` : 'thisLayer'};
        var delta = target.transform.position[1] - ${this._defaultPos(layerId)}[1];
        value + delta * 0.1;
      `
    }

    if (mode === 'rotation' || mode === 'full') {
      expressions.rotation = `
        var target = ${controllerTarget ? `thisComp.layer("${controllerTarget}")` : 'thisLayer'};
        value + target.transform.rotation * 0.5;
      `
    }

    if (mode === 'scale' || mode === 'full') {
      expressions.scale = `
        var target = ${controllerTarget ? `thisComp.layer("${controllerTarget}")` : 'thisLayer'};
        var s = target.transform.scale;
        var defaultScale = [100, 100];
        [value[0] * (s[0] / defaultScale[0]), value[1] * (s[1] / defaultScale[1])];
      `
    }

    if (mode === 'depth' || mode === 'full') {
      expressions.zDepth = `
        var camera = thisComp.activeCamera;
        if (camera) {
          var layerPos = thisLayer.toWorld([0, 0, 0]);
          var cameraPos = camera.toWorld([0, 0, 0]);
          value + length(cameraPos, layerPos) * 0.02;
        } else {
          value;
        }
      `
    }

    if (mode === 'motion' || mode === 'full') {
      expressions.velocity = `
        var v = thisLayer.transform.position.velocity;
        var speed = length(v);
        value + speed * 0.05;
      `
    }

    return expressions
  }

  _generateLockScript(layerId, effectName, expressions) {
    const lines = []
    lines.push(`var comp = app.project.activeItem;`)
    lines.push(`var layer = comp.layer(${layerId});`)

    for (const [prop, expr] of Object.entries(expressions)) {
      lines.push(`layer.effect("${effectName}").property("${prop}").expression = ${JSON.stringify(expr)};`)
    }

    return lines.join('\n')
  }

  _defaultPos(layerId) {
    return [960, 540]
  }

  async createController(compId, name, initialValues = {}) {
    const script = `
      var comp = app.project.item(${compId});
      var ctrl = comp.layers.addNull();
      ctrl.name = "${name}";
      ctrl.property("ADBE Effect Parade").addProperty("ADBE Slider Control").name = "Intensity";
      ctrl.effect("Intensity")("ADBE Slider Control-0001").setValue(${initialValues.intensity || 50});
      ctrl.property("ADBE Effect Parade").addProperty("ADBE Slider Control").name = "Spread";
      ctrl.effect("Spread")("ADBE Slider Control-0001").setValue(${initialValues.spread || 100});
    `
    return await this.ae.executeScript(script)
  }

  async unlock(lockId) {
    const lock = this.locks.get(lockId)
    if (!lock) throw new Error(`Lock not found: ${lockId}`)

    const script = `
      var comp = app.project.activeItem;
      var layer = comp.layer(${lock.layerId});
      ${Object.keys(lock.expressions).map(prop =>
        `layer.effect("${lock.effectName}").property("${prop}").expression = "";`
      ).join('\n')}
    `

    await this.ae.executeScript(script)
    lock.active = false
    this.locks.delete(lockId)
    return { unlocked: true }
  }

  async unlockAll() {
    for (const lockId of this.locks.keys()) {
      await this.unlock(lockId)
    }
    return { unlocked: this.locks.size }
  }

  getActiveLocks() {
    const active = []
    for (const [id, lock] of this.locks) {
      active.push({
        id: lock.id,
        layerId: lock.layerId,
        effectName: lock.effectName,
        mode: lock.mode,
        active: lock.active
      })
    }
    return active
  }

  async createCinematicGlowRig(compId) {
    const script = `
      var comp = app.project.item(${compId});
      var glowCtrl = comp.layers.addNull();
      glowCtrl.name = "Glow Controller";
      var intensity = glowCtrl.property("ADBE Effect Parade").addProperty("ADBE Slider Control");
      intensity.name = "Glow Intensity";
      intensity.property("ADBE Slider Control-0001").setValue(25);
      var radius = glowCtrl.property("ADBE Effect Parade").addProperty("ADBE Slider Control");
      radius.name = "Glow Radius";
      radius.property("ADBE Slider Control-0001").setValue(15);
      var threshold = glowCtrl.property("ADBE Effect Parade").addProperty("ADBE Slider Control");
      threshold.name = "Glow Threshold";
      threshold.property("ADBE Slider Control-0001").setValue(40);
    `
    return await this.ae.executeScript(script)
  }

  destroy() {
    this.locks.clear()
  }
}