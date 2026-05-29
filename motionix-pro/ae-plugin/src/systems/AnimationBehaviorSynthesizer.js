// AnimationBehaviorSynthesizer - Creates animation behavior definitions from intent
export class AnimationBehaviorSynthesizer {
  constructor(plugin) {
    this.plugin = plugin
    this.behaviorRegistry = new Map()
  }

  async initialize() {
    this._registerDefaultBehaviors()
    return this
  }

  _registerDefaultBehaviors() {
    this.behaviorRegistry.set('fade_in', {
      type: 'opacity',
      from: 0, to: 100,
      duration: 0.5,
      easing: 'ease_out'
    })
    this.behaviorRegistry.set('fade_out', {
      type: 'opacity',
      from: 100, to: 0,
      duration: 0.5,
      easing: 'ease_in'
    })
    this.behaviorRegistry.set('slide_up', {
      type: 'position',
      axis: 'y',
      from: 50, to: 0,
      duration: 0.6,
      easing: 'ease_out_back'
    })
    this.behaviorRegistry.set('slide_down', {
      type: 'position',
      axis: 'y',
      from: -50, to: 0,
      duration: 0.6,
      easing: 'ease_out_back'
    })
    this.behaviorRegistry.set('slide_left', {
      type: 'position',
      axis: 'x',
      from: 50, to: 0,
      duration: 0.6,
      easing: 'ease_out_back'
    })
    this.behaviorRegistry.set('slide_right', {
      type: 'position',
      axis: 'x',
      from: -50, to: 0,
      duration: 0.6,
      easing: 'ease_out_back'
    })
    this.behaviorRegistry.set('scale_in', {
      type: 'scale',
      from: [0, 0], to: [100, 100],
      duration: 0.5,
      easing: 'ease_out_back'
    })
    this.behaviorRegistry.set('scale_out', {
      type: 'scale',
      from: [100, 100], to: [0, 0],
      duration: 0.4,
      easing: 'ease_in_back'
    })
    this.behaviorRegistry.set('bounce_in', {
      type: 'scale',
      from: [0, 0], to: [110, 110],
      overshoot: [100, 100],
      duration: 0.7,
      easing: 'bounce'
    })
    this.behaviorRegistry.set('rotate_in', {
      type: 'rotation',
      from: -90, to: 0,
      duration: 0.6,
      easing: 'ease_out_back'
    })
    this.behaviorRegistry.set('shake', {
      type: 'position',
      variations: [{ axis: 'x', amplitude: 5, frequency: 12 }],
      duration: 0.4,
      easing: 'linear'
    })
    this.behaviorRegistry.set('float', {
      type: 'position',
      variations: [{ axis: 'y', amplitude: 10, frequency: 0.5 }],
      duration: 2.0,
      easing: 'sine_in_out',
      loop: true
    })
  }

  synthesize(reasoning, constraints) {
    const behaviors = []
    if (reasoning.type === 'kinetic_typography') {
      behaviors.push(this._buildKineticTypeBehavior(reasoning))
    } else if (reasoning.type === 'camera') {
      behaviors.push(this._buildCameraBehavior(reasoning))
    } else if (reasoning.type === 'stagger') {
      behaviors.push(this._buildStaggerBehavior(reasoning))
    } else if (reasoning.type === 'overshoot') {
      behaviors.push(this._buildOvershootBehavior(reasoning))
    } else if (reasoning.type === 'loop') {
      behaviors.push(this._buildLoopBehavior(reasoning))
    } else if (reasoning.type === 'ui_motion') {
      behaviors.push(this._buildUIMotionBehavior(reasoning))
    } else if (reasoning.type === 'shake') {
      behaviors.push(this.behaviorRegistry.get('shake'))
    } else if (reasoning.type === 'float') {
      behaviors.push(this.behaviorRegistry.get('float'))
    } else {
      behaviors.push(this._buildTransformBehavior(reasoning))
    }
    behaviors.forEach(b => this._applyConstraints(b, constraints))
    return behaviors
  }

  _buildKineticTypeBehavior(reasoning) {
    return {
      type: 'kinetic_typography',
      stages: [
        { property: 'opacity', from: 0, to: 100, duration: 0.3, easing: 'ease_out' },
        { property: 'position', axis: 'y', from: 30, to: 0, duration: 0.5, easing: 'ease_out_back' }
      ],
      stagger: { per: 'character', delay: 0.03 },
      duration: 1.0
    }
  }

  _buildCameraBehavior(reasoning) {
    const dir = reasoning.spatial.direction
    return {
      type: 'camera',
      movement: dir === 'in' ? 'zoom_in' : dir === 'out' ? 'zoom_out' : 'pan_' + dir,
      duration: reasoning.temporal.duration_hint || 2.0,
      easing: 'ease_in_out'
    }
  }

  _buildStaggerBehavior(reasoning) {
    return {
      type: 'stagger',
      property: 'opacity',
      from: 0, to: 100,
      per: 'index',
      delay: 0.05,
      duration: 0.4,
      easing: 'ease_out'
    }
  }

  _buildOvershootBehavior(reasoning) {
    return {
      type: 'scale',
      from: [0, 0],
      overshoot: [115, 115],
      to: [100, 100],
      duration: 0.8,
      easing: 'spring',
      tension: reasoning.characteristics.bouncy * 200 + 100
    }
  }

  _buildLoopBehavior(reasoning) {
    return {
      type: 'loop',
      behaviors: [
        { property: 'rotation', from: 0, to: 360, duration: 3.0, easing: 'linear' }
      ],
      loopCount: Infinity,
      pingPong: false
    }
  }

  _buildUIMotionBehavior(reasoning) {
    return {
      type: 'ui',
      property: 'scale',
      from: [100, 100], to: [105, 105],
      duration: 0.2,
      easing: 'ease_out',
      revert: true
    }
  }

  _buildTransformBehavior(reasoning) {
    return {
      type: 'transform',
      position: { from: [0, 0], to: [0, 0] },
      scale: { from: [100, 100], to: [100, 100] },
      rotation: { from: 0, to: 0 },
      opacity: { from: 0, to: 100 },
      duration: reasoning.temporal.duration_hint || 0.6,
      easing: 'ease_out'
    }
  }

  _applyConstraints(behavior, constraints) {
    if (!constraints) return
    if (constraints.maxDuration && behavior.duration > constraints.maxDuration) {
      behavior.duration = constraints.maxDuration
    }
    if (constraints.easing) {
      behavior.easing = constraints.easing
    }
  }

  registerBehavior(name, definition) {
    this.behaviorRegistry.set(name, definition)
  }

  getBehavior(name) {
    return this.behaviorRegistry.get(name)
  }

  listBehaviors() {
    return Array.from(this.behaviorRegistry.keys())
  }

  destroy() {
    this.behaviorRegistry.clear()
  }
}
