// ProceduralMotionComposer - Composes procedural motion curves from behavior definitions
export class ProceduralMotionComposer {
  constructor(plugin) {
    this.plugin = plugin
  }

  async initialize() {
    return this
  }

  compose(behavior, layerCount) {
    const plan = {
      type: behavior.type,
      layers: [],
      totalDuration: 0,
      keyframeCount: 0
    }
    const count = layerCount || 1
    for (let i = 0; i < count; i++) {
      const layerPlan = this._composeForLayer(behavior, i, count)
      plan.layers.push(layerPlan)
      if (layerPlan.duration > plan.totalDuration) {
        plan.totalDuration = layerPlan.duration
      }
      plan.keyframeCount += layerPlan.keyframes.length
    }
    return plan
  }

  _composeForLayer(behavior, index, total) {
    const layerPlan = {
      layerIndex: index + 1,
      offset: index * (behavior.stagger?.delay || 0),
      duration: behavior.duration || 1,
      properties: {},
      keyframes: []
    }
    if (behavior.type === 'transform' || behavior.type === 'ui') {
      this._addTransformProperties(layerPlan, behavior)
    } else if (behavior.type === 'opacity') {
      this._addOpacityProperty(layerPlan, behavior)
    } else if (behavior.type === 'scale') {
      this._addScaleProperty(layerPlan, behavior)
    } else if (behavior.type === 'position') {
      this._addPositionProperty(layerPlan, behavior)
    } else if (behavior.type === 'rotation') {
      this._addRotationProperty(layerPlan, behavior)
    } else if (behavior.type === 'kinetic_typography' && behavior.stages) {
      behavior.stages.forEach(stage => this._addStage(layerPlan, stage))
    } else if (behavior.variations) {
      this._addVariationalProperty(layerPlan, behavior)
    }
    return layerPlan
  }

  _addTransformProperties(plan, behavior) {
    if (behavior.position) {
      plan.properties.position = {
        keyframes: this._buildKeyframes(behavior.position.from, behavior.position.to, plan.duration, behavior.easing)
      }
    }
    if (behavior.scale) {
      plan.properties.scale = {
        keyframes: this._buildKeyframes(behavior.scale.from, behavior.scale.to, plan.duration, behavior.easing)
      }
    }
    if (behavior.rotation) {
      plan.properties.rotation = {
        keyframes: this._buildKeyframes(behavior.rotation.from, behavior.rotation.to, plan.duration, behavior.easing)
      }
    }
    if (behavior.opacity) {
      plan.properties.opacity = {
        keyframes: this._buildKeyframes(behavior.opacity.from, behavior.opacity.to, plan.duration, behavior.easing)
      }
    }
  }

  _addOpacityProperty(plan, behavior) {
    plan.properties.opacity = {
      keyframes: this._buildKeyframes(behavior.from, behavior.to, plan.duration, behavior.easing)
    }
  }

  _addScaleProperty(plan, behavior) {
    const from = behavior.from || [0, 0]
    const to = behavior.to || [100, 100]
    if (behavior.overshoot) {
      plan.properties.scale = {
        keyframes: this._buildOvershootKeyframes(from, behavior.overshoot, to, plan.duration, behavior)
      }
    } else {
      plan.properties.scale = {
        keyframes: this._buildKeyframes(from, to, plan.duration, behavior.easing)
      }
    }
  }

  _addPositionProperty(plan, behavior) {
    const axis = behavior.axis || 'y'
    const fromVal = behavior.from || 0
    const toVal = behavior.to || 0
    plan.properties.position = {
      axis,
      keyframes: this._buildKeyframes(fromVal, toVal, plan.duration, behavior.easing)
    }
  }

  _addRotationProperty(plan, behavior) {
    plan.properties.rotation = {
      keyframes: this._buildKeyframes(behavior.from || 0, behavior.to || 360, plan.duration, behavior.easing)
    }
  }

  _addStage(plan, stage) {
    plan.properties[stage.property] = {
      keyframes: this._buildKeyframes(stage.from, stage.to, stage.duration, stage.easing)
    }
  }

  _addVariationalProperty(plan, behavior) {
    for (const v of behavior.variations) {
      const prop = v.axis === 'x' || v.axis === 'y' ? 'position' : behavior.type
      plan.properties[prop] = {
        variations: v,
        loop: behavior.loop
      }
    }
  }

  _buildKeyframes(from, to, duration, easing) {
    const keyframes = [
      { time: 0, value: from, easing: easing || 'ease_out' }
    ]
    if (duration > 0) {
      keyframes.push({
        time: duration,
        value: to,
        easing: easing || 'ease_out'
      })
    }
    return keyframes
  }

  _buildOvershootKeyframes(from, overshoot, to, duration, behavior) {
    const t = behavior.tension || 180
    const midTime = duration * 0.6
    return [
      { time: 0, value: from, easing: 'ease_out' },
      { time: midTime, value: overshoot, easing: 'ease_out' },
      { time: duration, value: to, easing: 'spring' }
    ]
  }

  destroy() {}
}
