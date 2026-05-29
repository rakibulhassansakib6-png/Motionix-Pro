// TransitionLogicEngine - Creates transition logic between animation states and behaviors
export class TransitionLogicEngine {
  constructor(plugin) {
    this.plugin = plugin
    this.transitions = new Map()
  }

  async initialize() {
    this._registerDefaultTransitions()
    return this
  }

  _registerDefaultTransitions() {
    this.transitions.set('crossfade', {
      type: 'opacity',
      from: { opacity: 100 },
      to: { opacity: 0 },
      duration: 0.5,
      easing: 'ease_in_out'
    })
    this.transitions.set('fade_through_black', {
      type: 'opacity',
      from: { opacity: 100 },
      mid: { opacity: 0 },
      to: { opacity: 100 },
      duration: 1.0,
      easing: 'ease_in_out'
    })
    this.transitions.set('slide_out_in', {
      type: 'position',
      from: { x: 0 },
      out: { x: -100 },
      in: { x: 100 },
      to: { x: 0 },
      duration: 0.8,
      easing: 'ease_in_out'
    })
    this.transitions.set('scale_transition', {
      type: 'scale',
      from: { scale: [100, 100] },
      out: { scale: [0, 0] },
      in: { scale: [0, 0] },
      to: { scale: [100, 100] },
      duration: 0.6,
      easing: 'ease_out_back'
    })
    this.transitions.set('wipe_left', {
      type: 'mask',
      direction: 'left',
      duration: 0.6,
      easing: 'ease_in_out'
    })
    this.transitions.set('zoom_blur', {
      type: 'blur',
      from: { blur: 0, scale: [100, 100] },
      mid: { blur: 20, scale: [120, 120] },
      to: { blur: 0, scale: [100, 100] },
      duration: 0.8,
      easing: 'ease_in_out'
    })
    this.transitions.set('morph', {
      type: 'morph',
      duration: 0.5,
      easing: 'ease_in_out'
    })
  }

  createTransition(fromState, toState, options) {
    return {
      from: fromState,
      to: toState,
      duration: options?.duration || 0.5,
      easing: options?.easing || 'ease_in_out',
      type: options?.type || this._detectTransitionType(fromState, toState)
    }
  }

  _detectTransitionType(from, to) {
    if (from.opacity === 0 && to.opacity === 100) return 'fade_in'
    if (from.opacity === 100 && to.opacity === 0) return 'fade_out'
    if (from.x !== to.x || from.y !== to.y) return 'slide'
    if (from.scale !== to.scale) return 'scale'
    return 'crossfade'
  }

  getTransition(name) {
    return this.transitions.get(name) || this.transitions.get('crossfade')
  }

  buildTransitionSequence(fromPlan, toPlan, overlap) {
    const transition = {
      type: 'sequence',
      phases: [],
      totalDuration: 0
    }
    const overlapTime = overlap || 0.2
    const outDuration = 0.3
    const inDuration = 0.3
    transition.phases.push({
      type: 'exit',
      source: fromPlan,
      duration: outDuration,
      easing: 'ease_in'
    })
    transition.phases.push({
      type: 'overlap',
      duration: overlapTime,
      easing: 'ease_in_out'
    })
    transition.phases.push({
      type: 'entrance',
      target: toPlan,
      duration: inDuration,
      easing: 'ease_out'
    })
    transition.totalDuration = outDuration + overlapTime + inDuration
    return transition
  }

  generateInOutTransition(compId, layerIndex, outBehavior, inBehavior, overlap) {
    return {
      compId,
      layerIndex,
      out: outBehavior || { property: 'opacity', to: 0, duration: 0.3, easing: 'ease_in' },
      overlap: overlap || 0.1,
      in: inBehavior || { property: 'opacity', from: 0, to: 100, duration: 0.3, easing: 'ease_out' },
      totalDuration: (outBehavior?.duration || 0.3) + (overlap || 0.1) + (inBehavior?.duration || 0.3)
    }
  }

  buildStateMachine(states, transitions) {
    const machine = {
      states: states.map(s => ({ id: s.id, label: s.label, motion: s.motion })),
      transitions: transitions.map(t => ({
        from: t.from,
        to: t.to,
        trigger: t.trigger || 'auto',
        transition: this.getTransition(t.transitionName || 'crossfade')
      })),
      currentState: states[0]?.id || null
    }
    return machine
  }

  listTransitions() {
    return Array.from(this.transitions.keys())
  }

  registerTransition(name, definition) {
    this.transitions.set(name, definition)
  }

  destroy() {
    this.transitions.clear()
  }
}
