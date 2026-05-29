// MotionLoopGenerator - Creates looping and cyclical animation patterns
export class MotionLoopGenerator {
  constructor(plugin) {
    this.plugin = plugin
  }

  async initialize() {
    return this
  }

  createLoop(type, params) {
    switch (type) {
      case 'cycle': return this._cycleLoop(params)
      case 'ping_pong': return this._pingPongLoop(params)
      case 'oscillate': return this._oscillateLoop(params)
      case 'spiral': return this._spiralLoop(params)
      case 'breathe': return this._breatheLoop(params)
      case 'wave': return this._waveLoop(params)
      case 'orbit': return this._orbitLoop(params)
      default: return this._cycleLoop(params)
    }
  }

  _cycleLoop(params) {
    return {
      type: 'cycle',
      property: params.property || 'rotation',
      from: params.from || 0,
      to: params.to || 360,
      duration: params.duration || 2,
      easing: params.easing || 'linear',
      iterations: params.iterations || Infinity,
      direction: 'normal'
    }
  }

  _pingPongLoop(params) {
    return {
      type: 'ping_pong',
      property: params.property || 'position',
      axis: params.axis || 'x',
      from: params.from || 0,
      peak: params.peak || 50,
      to: params.from || 0,
      duration: params.duration || 1.5,
      easing: params.easing || 'ease_in_out',
      iterations: params.iterations || Infinity,
      yoyo: true
    }
  }

  _oscillateLoop(params) {
    return {
      type: 'oscillate',
      property: params.property || 'scale',
      from: params.from || [95, 95],
      to: params.to || [105, 105],
      duration: params.duration || 1,
      easing: params.easing || 'sine_in_out',
      iterations: params.iterations || Infinity,
      oscillationFn: params.oscillationFn || 'sine'
    }
  }

  _spiralLoop(params) {
    const radius = params.radius || 100
    const revolutions = params.revolutions || 3
    return {
      type: 'spiral',
      property: 'position',
      centerX: params.centerX || 0,
      centerY: params.centerY || 0,
      startRadius: radius,
      endRadius: params.endRadius || 0,
      revolutions,
      duration: params.duration || 4,
      easing: params.easing || 'linear',
      direction: params.direction || 'clockwise'
    }
  }

  _breatheLoop(params) {
    return {
      type: 'breathe',
      property: 'scale',
      rest: params.rest || [100, 100],
      expanded: params.expanded || [103, 103],
      inhaleDuration: params.inhaleDuration || 2,
      holdDuration: params.holdDuration || 1,
      exhaleDuration: params.exhaleDuration || 2,
      iterations: params.iterations || Infinity,
      easing: 'ease_in_out'
    }
  }

  _waveLoop(params) {
    return {
      type: 'wave',
      property: 'position',
      axis: params.axis || 'y',
      amplitude: params.amplitude || 15,
      frequency: params.frequency || 1,
      duration: params.duration || 2,
      iterations: params.iterations || Infinity
    }
  }

  _orbitLoop(params) {
    return {
      type: 'orbit',
      property: 'position',
      centerX: params.centerX || 0,
      centerY: params.centerY || 0,
      radius: params.radius || 100,
      duration: params.duration || 3,
      easing: params.easing || 'linear',
      iterations: params.iterations || Infinity,
      direction: params.direction || 'clockwise'
    }
  }

  generateLoopKeyframes(loopPlan, startTime) {
    const keyframes = []
    const steps = 60
    const stepDuration = loopPlan.duration / steps
    for (let i = 0; i <= steps; i++) {
      const t = startTime + i * stepDuration
      const progress = i / steps
      keyframes.push({
        time: Math.round(t * 1000) / 1000,
        value: this._computeLoopValue(loopPlan, progress),
        easing: { interpolationType: 1, bezier: [0, 0, 1, 1] }
      })
    }
    return keyframes
  }

  _computeLoopValue(plan, progress) {
    switch (plan.type) {
      case 'cycle':
        return plan.from + (plan.to - plan.from) * progress
      case 'ping_pong': {
        const p = progress < 0.5 ? progress * 2 : 2 - progress * 2
        return plan.from + (plan.peak - plan.from) * p
      }
      case 'oscillate': {
        const sin = Math.sin(progress * Math.PI * 2)
        const mid = typeof plan.from === 'number'
          ? (plan.from + plan.to) / 2
          : [(plan.from[0] + plan.to[0]) / 2, (plan.from[1] + plan.to[1]) / 2]
        const amp = typeof plan.from === 'number'
          ? (plan.to - plan.from) / 2
          : [(plan.to[0] - plan.from[0]) / 2, (plan.to[1] - plan.from[1]) / 2]
        return typeof mid === 'number' ? mid + sin * amp : [mid[0] + sin * amp[0], mid[1] + sin * amp[1]]
      }
      case 'wave':
        return Math.sin(progress * Math.PI * 2 * plan.frequency) * plan.amplitude
      case 'orbit': {
        const angle = progress * Math.PI * 2 * (plan.direction === 'clockwise' ? 1 : -1)
        return [plan.centerX + Math.cos(angle) * plan.radius, plan.centerY + Math.sin(angle) * plan.radius]
      }
      case 'spiral': {
        const totalAngle = progress * Math.PI * 2 * plan.revolutions
        const currentRadius = plan.startRadius + (plan.endRadius - plan.startRadius) * progress
        const dir = plan.direction === 'clockwise' ? 1 : -1
        return [plan.centerX + Math.cos(totalAngle * dir) * currentRadius, plan.centerY + Math.sin(totalAngle * dir) * currentRadius]
      }
      default:
        return progress * 360
    }
  }

  combineLoops(loops) {
    return {
      type: 'combined',
      loops,
      totalDuration: Math.max(...loops.map(l => l.duration)),
      iterations: Math.max(...loops.filter(l => l.iterations).map(l => l.iterations || 1))
    }
  }

  destroy() {}
}
