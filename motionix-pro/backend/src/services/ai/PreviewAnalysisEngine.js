class PreviewAnalysisEngine {
  constructor(providerManager) {
    this.providerManager = providerManager
    this.analysisHistory = new Map()
  }

  async analyze(previewData, context = {}) {
    const { scenes, motionPlan, creativeDirection, snapshotUrl, timeline } = previewData
    const analysisId = 'analysis_' + Date.now()

    let aiAnalysis = null
    if (this.providerManager) {
      try {
        aiAnalysis = await this._aiAnalyze(previewData, context)
      } catch {}
    }

    const result = aiAnalysis || this._localAnalyze(previewData, context)
    result.analysisId = analysisId
    result._timestamp = Date.now()
    this.analysisHistory.set(analysisId, result)
    return result
  }

  async _aiAnalyze(previewData, context) {
    const scenesText = (previewData.scenes || []).map(s =>
      `Scene ${s.id}: "${s.title}" — ${s.duration}s — Camera: ${s.camera} — Transition: ${s.transition} — Motion: ${s.motion} — Emotion: ${s.emotion} — Pacing: ${s.pacing}`
    ).join('\n')

    const direction = previewData.creativeDirection || {}
    const motion = previewData.motionPlan || {}
    const timeline = previewData.timeline || {}

    const prompt = `You are a cinematic preview analysis expert. Analyze this motion design preview and provide real quality scores.

PREVIEW DATA:
Scenes:
${scenesText || 'No scenes'}

Creative Direction:
${JSON.stringify(direction, null, 2)}

Motion Plan:
${JSON.stringify(motion, null, 2)}

Timeline:
${JSON.stringify(timeline, null, 2)}

Context: ${context.prompt || 'General motion design'}

Respond with ONLY valid JSON (no markdown, no explanation):
{
  "pacingScore": 0.0-10.0,
  "compositionScore": 0.0-10.0,
  "motionQuality": 0.0-10.0,
  "typographyReadability": 0.0-10.0,
  "transitionContinuity": 0.0-10.0,
  "cinematicBalance": 0.0-10.0,
  "emotionalRhythm": 0.0-10.0,
  "visualConsistency": 0.0-10.0,
  "overallScore": 0.0-10.0,
  "analysis": ["specific insight about pacing", "specific insight about composition", "specific insight about motion"],
  "strengths": ["key strength 1", "key strength 2"],
  "improvements": ["suggested improvement 1", "suggested improvement 2"],
  "cinematicQuality": "premium|good|average|needs-work",
  "pacingAssessment": "detailed pacing analysis text",
  "compositionAssessment": "detailed composition analysis text",
  "motionAssessment": "detailed motion analysis text"
}`

    const result = await this.providerManager.generate('openai', 'gpt-4o-mini', prompt, {
      maxTokens: 2048, temperature: 0.3
    })

    if (!result || !result.content) return null
    const cleaned = result.content.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim()
    return { ...JSON.parse(cleaned), _source: 'ai' }
  }

  _localAnalyze(previewData, context) {
    const scenes = previewData.scenes || []
    const direction = previewData.creativeDirection || {}
    const motion = previewData.motionPlan || {}

    const pacingScore = this._scorePacing(scenes, motion)
    const compositionScore = this._scoreComposition(scenes, direction)
    const motionQuality = this._scoreMotionQuality(scenes, motion)
    const typographyScore = this._scoreTypography(direction)
    const transitionScore = this._scoreTransitions(scenes)
    const cinematicScore = this._scoreCinematic(scenes, direction)
    const emotionScore = this._scoreEmotionalRhythm(scenes)
    const consistencyScore = this._scoreConsistency(scenes, direction)

    const analysis = []
    const strengths = []
    const improvements = []

    if (pacingScore >= 7) {
      analysis.push('Pacing rhythm supports the narrative structure effectively')
      strengths.push('Strong pacing control with good scene duration balance')
    } else if (pacingScore >= 5) {
      analysis.push('Pacing is adequate but could benefit from more variation')
      improvements.push('Consider varying scene durations for better rhythmic impact')
    } else {
      analysis.push('Pacing needs restructuring to support narrative flow')
      improvements.push('Restructure scene timing to create better narrative tension')
    }

    if (compositionScore >= 7) {
      analysis.push('Composition maintains visual clarity and hierarchy')
      strengths.push('Clean composition with strong visual hierarchy')
    } else {
      improvements.push('Review composition balance across scenes for consistency')
    }

    if (motionQuality >= 7) {
      analysis.push('Motion quality is smooth with appropriate ease and timing')
      strengths.push('Smooth motion with cinematic easing curves')
    } else if (motionQuality >= 5) {
      analysis.push('Motion is functional but lacks cinematic finesse')
      improvements.push('Add more deliberate easing and anticipation to key movements')
    }

    if (typographyScore >= 7) {
      analysis.push('Typography supports the visual hierarchy and brand tone')
      strengths.push('Typography aligns with the cinematic direction')
    } else {
      improvements.push('Typography presence could be strengthened to match cinematic tone')
    }

    if (transitionScore >= 7) {
      analysis.push('Transitions maintain visual continuity between scenes')
      strengths.push('Smooth transitions preserve emotional continuity')
    } else {
      improvements.push('Transition variety could enhance scene-to-scene flow')
    }

    if (cinematicScore >= 7) {
      analysis.push('Cinematic balance achieves professional quality')
      strengths.push('Strong cinematic sensibility throughout')
    } else {
      improvements.push('Overall cinematic quality could be elevated with more dramatic camera work')
    }

    return {
      pacingScore: Math.round(pacingScore * 10) / 10,
      compositionScore: Math.round(compositionScore * 10) / 10,
      motionQuality: Math.round(motionQuality * 10) / 10,
      typographyReadability: Math.round(typographyScore * 10) / 10,
      transitionContinuity: Math.round(transitionScore * 10) / 10,
      cinematicBalance: Math.round(cinematicScore * 10) / 10,
      emotionalRhythm: Math.round(emotionScore * 10) / 10,
      visualConsistency: Math.round(consistencyScore * 10) / 10,
      overallScore: Math.round((pacingScore + compositionScore + motionQuality + typographyScore + transitionScore + cinematicScore + emotionScore + consistencyScore) / 8 * 10) / 10,
      analysis: analysis.slice(0, 5),
      strengths: strengths.slice(0, 3),
      improvements: improvements.slice(0, 3),
      cinematicQuality: pacingScore >= 8 && cinematicScore >= 8 ? 'premium' : pacingScore >= 6 ? 'good' : pacingScore >= 4 ? 'average' : 'needs-work',
      pacingAssessment: this._pacingAssessment(scenes, motion),
      compositionAssessment: this._compositionAssessment(scenes, direction),
      motionAssessment: this._motionAssessment(scenes, motion),
      _source: 'local'
    }
  }

  _scorePacing(scenes, motion) {
    if (scenes.length === 0) return 5
    const durations = scenes.map(s => s.duration || 2)
    const avg = durations.reduce((a, b) => a + b, 0) / durations.length
    const variance = durations.reduce((sum, d) => sum + Math.pow(d - avg, 2), 0) / durations.length
    const varietyScore = Math.min(variance * 2, 3)
    const lengthScore = scenes.length >= 3 ? Math.min(scenes.length / 6, 1) * 3 : scenes.length * 0.8
    const pacing = (motion.pacing || '').toLowerCase()
    const intentScore = /cinematic|slow|dynamic/.test(pacing) ? 2 : 1
    return Math.min(3 + varietyScore + lengthScore + intentScore, 10)
  }

  _scoreComposition(scenes, direction) {
    let score = 5
    if (scenes.length > 0) score += 1
    const cameraCount = new Set(scenes.map(s => s.camera)).size
    score += Math.min(cameraCount * 0.5, 2)
    if (direction && direction.typography) score += 0.5
    if (direction && direction.colorDirection) score += 0.5
    return Math.min(score, 10)
  }

  _scoreMotionQuality(scenes, motion) {
    let score = 5
    const motionTypes = scenes.filter(s => s.motion && s.motion.length > 5).length
    score += Math.min(motionTypes * 0.5, 2)
    const easing = (motion.easing || '').toLowerCase()
    if (/smooth|premium|cubic|elastic/.test(easing)) score += 1.5
    if (motion.energy && motion.energy.length > 0) score += 0.5
    if (scenes.some(s => s.movement && s.movement.length > 5)) score += 1
    return Math.min(score, 10)
  }

  _scoreTypography(direction) {
    let score = 5
    if (!direction) return score
    if (direction.typography) score += 2
    const type = (direction.typography || '').toLowerCase()
    if (/serif|sans|geometric|grotesk|elegant/.test(type)) score += 1.5
    if (/cinematic|display|premium|modern/.test(type)) score += 0.5
    if (direction.concept && direction.concept.length > 20) score += 0.5
    return Math.min(score, 10)
  }

  _scoreTransitions(scenes) {
    if (scenes.length <= 1) return 7
    let score = 5
    const hasTransitions = scenes.some(s => s.transition && s.transition.length > 3)
    if (hasTransitions) score += 2
    const uniqueTransitions = new Set(scenes.map(s => s.transition)).size
    score += Math.min(uniqueTransitions * 0.5, 2)
    if (scenes.every(s => s.transition)) score += 1
    return Math.min(score, 10)
  }

  _scoreCinematic(scenes, direction) {
    let score = 5
    const cameraTerms = /cinematic|dolly|push|pull|orbit|parallax|pan|tilt|zoom|dutch|drift|glide/i
    const motionTerms = /cinematic|dramatic|elegant|premium|floating|kinetic|reveal/i
    const cameraCount = scenes.filter(s => cameraTerms.test(s.camera || '')).length
    score += Math.min(cameraCount * 0.7, 2.5)
    const motionCount = scenes.filter(s => motionTerms.test(s.motion || '')).length
    score += Math.min(motionCount * 0.5, 1.5)
    if (direction && /cinematic|premium|dramatic|epic/i.test(direction.mood || '')) score += 1
    return Math.min(score, 10)
  }

  _scoreEmotionalRhythm(scenes) {
    if (scenes.length < 2) return 6
    const emotions = scenes.map(s => s.emotion || '').filter(Boolean)
    if (emotions.length < 2) return 6
    const unique = new Set(emotions).size
    const variety = Math.min(unique / emotions.length * 5, 3)
    const hasArc = /anticipat|curiosity|build|peak|climax|resolv|satisf/.test(emotions.join(' ')) ? 2 : 0
    return Math.min(4 + variety + hasArc, 10)
  }

  _scoreConsistency(scenes, direction) {
    let score = 6
    if (scenes.length > 0 && direction) score += 1
    const cameras = new Set(scenes.map(s => s.camera))
    if (cameras.size >= 2) score += 1
    if (direction && direction.mood) score += 1
    if (scenes.every(s => s.emotion)) score += 0.5
    return Math.min(score, 10)
  }

  _pacingAssessment(scenes, motion) {
    const avgDur = scenes.length > 0 ? scenes.reduce((s, sc) => s + (sc.duration || 2), 0) / scenes.length : 0
    const pacing = (motion.pacing || 'cinematic')
    if (avgDur > 3) return `Slow cinematic pacing (${avgDur.toFixed(1)}s avg per scene) — supports emotional weight and premium feel`
    if (avgDur > 2) return `Moderate pacing (${avgDur.toFixed(1)}s avg per scene) — balanced for narrative flow`
    return `Fast pacing (${avgDur.toFixed(1)}s avg per scene) — energetic and dynamic`
  }

  _compositionAssessment(scenes, direction) {
    const cameraCount = new Set(scenes.map(s => s.camera)).size
    const typeDir = (direction?.typography || 'modern sans-serif')
    return `${cameraCount} distinct camera styles maintain visual interest. ${typeDir} typography anchors the composition hierarchy.`
  }

  _motionAssessment(scenes, motion) {
    const motionTypes = new Set(scenes.map(s => s.motion)).size
    const easing = (motion.easing || 'smooth')
    return `${motionTypes} motion patterns with ${easing} easing. ${scenes.length} scene${scenes.length > 1 ? 's' : ''} create${scenes.length > 1 ? '' : 's'} a cohesive motion narrative.`
  }

  getAnalysis(analysisId) {
    return this.analysisHistory.get(analysisId) || null
  }

  getHistory() {
    const result = []
    for (const [id, analysis] of this.analysisHistory) {
      result.push({ id, overallScore: analysis.overallScore, cinematicQuality: analysis.cinematicQuality, _timestamp: analysis._timestamp })
    }
    return result.sort((a, b) => (b._timestamp || 0) - (a._timestamp || 0)).slice(0, 20)
  }

  destroy() {
    this.analysisHistory.clear()
  }
}

module.exports = { PreviewAnalysisEngine }
