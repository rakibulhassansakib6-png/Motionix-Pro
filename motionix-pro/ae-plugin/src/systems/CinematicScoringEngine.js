export class CinematicScoringEngine {
  constructor(plugin) { this.plugin = plugin }
  async initialize() { return this }

  score(plan, brief) {
    if (!plan) return 0
    const emotion = this._scoreEmotion(plan)
    const pacing = this._scorePacing(plan)
    const clarity = this._scoreClarity(plan)
    const impact = this._scoreImpact(plan)
    const structure = this._scoreStructure(plan)
    const total = emotion * 0.2 + pacing * 0.2 + clarity * 0.2 + impact * 0.2 + structure * 0.2
    return {
      total: Math.round(total * 100) / 100,
      components: {
        emotion: Math.round(emotion * 100) / 100,
        pacing: Math.round(pacing * 100) / 100,
        clarity: Math.round(clarity * 100) / 100,
        impact: Math.round(impact * 100) / 100,
        structure: Math.round(structure * 100) / 100
      }
    }
  }

  _scoreEmotion(plan) {
    const arcs = plan.narrative?.emotionalArcs || plan.emotionalArcs || []
    if (arcs.length === 0) return 0.3
    const uniqueEmotions = new Set(arcs.map(a => a.emotion).filter(Boolean))
    return Math.min(1, 0.3 + uniqueEmotions.size * 0.1)
  }

  _scorePacing(plan) {
    const acts = plan.narrative?.acts || []
    if (acts.length === 0) return 0.4
    const intensities = acts.filter(a => a.intensity != null).map(a => a.intensity)
    if (intensities.length < 2) return 0.5
    let score = 0.5
    for (let i = 1; i < intensities.length; i++) {
      if (intensities[i] > intensities[i - 1]) score += 0.1
    }
    const lastIdx = intensities.length - 1
    if (intensities[lastIdx] >= intensities[0]) score += 0.1
    return Math.min(1, score)
  }

  _scoreClarity(plan) {
    let score = 0.4
    if (plan.scenes?.length > 0) score += 0.15
    if (plan.scenes?.every(s => s.purpose)) score += 0.1
    if (plan.transitionMap?.transitions?.length > 0) score += 0.1
    if (plan.visualHierarchy?.sceneHierarchies?.length > 0) score += 0.1
    if (plan.styleLanguage?.visual?.contrast) score += 0.05
    return Math.min(1, score)
  }

  _scoreImpact(plan) {
    const scenes = plan.scenes || []
    const acts = plan.narrative?.acts || []
    let score = 0.3
    const hasClimax = scenes.some(s => s.purpose === 'climax_moment' || s.purpose === 'reveal')
    if (hasClimax) score += 0.25
    const hasBuild = scenes.some(s => s.purpose === 'build' || s.purpose === 'intensify')
    if (hasBuild) score += 0.15
    const hasResolution = acts.length > 0 && (acts[acts.length - 1].intensity || 0) >= 0.5
    if (hasResolution) score += 0.15
    return Math.min(1, score)
  }

  _scoreStructure(plan) {
    let score = 0.3
    if (plan.narrative?.type === 'three_act') score += 0.2
    if (plan.scenes?.length >= 3) score += 0.15
    if (plan.narrative?.acts?.length >= 3) score += 0.15
    if (plan.visualHierarchy?.zones) score += 0.1
    if (plan.direction?.camera) score += 0.1
    return Math.min(1, score)
  }

  destroy() {}
}