// MotionConstraintSystem - Applies constraints to motion parameters for safe execution
export class MotionConstraintSystem {
  constructor(plugin) {
    this.plugin = plugin
    this.defaults = {
      position: { min: -5000, max: 5000 },
      scale: { min: 0, max: 500 },
      rotation: { min: -720, max: 720 },
      opacity: { min: 0, max: 100 },
      duration: { min: 0.05, max: 30 },
      keyframesPerLayer: { max: 200 },
      layers: { max: 100 }
    }
  }

  async initialize() {
    return this
  }

  constrain(plan) {
    return this._constraintRecursive(plan)
  }

  _constraintRecursive(node) {
    if (!node || typeof node !== 'object') return node
    if (Array.isArray(node)) return node.map(n => this._constraintRecursive(n))
    const constrained = {}
    for (const [key, value] of Object.entries(node)) {
      constrained[key] = this._constrainValue(key, value)
    }
    return constrained
  }

  _constrainValue(key, value) {
    if (key === 'from' || key === 'to') {
      return this._constrainRange(value)
    }
    if (key === 'duration') {
      return Math.max(this.defaults.duration.min, Math.min(this.defaults.duration.max, value))
    }
    if (key === 'opacity') {
      return Math.max(this.defaults.opacity.min, Math.min(this.defaults.opacity.max, value))
    }
    if (key === 'rotation' && typeof value === 'number') {
      return this._wrapRotation(value)
    }
    if (key === 'amplitude' && typeof value === 'number') {
      return Math.min(Math.abs(value), 500)
    }
    if (key === 'frequency' && typeof value === 'number') {
      return Math.max(0.1, Math.min(value, 100))
    }
    if (key === 'stiffness' && typeof value === 'number') {
      return Math.max(1, Math.min(value, 1000))
    }
    if (key === 'damping' && typeof value === 'number') {
      return Math.max(1, Math.min(value, 100))
    }
    if (key === 'mass' && typeof value === 'number') {
      return Math.max(0.1, Math.min(value, 10))
    }
    if (key === 'layerCount' || key === 'count') {
      return Math.max(1, Math.min(this.defaults.layers.max, value))
    }
    if (typeof value === 'object' && value !== null) {
      return this._constraintRecursive(value)
    }
    return value
  }

  _constrainRange(value) {
    if (Array.isArray(value)) {
      return value.map((v, i) => {
        if (i === 0) return Math.max(this.defaults.position.min, Math.min(this.defaults.position.max, v))
        if (i === 1) return Math.max(this.defaults.position.min, Math.min(this.defaults.position.max, v))
        return v
      })
    }
    if (typeof value === 'number') {
      return Math.max(-10000, Math.min(10000, value))
    }
    return value
  }

  _wrapRotation(degrees) {
    if (Math.abs(degrees) > 720) return degrees % 360
    return degrees
  }

  setDefault(key, value) {
    const keys = key.split('.')
    let target = this.defaults
    for (let i = 0; i < keys.length - 1; i++) {
      if (!target[keys[i]]) target[keys[i]] = {}
      target = target[keys[i]]
    }
    target[keys[keys.length - 1]] = value
  }

  validate(plan) {
    const issues = []
    if (plan.behaviors) {
      plan.behaviors.forEach((b, i) => {
        if (b.duration && (b.duration < this.defaults.duration.min || b.duration > this.defaults.duration.max)) {
          issues.push({ path: `behaviors[${i}].duration`, message: 'Duration out of range' })
        }
        if (b.opacity && (b.opacity < 0 || b.opacity > 100)) {
          issues.push({ path: `behaviors[${i}].opacity`, message: 'Opacity out of 0-100 range' })
        }
      })
    }
    return { valid: issues.length === 0, issues }
  }

  destroy() {}
}
