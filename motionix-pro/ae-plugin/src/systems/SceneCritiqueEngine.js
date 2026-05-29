export class SceneCritiqueEngine {
  constructor(plugin) { this.plugin = plugin }
  async initialize() { return this }

  analyze(plan, brief) {
    const issues = []
    const scenes = plan.scenes || []
    if (scenes.length === 0) {
      return { overall: 0.2, issues: [{ type: 'no_scenes', severity: 'high', message: 'No scenes defined' }], strengths: [] }
    }
    this._checkEmptyPacing(scenes, issues)
    this._checkOverload(scenes, issues)
    this._checkRepetition(scenes, issues)
    this._checkEmotionalContinuity(scenes, issues)
    this._checkPurposeCoverage(scenes, issues)
    this._checkDurationBalance(scenes, issues)
    const strengths = this._findStrengths(scenes)
    const overall = Math.max(0.1, 1 - issues.length * 0.15)
    return { overall: Math.round(overall * 100) / 100, issues, strengths }
  }

  _checkEmptyPacing(scenes, issues) {
    const staticScenes = scenes.filter(s => s.motion === 'static' || s.motion === 'none' || !s.motion)
    if (staticScenes.length > scenes.length * 0.5) {
      issues.push({ type: 'empty_pacing', severity: 'medium', message: `${staticScenes.length}/${scenes.length} scenes have no motion` })
    }
  }

  _checkOverload(scenes, issues) {
    for (const scene of scenes) {
      const focus = scene.layerFocus || ''
      if (focus === 'full' && scene.duration > 3) {
        issues.push({ type: 'overload', severity: 'low', message: `Scene "${scene.purpose}" uses full focus for ${scene.duration}s, may overwhelm` })
      }
    }
  }

  _checkRepetition(scenes, issues) {
    const purposes = scenes.map(s => s.purpose)
    const seen = new Set()
    const dupes = new Set()
    for (const p of purposes) {
      if (seen.has(p)) dupes.add(p)
      seen.add(p)
    }
    if (dupes.size > 0) {
      issues.push({ type: 'repetition', severity: 'low', message: `Repeated purposes: ${[...dupes].join(', ')}` })
    }
  }

  _checkEmotionalContinuity(scenes, issues) {
    const intensities = scenes.filter(s => s.intensity != null).map(s => s.intensity)
    for (let i = 1; i < intensities.length; i++) {
      const diff = Math.abs(intensities[i] - intensities[i - 1])
      if (diff > 0.7) {
        issues.push({ type: 'emotional_discontinuity', severity: 'medium', message: `Large intensity gap between scene ${i} (${intensities[i - 1]}) and ${i + 1} (${intensities[i]})` })
      }
    }
  }

  _checkPurposeCoverage(scenes, issues) {
    const purposes = scenes.map(s => s.purpose)
    const expected = ['hook', 'build', 'reveal', 'resolve']
    const missing = expected.filter(e => !purposes.includes(e))
    if (missing.length > 1) {
      issues.push({ type: 'incomplete_arc', severity: 'low', message: `Missing narrative stages: ${missing.join(', ')}` })
    }
  }

  _checkDurationBalance(scenes, issues) {
    const durations = scenes.map(s => s.duration || 1)
    const avg = durations.reduce((s, d) => s + d, 0) / durations.length
    const outliers = durations.filter(d => d > avg * 2 || d < avg * 0.3)
    if (outliers.length > 0) {
      issues.push({ type: 'duration_imbalance', severity: 'low', message: `${outliers.length} scenes deviate significantly from average duration (${avg.toFixed(1)}s)` })
    }
  }

  _findStrengths(scenes) {
    const strengths = []
    if (scenes.length >= 3) strengths.push('multi_scene_arc')
    if (scenes.some(s => s.layerFocus === 'foreground' && s.layerFocus === 'background')) strengths.push('depth_variety')
    if (scenes.some(s => s.purpose === 'climax_moment' || s.purpose === 'reveal')) strengths.push('has_peak_moment')
    return strengths
  }

  destroy() {}
}