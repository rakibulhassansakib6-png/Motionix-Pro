export class CreativeRiskAnalyzer {
  constructor(plugin) { this.plugin = plugin }
  async initialize() { return this }

  analyze(plan) {
    if (!plan) return { overallRisk: 0.8, risks: [{ type: 'no_plan', severity: 'high', message: 'No plan provided' }] }
    const risks = []
    this._checkMotionStability(plan, risks)
    this._checkExecutionLoad(plan, risks)
    this._checkSceneStability(plan, risks)
    this._checkTransitionRisk(plan, risks)
    this._checkComplexityRisk(plan, risks)
    const overallRisk = risks.length > 0 ? Math.min(0.9, risks.reduce((s, r) => s + this._severityWeight(r.severity), 0) / Math.max(risks.length, 1)) : 0.1
    return { overallRisk: Math.round(overallRisk * 100) / 100, risks }
  }

  _checkMotionStability(plan, risks) {
    const motion = plan.direction?.motion || {}
    if (motion.overshoot > 0.3) {
      risks.push({ type: 'high_overshoot', severity: 'medium', message: `Overshoot of ${motion.overshoot} may cause unstable keyframes` })
    }
    if (motion.style === 'aggressive' || motion.style === 'explosive') {
      risks.push({ type: 'aggressive_motion', severity: 'medium', message: `Motion style "${motion.style}" may exceed AE performance limits` })
    }
  }

  _checkExecutionLoad(plan, risks) {
    const scenes = plan.scenes || []
    const totalDuration = scenes.reduce((s, sc) => s + (sc.duration || 1), 0)
    const keyframeCount = plan.metadata?.keyframeCount || scenes.length * 3
    if (totalDuration > 60) {
      risks.push({ type: 'long_duration', severity: 'medium', message: `Total duration ${totalDuration}s may cause AE memory pressure` })
    }
    if (keyframeCount > 300) {
      risks.push({ type: 'excessive_keyframes', severity: 'high', message: `${keyframeCount} keyframes may degrade AE responsiveness` })
    }
  }

  _checkSceneStability(plan, risks) {
    const scenes = plan.scenes || []
    const heavyScenes = scenes.filter(s => s.layerFocus === 'full' && s.motion?.includes('shake')).length
    if (heavyScenes > 2) {
      risks.push({ type: 'heavy_scenes', severity: 'low', message: `${heavyScenes} scenes use shake + full focus, may cause motion sickness` })
    }
  }

  _checkTransitionRisk(plan, risks) {
    const transitions = plan.transitionMap?.transitions || []
    const abruptCount = transitions.filter(t => t.duration < 0.15).length
    if (abruptCount > transitions.length * 0.5 && transitions.length > 2) {
      risks.push({ type: 'abrupt_transitions', severity: 'low', message: `${abruptCount}/${transitions.length} transitions are very fast` })
    }
  }

  _checkComplexityRisk(plan, risks) {
    const scenes = plan.scenes || []
    const complexity = plan.summary?.complexity || 0.5
    if (scenes.length > 8 && complexity > 0.7) {
      risks.push({ type: 'complex_high_volume', severity: 'high', message: `${scenes.length} scenes at ${complexity} complexity may exceed AE stability` })
    }
  }

  _severityWeight(severity) {
    switch (severity) {
      case 'high': return 0.8
      case 'medium': return 0.5
      case 'low': return 0.3
      default: return 0.1
    }
  }

  destroy() {}
}