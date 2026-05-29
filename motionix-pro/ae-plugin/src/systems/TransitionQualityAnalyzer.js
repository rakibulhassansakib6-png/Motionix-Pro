export class TransitionQualityAnalyzer {
  constructor(plugin) { this.plugin = plugin }
  async initialize() { return this }

  analyze(plan, brief) {
    const transitions = plan.transitionMap?.transitions || []
    if (transitions.length === 0) return { score: 0.5, issues: [], coherence: 0.5 }
    return {
      score: this._scoreFlow(transitions, plan),
      issues: this._detectIssues(transitions),
      coherence: this._scoreCoherence(transitions)
    }
  }

  _scoreFlow(transitions, plan) {
    if (transitions.length === 0) return 0.5
    let score = 0.6
    const types = transitions.map(t => t.type)
    const uniqueTypes = new Set(types)
    if (uniqueTypes.size > 1) score += 0.2
    const durations = transitions.map(t => t.duration || 0.5)
    const avgDur = durations.reduce((s, d) => s + d, 0) / durations.length
    if (avgDur >= 0.2 && avgDur <= 1.0) score += 0.1
    const abrupt = transitions.filter(t => t.duration < 0.2).length
    if (abrupt > transitions.length * 0.5) score -= 0.2
    const scenes = plan.scenes || []
    const intensities = scenes.filter(s => s.intensity != null).map(s => s.intensity)
    for (let i = 0; i < Math.min(intensities.length - 1, transitions.length); i++) {
      const shift = Math.abs(intensities[i + 1] - intensities[i])
      if (shift > 0.6 && transitions[i].duration > 0.5) score -= 0.1
      if (shift < 0.1 && transitions[i].duration < 0.3) score -= 0.05
    }
    return Math.max(0.1, Math.min(1, score))
  }

  _detectIssues(transitions) {
    const issues = []
    for (let i = 0; i < transitions.length; i++) {
      const t = transitions[i]
      if (t.duration < 0.1) issues.push({ type: 'too_abrupt', index: i, message: `Transition ${i + 1} is extremely fast (${t.duration}s)` })
      if (t.duration > 2.0) issues.push({ type: 'too_slow', index: i, message: `Transition ${i + 1} is very slow (${t.duration}s)` })
    }
    return issues
  }

  _scoreCoherence(transitions) {
    if (transitions.length < 2) return 0.7
    let coherent = 0
    for (let i = 1; i < transitions.length; i++) {
      if (transitions[i].type === transitions[i - 1].type) coherent++
    }
    return 0.5 + (coherent / (transitions.length - 1)) * 0.4
  }

  destroy() {}
}