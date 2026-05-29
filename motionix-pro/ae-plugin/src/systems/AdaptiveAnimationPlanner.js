// AdaptiveAnimationPlanner - Plans animations adaptively based on composition context
export class AdaptiveAnimationPlanner {
  constructor(plugin) {
    this.plugin = plugin
  }

  async initialize() {
    return this
  }

  plan(context, intent) {
    const plan = {
      type: context.type || 'auto',
      layerCount: context.layerCount || 1,
      complexity: this._determineComplexity(context),
      strategy: this._selectStrategy(context, intent),
      phases: [],
      totalDuration: 0,
      constraints: this._buildConstraints(context)
    }
    const phases = this._generatePhases(plan, context)
    plan.phases = phases
    plan.totalDuration = phases.reduce((sum, p) => sum + p.duration, 0)
    return plan
  }

  _determineComplexity(context) {
    const factors = []
    if (context.layerCount > 10) factors.push(0.3)
    else if (context.layerCount > 5) factors.push(0.2)
    else factors.push(0.1)
    if (context.effectsCount > 5) factors.push(0.2)
    if (context.keyframeCount > 50) factors.push(0.2)
    if (context.textLayers > 3) factors.push(0.2)
    const total = factors.reduce((s, f) => s + f, 0)
    if (total < 0.3) return 'low'
    if (total < 0.6) return 'medium'
    return 'high'
  }

  _selectStrategy(context, intent) {
    if (intent === 'entrance') return 'sequential'
    if (intent === 'exit') return 'parallel'
    if (context.type === 'ui') return 'responsive'
    if (context.type === 'cinematic') return 'staggered'
    if (context.type === 'typography') return 'character_wise'
    return 'auto'
  }

  _buildConstraints(context) {
    return {
      maxDuration: context.maxDuration || 5,
      maxKeyframes: Math.min(Math.floor(200 / (context.layerCount || 1)), 100),
      preserveExisting: context.preserveExisting !== false
    }
  }

  _generatePhases(plan, context) {
    const phases = []
    if (plan.strategy === 'sequential') {
      phases.push(...this._sequentialPhases(plan, context))
    } else if (plan.strategy === 'character_wise') {
      phases.push(...this._characterPhases(plan, context))
    } else if (plan.strategy === 'staggered') {
      phases.push(...this._staggeredPhases(plan, context))
    } else if (plan.strategy === 'responsive') {
      phases.push(...this._responsivePhases(plan, context))
    } else {
      phases.push(...this._defaultPhases(plan, context))
    }
    return phases
  }

  _sequentialPhases(plan, context) {
    const phases = []
    const durationPerLayer = Math.min(plan.constraints.maxDuration / context.layerCount, 0.5)
    for (let i = 0; i < context.layerCount; i++) {
      phases.push({
        index: i,
        layerIndex: i + 1,
        type: 'entrance',
        duration: durationPerLayer,
        startTime: i * durationPerLayer,
        endTime: (i + 1) * durationPerLayer,
        behavior: 'fade_in'
      })
    }
    return phases
  }

  _characterPhases(plan, context) {
    const phases = []
    const charsPerLayer = context.charCount || 10
    const delay = 0.03
    const duration = 0.3
    for (let i = 0; i < context.layerCount; i++) {
      for (let c = 0; c < charsPerLayer; c++) {
        phases.push({
          index: phases.length,
          layerIndex: i + 1,
          type: 'character',
          charIndex: c,
          duration,
          startTime: (i * charsPerLayer + c) * delay,
          endTime: (i * charsPerLayer + c) * delay + duration,
          behavior: 'fade_in'
        })
      }
    }
    return phases
  }

  _staggeredPhases(plan, context) {
    const phases = []
    const groups = Math.min(context.layerCount, 3)
    const groupSize = Math.ceil(context.layerCount / groups)
    for (let g = 0; g < groups; g++) {
      const groupDelay = g * 0.2
      for (let i = 0; i < groupSize; i++) {
        const li = g * groupSize + i
        if (li >= context.layerCount) break
        phases.push({
          index: phases.length,
          layerIndex: li + 1,
          group: g,
          type: 'entrance',
          duration: 0.5,
          startTime: groupDelay + i * 0.05,
          endTime: groupDelay + i * 0.05 + 0.5,
          behavior: 'slide_up_entrance'
        })
      }
    }
    return phases
  }

  _responsivePhases(plan, context) {
    return [{
      index: 0,
      type: 'responsive',
      duration: 0.3,
      startTime: 0,
      endTime: 0.3,
      behavior: 'scale_in',
      interactive: true
    }]
  }

  _defaultPhases(plan, context) {
    const phases = []
    for (let i = 0; i < Math.min(context.layerCount, 5); i++) {
      phases.push({
        index: i,
        layerIndex: i + 1,
        type: 'default',
        duration: 0.5,
        startTime: i * 0.1,
        endTime: i * 0.1 + 0.5,
        behavior: 'fade_in'
      })
    }
    return phases
  }

  destroy() {}
}
