export class AestheticConsistencyValidator {
  constructor(plugin) { this.plugin = plugin }
  async initialize() { return this }

  validate(data) {
    const warnings = []
    const issues = []
    const { analysis, direction, sceneStructure, emotionalArcs, styleLanguage } = data

    const scenes = sceneStructure.scenes || []
    if (scenes.length > 5 && analysis.complexity < 0.3) {
      warnings.push({ type: 'complexity_mismatch', severity: 'low', message: 'Scene count high relative to complexity; consider simplifying' })
    }

    const tone = analysis.tone || {}
    if (tone.dramatic > 0.6 && tone.playful > 0.6) {
      warnings.push({ type: 'tone_conflict', severity: 'medium', message: 'Conflicting tone signals: dramatic vs playful' })
    }
    if (tone.minimal > 0.6 && tone.futuristic > 0.6) {
      warnings.push({ type: 'tone_conflict', severity: 'medium', message: 'Minimal and futuristic tones may conflict' })
    }
    if (tone.formal > 0.6 && tone.raw > 0.5) {
      warnings.push({ type: 'tone_conflict', severity: 'low', message: 'Formal and raw tones may conflict' })
    }

    const intensities = scenes.map(s => s.intensity || 0.5)
    for (let i = 1; i < intensities.length; i++) {
      const shift = Math.abs(intensities[i] - intensities[i - 1])
      if (shift > 0.6) {
        warnings.push({ type: 'abrupt_intensity_shift', severity: 'medium', message: `Abrupt intensity shift between scene ${i} and ${i + 1}: ${intensities[i - 1].toFixed(1)} -> ${intensities[i].toFixed(1)}` })
      }
    }

    const peakAct = direction.pacing.intensity
    if (peakAct > 0.9 && direction.motion.overshoot < 0.1) {
      warnings.push({ type: 'intensity_motion_mismatch', severity: 'low', message: 'High intensity with minimal overshoot may feel restrained' })
    }
    if (peakAct < 0.3 && direction.motion.overshoot > 0.2) {
      warnings.push({ type: 'intensity_motion_mismatch', severity: 'low', message: 'Low intensity with high overshoot may feel exaggerated' })
    }

    const goalCount = analysis.goals.length
    if (goalCount > 3) {
      warnings.push({ type: 'goal_dilution', severity: 'low', message: `${goalCount} goals may dilute focus; consider reducing to 1-2 primary goals` })
    }

    const constraints = analysis.constraints || {}
    if (constraints.looping && scenes.length > 3) {
      warnings.push({ type: 'loop_complexity', severity: 'low', message: 'Looping with many scenes may cause disjointed repetition' })
    }

    return { valid: warnings.length === 0, warnings, issues, score: Math.max(0, 1 - warnings.length * 0.15) }
  }

  destroy() {}
}