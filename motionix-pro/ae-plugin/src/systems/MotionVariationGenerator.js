// MotionVariationGenerator - Generates procedural variations of existing motion plans
export class MotionVariationGenerator {
  constructor(plugin) {
    this.plugin = plugin
  }

  async initialize() {
    return this
  }

  generateVariations(plan, count, strategy) {
    const variations = []
    for (let i = 0; i < count; i++) {
      variations.push(this._applyVariation(plan, i, count, strategy))
    }
    return variations
  }

  _applyVariation(base, index, total, strategy) {
    const variation = JSON.parse(JSON.stringify(base))
    switch (strategy) {
      case 'timing':
        this._varyTiming(variation, index, total)
        break
      case 'amplitude':
        this._varyAmplitude(variation, index, total)
        break
      case 'easing':
        this._varyEasing(variation, index)
        break
      case 'offset':
        this._varyOffset(variation, index, total)
        break
      case 'chaos':
        this._varyChaos(variation, index)
        break
      default:
        this._varyMulti(variation, index, total)
    }
    return variation
  }

  _varyTiming(plan, index, total) {
    const factor = 0.5 + (index / Math.max(total - 1, 1))
    if (plan.timing) plan.timing.baseDuration *= factor
    if (plan.metadata) plan.metadata.duration *= factor
    if (plan.behaviors) {
      plan.behaviors.forEach(b => {
        if (b.duration) b.duration *= factor
      })
    }
  }

  _varyAmplitude(plan, index, total) {
    const factor = 0.3 + (index / Math.max(total - 1, 1)) * 1.4
    if (plan.behaviors) {
      plan.behaviors.forEach(b => {
        if (b.from !== undefined && typeof b.from === 'number') b.from *= factor
        if (b.to !== undefined && typeof b.to === 'number') b.to *= factor
        if (Array.isArray(b.from)) b.from = b.from.map(v => v * factor)
        if (Array.isArray(b.to)) b.to = b.to.map(v => v * factor)
      })
    }
  }

  _varyEasing(plan, index) {
    const easings = ['ease_out', 'ease_in_out', 'ease_out_back', 'ease_out_quad', 'sine_out', 'bounce']
    if (plan.behaviors) {
      plan.behaviors.forEach(b => {
        b.easing = easings[(index + easings.indexOf(b.easing || 'ease_out') + 1) % easings.length]
      })
    }
  }

  _varyOffset(plan, index, total) {
    const offset = (index / total) * 0.3
    if (plan.timing) {
      plan.timing.offsets = plan.timing.offsets?.map(o => o + offset)
    }
    if (plan.layers) {
      plan.layers.forEach(l => { l.offset = (l.offset || 0) + offset })
    }
  }

  _varyChaos(plan, index) {
    const seed = index * 100
    if (plan.behaviors) {
      plan.behaviors.forEach(b => {
        if (typeof b.duration === 'number') {
          b.duration *= 0.7 + ((seed * 13) % 60) / 100
        }
        if (b.from !== undefined && typeof b.from === 'number') {
          b.from += (seed * 7 % 20) - 10
        }
        if (b.to !== undefined && typeof b.to === 'number') {
          b.to += (seed * 11 % 20) - 10
        }
      })
    }
  }

  _varyMulti(plan, index) {
    this._varyTiming(plan, index, 5)
    this._varyAmplitude(plan, index, 5)
    this._varyEasing(plan, index)
  }

  createProceduralNoise(baseValue, variance, seed) {
    const noise = ((seed * 9301 + 49297) % 233280) / 233280
    return baseValue + (noise - 0.5) * 2 * variance
  }

  createRandomizedKeyframe(baseKeyframes, variance) {
    return baseKeyframes.map((kf, i) => ({
      ...kf,
      value: this.createProceduralNoise(
        typeof kf.value === 'number' ? kf.value : kf.value[0],
        variance,
        i * 100
      )
    }))
  }

  destroy() {}
}
