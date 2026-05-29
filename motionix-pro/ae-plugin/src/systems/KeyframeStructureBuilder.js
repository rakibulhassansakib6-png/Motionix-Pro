// KeyframeStructureBuilder - Builds optimized keyframe structures for AE execution
export class KeyframeStructureBuilder {
  constructor(plugin) {
    this.plugin = plugin
  }

  async initialize() {
    return this
  }

  build(composedPlan, timingPlan, easingProfile) {
    const structure = {
      layers: [],
      metadata: {
        totalKeyframes: 0,
        totalDuration: timingPlan.totalDuration,
        layerCount: timingPlan.layerCount
      }
    }
    for (let i = 0; i < composedPlan.layers.length; i++) {
      const layerPlan = composedPlan.layers[i]
      const timing = timingPlan.segments[i]
      const layerStructure = this._buildLayerStructure(layerPlan, timing, easingProfile)
      structure.layers.push(layerStructure)
      structure.metadata.totalKeyframes += layerStructure.keyframeCount
    }
    return structure
  }

  _buildLayerStructure(layerPlan, timing, easingProfile) {
    const keyframes = []
    for (const [property, propData] of Object.entries(layerPlan.properties)) {
      if (propData.keyframes) {
        const mapped = this._mapKeyframes(property, propData.keyframes, timing, easingProfile)
        keyframes.push(...mapped)
      } else if (propData.variations) {
        const vari = this._buildVariationalKeyframes(property, propData, timing)
        keyframes.push(...vari)
      }
    }
    return {
      layerIndex: layerPlan.layerIndex,
      offset: layerPlan.offset,
      keyframes,
      keyframeCount: keyframes.length
    }
  }

  _mapKeyframes(property, keyframes, timing, easingProfile) {
    return keyframes.map(kf => {
      const absoluteTime = timing.startTime + kf.time
      const easing = easingProfile.resolve(kf.easing || 'ease_out')
      return {
        property,
        time: Math.round(absoluteTime * 1000) / 1000,
        value: this._normalizeValue(property, kf.value),
        easing,
        interpolationType: easing.interpolationType
      }
    })
  }

  _buildVariationalKeyframes(property, propData, timing) {
    const v = propData.variations
    const keyframes = []
    const steps = propData.loop ? 60 : 20
    const stepDuration = timing.duration / steps
    for (let i = 0; i <= steps; i++) {
      const t = i * stepDuration
      const phase = (t / timing.duration) * Math.PI * 2 * (v.frequency || 1)
      const offset = Math.sin(phase) * (v.amplitude || 10)
      const baseValue = v.axis === 'x' ? [offset, 0] : [0, offset]
      keyframes.push({
        property: 'position',
        time: Math.round((timing.startTime + t) * 1000) / 1000,
        value: baseValue,
        easing: { interpolationType: 1, bezier: [0, 0, 1, 1] },
        interpolationType: 1
      })
    }
    return keyframes
  }

  _normalizeValue(property, value) {
    if (property === 'opacity') {
      return Math.max(0, Math.min(100, value))
    }
    if (property === 'scale' && Array.isArray(value)) {
      return value.map(v => Math.max(0, v))
    }
    if (property === 'rotation') {
      return value % 360
    }
    return value
  }

  mergeKeyframes(existingKeyframes, newKeyframes) {
    const merged = [...existingKeyframes]
    for (const nk of newKeyframes) {
      const existing = merged.find(
        ek => ek.property === nk.property &&
              Math.abs(ek.time - nk.time) < 0.01
      )
      if (!existing) {
        merged.push(nk)
      }
    }
    return merged.sort((a, b) => a.time - b.time)
  }

  buildJSXScript(structure, compId) {
    let script = `var comp = app.project.item(${compId});\nif (comp && comp instanceof CompItem) {\n`
    for (const layer of structure.layers) {
      for (const kf of layer.keyframes) {
        const valStr = Array.isArray(kf.value) ? `[${kf.value.join(',')}]` : kf.value
        script += `  var layer = comp.layer(${layer.layerIndex});\n`
        script += `  if (layer) {\n`
        script += `    var prop = layer.property("${kf.property}");\n`
        script += `    if (prop) {\n`
        script += `      if (prop.numKeys === 0) {\n`
        script += `        prop.setValueAtTime(${kf.time}, ${valStr});\n`
        script += `      } else {\n`
        script += `        prop.addKey(${kf.time});\n`
        script += `        prop.setValueAtTime(${kf.time}, ${valStr});\n`
        script += `      }\n`
        script += `    }\n`
        script += `  }\n`
      }
    }
    script += `}`
    return script
  }

  destroy() {}
}
