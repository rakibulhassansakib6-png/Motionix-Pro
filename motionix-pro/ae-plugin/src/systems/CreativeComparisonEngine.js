export class CreativeComparisonEngine {
  constructor(plugin) { this.plugin = plugin }
  async initialize() { return this }

  compare(plans) {
    if (!plans || plans.length === 0) return []
    const scored = plans.map((plan, i) => ({
      plan,
      index: i,
      score: this._calculateCompositeScore(plan)
    }))
    scored.sort((a, b) => b.score - a.score)
    return scored
  }

  selectBest(plans) {
    const ranked = this.compare(plans)
    return ranked.length > 0 ? ranked[0] : null
  }

  _calculateCompositeScore(plan) {
    let score = 0.3
    if (plan.scores) {
      score += (plan.scores.motion || 0) * 0.2
      score += (plan.scores.transitions || 0) * 0.15
      score += (plan.scores.critique || 0) * 0.15
      score += (plan.scores.cinematic || 0) * 0.15
    }
    if (plan.scenes?.length > 0) score += 0.1
    if (plan.transitionMap?.transitions?.length > 0) score += 0.05
    if (plan.styleLanguage?.visual) score += 0.05
    if (plan.visualHierarchy?.sceneHierarchies?.length > 0) score += 0.05
    if (plan._refined) score += 0.05
    if (plan.critique?.issues?.length === 0) score += 0.1
    return Math.round(Math.min(1, score) * 100) / 100
  }

  destroy() {}
}