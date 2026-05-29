// DynamicSpeedController - Controls and modulates animation speed dynamically
export class DynamicSpeedController {
  constructor(plugin) {
    this.plugin = plugin
  }

  async initialize() {
    return this
  }

  modulate(plan, speedCurve) {
    const modulated = JSON.parse(JSON.stringify(plan))
    if (modulated.timing) {
      modulated.timing.baseDuration = this._applySpeedFactor(modulated.timing.baseDuration, speedCurve)
      if (modulated.timing.offsets) {
        modulated.timing.offsets = modulated.timing.offsets.map(o => this._applySpeedFactor(o, speedCurve))
      }
      if (modulated.timing.segments) {
        modulated.timing.segments = modulated.timing.segments.map(s => ({
          ...s,
          duration: this._applySpeedFactor(s.duration, speedCurve),
          endTime: s.startTime + this._applySpeedFactor(s.duration, speedCurve)
        }))
      }
    }
    if (modulated.behaviors) {
      modulated.behaviors = modulated.behaviors.map(b => ({
        ...b,
        duration: this._applySpeedFactor(b.duration, speedCurve)
      }))
    }
    return modulated
  }

  _applySpeedFactor(duration, speedCurve) {
    if (typeof speedCurve === 'number') return duration / Math.max(0.1, speedCurve)
    if (typeof speedCurve === 'function') return speedCurve(duration)
    return duration
  }

  createSpeedCurve(type, params) {
    switch (type) {
      case 'constant': return params.speed || 1
      case 'ease_in': return t => 0.3 + t * 1.7
      case 'ease_out': return t => 1.7 - t * 1.4
      case 'bounce': return t => 1 + Math.sin(t * Math.PI * 3) * 0.3
      case 'pulse': return t => 0.7 + Math.sin(t * Math.PI * 2) * 0.3
      case 'accelerate': return t => 0.2 + t * 1.8
      case 'decelerate': return t => 2.0 - t * 1.8
      case 'custom':
        return params.curve || (t => 1)
      default: return 1
    }
  }

  createRamp(startSpeed, endSpeed, duration) {
    return t => startSpeed + (endSpeed - startSpeed) * Math.min(t / duration, 1)
  }

  createOscillator(baseSpeed, amplitude, frequency) {
    return t => baseSpeed + Math.sin(t * Math.PI * 2 * frequency) * amplitude
  }

  applyEaseInOut(plan, easeStrength) {
    const strength = easeStrength || 0.3
    if (plan.timing?.segments) {
      plan.timing.segments = plan.timing.segments.map(s => ({
        ...s,
        easeInDuration: s.duration * strength,
        easeOutDuration: s.duration * strength,
        sustainDuration: s.duration * (1 - strength * 2)
      }))
    }
    return plan
  }

  applyTimeScale(plan, scale) {
    if (plan.timing?.segments) {
      plan.timing.segments = plan.timing.segments.map(s => ({
        ...s,
        duration: s.duration * scale,
        endTime: s.startTime + s.duration * scale
      }))
    }
    plan.timing.totalDuration *= scale
    return plan
  }

  computeSpeedProfile(layerCount, totalDuration) {
    const profile = []
    for (let i = 0; i < layerCount; i++) {
      const progress = i / Math.max(layerCount - 1, 1)
      profile.push({
        layerIndex: i + 1,
        speedFactor: 0.5 + progress * 1.0,
        scaledDuration: totalDuration / (0.5 + progress * 1.0)
      })
    }
    return profile
  }

  destroy() {}
}
