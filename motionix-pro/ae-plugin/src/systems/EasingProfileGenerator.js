// EasingProfileGenerator - Generates easing profiles and bezier curve definitions
export class EasingProfileGenerator {
  constructor(plugin) {
    this.plugin = plugin
    this.profiles = new Map()
  }

  async initialize() {
    this._registerStandardProfiles()
    return this
  }

  _registerStandardProfiles() {
    this.profiles.set('linear', { type: 'linear', bezier: [0, 0, 1, 1] })
    this.profiles.set('ease', { type: 'bezier', bezier: [0.25, 0.1, 0.25, 1] })
    this.profiles.set('ease_in', { type: 'bezier', bezier: [0.42, 0, 1, 1] })
    this.profiles.set('ease_out', { type: 'bezier', bezier: [0, 0, 0.58, 1] })
    this.profiles.set('ease_in_out', { type: 'bezier', bezier: [0.42, 0, 0.58, 1] })
    this.profiles.set('ease_in_back', { type: 'bezier', bezier: [0.6, -0.28, 0.735, 0.045] })
    this.profiles.set('ease_out_back', { type: 'bezier', bezier: [0.175, 0.885, 0.32, 1.275] })
    this.profiles.set('ease_in_out_back', { type: 'bezier', bezier: [0.68, -0.55, 0.265, 1.55] })
    this.profiles.set('ease_in_quad', { type: 'bezier', bezier: [0.55, 0.085, 0.68, 0.53] })
    this.profiles.set('ease_out_quad', { type: 'bezier', bezier: [0.25, 0.46, 0.45, 0.94] })
    this.profiles.set('ease_in_out_quad', { type: 'bezier', bezier: [0.455, 0.03, 0.515, 0.955] })
    this.profiles.set('ease_in_circ', { type: 'bezier', bezier: [0.6, 0.04, 0.98, 0.335] })
    this.profiles.set('ease_out_circ', { type: 'bezier', bezier: [0.075, 0.82, 0.165, 1] })
    this.profiles.set('ease_in_out_circ', { type: 'bezier', bezier: [0.785, 0.135, 0.15, 0.86] })
    this.profiles.set('sine_in', { type: 'bezier', bezier: [0.47, 0, 0.745, 0.715] })
    this.profiles.set('sine_out', { type: 'bezier', bezier: [0.39, 0.575, 0.565, 1] })
    this.profiles.set('sine_in_out', { type: 'bezier', bezier: [0.445, 0.05, 0.55, 0.95] })
    this.profiles.set('bounce', { type: 'bounce', bounces: 3, stiffness: 180, damping: 12 })
    this.profiles.set('spring', { type: 'spring', stiffness: 200, damping: 15, mass: 1 })
    this.profiles.set('elastic', { type: 'elastic', amplitude: 1, period: 0.4 })
    this.profiles.set('step_start', { type: 'step', position: 'start' })
    this.profiles.set('step_end', { type: 'step', position: 'end' })
  }

  get(name) {
    const lower = name.toLowerCase()
    if (this.profiles.has(lower)) return { ...this.profiles.get(lower) }
    return this.profiles.get('ease_out')
  }

  resolve(name) {
    const profile = this.get(name)
    switch (profile.type) {
      case 'linear':
        return { interpolationType: 2, spatialTemporal: false }
      case 'bezier':
        return {
          interpolationType: 1,
          bezier: profile.bezier,
          spatialTemporal: false
        }
      case 'bounce':
        return {
          interpolationType: 1,
          bounce: true,
          bounces: profile.bounces,
          stiffness: profile.stiffness,
          damping: profile.damping
        }
      case 'spring':
        return {
          interpolationType: 1,
          overshoot: true,
          stiffness: profile.stiffness,
          damping: profile.damping,
          mass: profile.mass
        }
      case 'step':
        return { interpolationType: 3, hold: profile.position === 'start' }
      default:
        return { interpolationType: 1, bezier: [0, 0, 0.58, 1] }
    }
  }

  customBezier(cp1x, cp1y, cp2x, cp2y) {
    return { type: 'bezier', bezier: [cp1x, cp1y, cp2x, cp2y] }
  }

  customSpring(stiffness, damping, mass) {
    return { type: 'spring', stiffness, damping, mass }
  }

  customBounce(bounces, stiffness, damping) {
    return { type: 'bounce', bounces, stiffness, damping }
  }

  getBezierForEasing(easingName) {
    const profile = this.get(easingName)
    return profile.bezier || [0, 0, 0.58, 1]
  }

  getAEInterpolationType(easingName) {
    const profile = this.get(easingName)
    const aeTypes = {
      linear: 2, bezier: 1, bounce: 1, spring: 1, step: 3, hold: 3
    }
    return aeTypes[profile.type] || 1
  }

  listProfiles() {
    return Array.from(this.profiles.keys())
  }

  registerProfile(name, profile) {
    this.profiles.set(name.toLowerCase(), profile)
  }

  destroy() {
    this.profiles.clear()
  }
}
