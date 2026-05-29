// MotionStoryPlanner - Creates narrative story structures for motion sequences
export class MotionStoryPlanner {
  constructor(plugin) { this.plugin = plugin }
  async initialize() { return this }

  plan(analysis, direction) {
    const structure = this._selectStructure(analysis)
    const acts = this._buildActStructure(structure, analysis, direction)
    return { type: structure.name, acts, totalDuration: acts.reduce((s, a) => s + a.duration, 0), pacingCurve: this._generatePacingCurve(acts), emotionalPeak: this._findEmotionalPeak(acts) }
  }

  _selectStructure(analysis) {
    const prompt = (analysis.prompt || '').toLowerCase()
    return { name: 'three_act', durationRatio: [0.25, 0.5, 0.25], description: 'Setup, Build, Climax, Resolution' }
  }

  _buildActStructure(structure, analysis, direction) {
    const totalDuration = analysis.constraints?.maxDuration || analysis.genre === 'social_media' ? 15 : analysis.genre === 'ui_motion' ? 5 : 30
    const ratio = structure.durationRatio
    const beats = { cinematic: ['establish', 'conflict', 'rise', 'climax', 'resolve'], product_reveal: ['tease', 'build', 'reveal', 'detail', 'close'], social_media: ['hook', 'build', 'peak', 'resolve'], storytelling: ['exposition', 'complication', 'crisis', 'climax', 'denouement'], apple_minimal: ['quiet', 'attention', 'focus', 'signature', 'resolve'] }
    const actBeats = beats[analysis.genre] || beats.cinematic
    const acts = []
    let currentTime = 0
    for (let i = 0; i < actBeats.length; i++) {
      const fraction = ratio[Math.min(i, ratio.length - 1)]
      const duration = Math.round(totalDuration * fraction * 100) / 100
      acts.push({ index: i, beat: actBeats[i], duration, startTime: Math.round(currentTime * 100) / 100, intensity: 0.1 + (i / Math.max(actBeats.length - 1, 1)) * 0.7, transitions: i < actBeats.length - 1 ? direction.transitions : null })
      currentTime += duration
    }
    return acts
  }

  _generatePacingCurve(acts) {
    return acts.map(a => ({ time: a.startTime, intensity: a.intensity }))
  }

  _findEmotionalPeak(acts) {
    let peak = null
    for (const a of acts) { if (!peak || a.intensity > peak.intensity) peak = a }
    return peak
  }

  destroy() {}
}