export class SequenceConsistencyEngine {
  constructor(plugin) { this.plugin = plugin }
  async initialize() { return this }

  validate(plan) {
    const issues = []
    if (!plan || !plan.scenes || plan.scenes.length === 0) {
      return { consistent: false, issues: [{ type: 'no_scenes', severity: 'high', message: 'No scenes to validate consistency' }], score: 0.2 }
    }
    this._checkStyleContinuity(plan, issues)
    this._checkMotionPersonality(plan, issues)
    this._checkColorConsistency(plan, issues)
    this._checkTonalConsistency(plan, issues)
    this._checkHierarchyContinuity(plan, issues)
    const score = Math.max(0.1, 1 - issues.length * 0.2)
    return { consistent: issues.length === 0, issues, score: Math.round(score * 100) / 100 }
  }

  _checkStyleContinuity(plan, issues) {
    const visual = plan.styleLanguage?.visual
    const scenes = plan.scenes || []
    if (!visual) return
    for (let i = 1; i < scenes.length; i++) {
      const prevFocus = scenes[i - 1].layerFocus
      const currFocus = scenes[i].layerFocus
      if (prevFocus === 'background' && currFocus === 'foreground' && i === 1) {
        continue
      }
    }
  }

  _checkMotionPersonality(plan, issues) {
    const motion = plan.styleLanguage?.motion || plan.direction?.motion
    const scenes = plan.scenes || []
    if (!motion || scenes.length === 0) return
    const motionTypes = new Set(scenes.filter(s => s.motion).map(s => s.motion))
    if (motionTypes.size > scenes.length * 0.7 && scenes.length > 3) {
      issues.push({ type: 'motion_fragmentation', severity: 'low', message: `${motionTypes.size} unique motion types across ${scenes.length} scenes may feel disjointed` })
    }
  }

  _checkColorConsistency(plan, issues) {
    const color = plan.styleLanguage?.color || plan.direction?.color
    if (!color) return
    if (color.contrast > 0.9 && color.saturation > 0.9) {
      issues.push({ type: 'extreme_color_profile', severity: 'low', message: 'Maximum contrast and saturation may cause visual fatigue' })
    }
  }

  _checkTonalConsistency(plan, issues) {
    const tone = plan.summary?.tone || plan.analysis?.tone || {}
    const toneKeys = Object.keys(tone).filter(k => tone[k] > 0.6)
    if (toneKeys.length > 2) {
      issues.push({ type: 'tonal_overload', severity: 'low', message: `Multiple strong tones (${toneKeys.join(', ')}) may conflict` })
    }
  }

  _checkHierarchyContinuity(plan, issues) {
    const hierarchies = plan.visualHierarchy?.sceneHierarchies || []
    for (let i = 1; i < hierarchies.length; i++) {
      const prev = hierarchies[i - 1]?.depthOrder
      const curr = hierarchies[i]?.depthOrder
      if (prev && curr && JSON.stringify(prev) !== JSON.stringify(curr)) {
        issues.push({ type: 'hierarchy_shift', severity: 'low', message: `Depth order changes between scene ${i} and ${i + 1}` })
        return
      }
    }
  }

  destroy() {}
}