// AnimationComplexityBalancer - Balances animation complexity against performance constraints
export class AnimationComplexityBalancer {
  constructor(plugin) {
    this.plugin = plugin
  }

  async initialize() {
    return this
  }

  balance(plan, constraints) {
    const score = this._scoreComplexity(plan)
    const target = constraints?.maxComplexity || 50
    if (score <= target) return { balanced: true, plan, score, adjustments: [] }
    const adjustments = []
    const balanced = JSON.parse(JSON.stringify(plan))
    if (score > target) {
      const reduction = this._reduceKeyframes(balanced, constraints)
      adjustments.push(...reduction.adjustments)
    }
    if (this._countBehaviors(balanced) > (constraints?.maxBehaviors || 5)) {
      const reduced = this._reduceBehaviors(balanced, constraints?.maxBehaviors || 5)
      balanced.behaviors = reduced.behaviors
      adjustments.push({ type: 'reduced_behaviors', from: reduced.from, to: reduced.to })
    }
    if (balanced.layers?.length > (constraints?.maxLayers || 10)) {
      balanced.layers = balanced.layers.slice(0, constraints?.maxLayers || 10)
      adjustments.push({ type: 'limited_layers', to: balanced.layers.length })
    }
    if (balanced.timing?.totalDuration > (constraints?.maxDuration || 10)) {
      const scale = (constraints?.maxDuration || 10) / balanced.timing.totalDuration
      balanced.timing.totalDuration = constraints?.maxDuration || 10
      adjustments.push({ type: 'duration_clamped', scale })
    }
    const newScore = this._scoreComplexity(balanced)
    return { balanced: true, plan: balanced, score: newScore, adjustments }
  }

  _scoreComplexity(plan) {
    let score = 0
    score += (plan.behaviors?.length || 0) * 10
    score += (plan.layers?.length || 1) * 5
    score += (plan.timing?.segments?.length || 0) * 3
    score += plan.metadata?.keyframeCount ? plan.metadata.keyframeCount * 0.5 : 0
    if (plan.timing?.totalDuration > 5) score += 10
    let hasComplex = false
    if (plan.behaviors) {
      for (const b of plan.behaviors) {
        if (b.easing === 'spring' || b.easing === 'bounce' || b.type === 'camera') hasComplex = true
      }
    }
    if (hasComplex) score += 15
    return Math.round(score)
  }

  _countBehaviors(plan) {
    return plan.behaviors?.length || 0
  }

  _reduceKeyframes(plan, constraints) {
    const adjustments = []
    if (plan.structure?.metadata?.totalKeyframes > (constraints?.maxKeyframes || 100)) {
      adjustments.push({ type: 'keyframes_limited', from: plan.structure.metadata.totalKeyframes })
      plan.structure.metadata.totalKeyframes = constraints?.maxKeyframes || 100
      adjustments[0].to = plan.structure.metadata.totalKeyframes
    }
    return { adjustments }
  }

  _reduceBehaviors(plan, max) {
    const from = plan.behaviors?.length || 0
    return { behaviors: (plan.behaviors || []).slice(0, max), from, to: max }
  }

  computeOptimalSettings(layerCount, availableMemory) {
    const memMB = availableMemory || 256
    const maxKeyframesPerLayer = Math.min(Math.floor(memMB / layerCount), 200)
    return {
      maxKeyframesPerLayer,
      maxLayers: Math.min(layerCount, 50),
      recommendedComplexity: memMB > 500 ? 'high' : memMB > 200 ? 'medium' : 'low',
      keyframeBudget: maxKeyframesPerLayer * Math.min(layerCount, 50)
    }
  }

  estimateCost(plan) {
    const keyframes = plan.metadata?.keyframeCount || 100
    const layers = plan.layers?.length || 1
    const expressions = plan.metadata?.expressionCount || 0
    return {
      keyframeCost: keyframes * 0.1,
      layerCost: layers * 0.5,
      expressionCost: expressions * 2,
      total: keyframes * 0.1 + layers * 0.5 + expressions * 2,
      unit: 'ms_per_frame'
    }
  }

  suggestCompromise(plan, constraints) {
    const result = this.balance(plan, constraints)
    if (result.balanced) return result
    const aggressive = this.balance(plan, { ...constraints, maxComplexity: 20 })
    return aggressive
  }

  destroy() {}
}
