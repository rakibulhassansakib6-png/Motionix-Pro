export class MotionQualityEvaluator {
  constructor(plugin) { this.plugin = plugin }
  async initialize() { return this }

  evaluate(plan, brief) {
    if (!plan) return 0
    const pacing = this._scorePacing(plan)
    const readability = this._scoreReadability(plan)
    const smoothness = this._scoreSmoothness(plan)
    const balance = this._scoreVisualBalance(plan)
    const detail = this._scoreDetail(plan)
    return Math.round((pacing * 0.25 + readability * 0.2 + smoothness * 0.2 + balance * 0.2 + detail * 0.15) * 100) / 100
  }

  _scorePacing(plan) {
    const acts = plan.acts || plan.narrative?.acts || []
    if (acts.length === 0) return 0.3
    let score = 0.5
    const durations = acts.filter(a => a.duration).map(a => a.duration)
    if (durations.length > 1) {
      const variance = Math.max(...durations) - Math.min(...durations)
      score += variance > 0 ? 0.2 : 0
      const total = durations.reduce((s, d) => s + d, 0)
      const avg = total / durations.length
      if (durations.some(d => d > avg * 0.5)) score += 0.1
    }
    const intensities = acts.filter(a => a.intensity != null).map(a => a.intensity)
    if (intensities.length > 1) {
      const hasRise = intensities.some((v, i) => i > 0 && v > intensities[i - 1])
      if (hasRise) score += 0.2
    }
    return Math.min(1, score)
  }

  _scoreReadability(plan) {
    const scenes = plan.scenes || []
    if (scenes.length === 0) return 0.5
    const durations = scenes.map(s => s.duration || 1)
    const tooShort = durations.filter(d => d < 0.5).length
    const tooLong = durations.filter(d => d > 10).length
    const issueRatio = (tooShort + tooLong) / scenes.length
    return Math.max(0.3, 0.9 - issueRatio * 0.5)
  }

  _scoreSmoothness(plan) {
    const motion = plan.direction?.motion || plan.characteristics || {}
    const overshoot = motion.overshoot != null ? motion.overshoot : 0.1
    if (overshoot > 0.3) return 0.4
    if (overshoot < 0.05) return 0.6
    return 0.85
  }

  _scoreVisualBalance(plan) {
    const hierarchy = plan.visualHierarchy?.sceneHierarchies || []
    if (hierarchy.length === 0) return 0.5
    const withDepth = hierarchy.filter(h => h.depthOrder?.length > 1).length
    return 0.5 + (withDepth / hierarchy.length) * 0.4
  }

  _scoreDetail(plan) {
    let score = 0.3
    if (plan.scenes?.length > 0) score += 0.15
    if (plan.transitionMap?.transitions?.length > 0) score += 0.15
    if (plan.styleLanguage?.visual) score += 0.15
    if (plan.scores?.cinematic) score += 0.1
    return Math.min(1, score)
  }

  destroy() {}
}