class EnhancedPreviewAnalysisEngine {
  constructor(providerManager) {
    this.providerManager = providerManager
    this.analysisHistory = new Map()
  }

  async advancedAnalyze(previewData, context = {}) {
    const { scenes, motionPlan, creativeDirection, timeline } = previewData
    const analysisId = 'eanalysis_' + Date.now()

    let aiAnalysis = null
    if (this.providerManager) {
      try {
        aiAnalysis = await this._aiDeepAnalyze(previewData, context)
      } catch {}
    }

    const result = aiAnalysis || this._localDeepAnalyze(previewData, context)
    result.analysisId = analysisId
    result._timestamp = Date.now()
    this.analysisHistory.set(analysisId, result)
    return result
  }

  async _aiDeepAnalyze(previewData, context) {
    const scenesText = (previewData.scenes || []).map(s =>
      `Scene ${s.id}: "${s.title}" — ${s.duration}s — Camera: ${s.camera} — Transition: ${s.transition} — Motion: ${s.motion} — Emotion: ${s.emotion}`
    ).join('\n')

    const prompt = `You are a master cinematic evaluator. Perform a deep cinematic analysis of this motion design preview.

SCENES:
${scenesText || 'No scenes'}

CREATIVE DIRECTION:
${JSON.stringify(previewData.creativeDirection || {}, null, 2)}

CONTEXT: ${context.prompt || 'General motion design'}

Analyze deeply across these dimensions and return ONLY valid JSON:
{
  "emotionalContinuity": {
    "score": 0-10,
    "analysis": "detailed analysis of emotional flow across scenes",
    "breaks": ["list of any emotional continuity breaks"],
    "strength": "consistent | improving | varied | fragmented"
  },
  "sceneCoherence": {
    "score": 0-10,
    "analysis": "how well scenes connect visually and narratively",
    "disconnects": ["list of any disconnects"],
    "coherence": "seamless | connected | adequate | disjointed"
  },
  "cinematicConsistency": {
    "score": 0-10,
    "analysis": "consistency of cinematic language throughout",
    "styleMaintained": true/false,
    "consistency": "unified | mostly-unified | fragmented | inconsistent"
  },
  "typographyHierarchy": {
    "score": 0-10,
    "analysis": "quality of typographic hierarchy and readability",
    "issues": ["list of typography issues"],
    "hierarchyQuality": "excellent | good | adequate | poor"
  },
  "motionFatigue": {
    "score": 0-10,
    "analysis": "analysis of viewer fatigue risk from motion density",
    "fatigueFactors": ["factors contributing to fatigue"],
    "fatigueRisk": "low | moderate | high | critical"
  },
  "transitionOveruse": {
    "score": 0-10,
    "analysis": "assessment of transition variety and overuse patterns",
    "overused": ["transitions that are overused"],
    "overuseLevel": "none | minimal | noticeable | excessive"
  },
  "narrativeProgression": {
    "score": 0-10,
    "analysis": "quality of narrative progression and story arc",
    "arcPhases": ["hook", "build", "climax", "resolution"],
    "narrativeQuality": "compelling | coherent | basic | absent"
  },
  "attentionManagement": {
    "score": 0-10,
    "analysis": "how well viewer attention is guided and maintained",
    "attentionTechniques": ["techniques used"],
    "attentionQuality": "masterful | effective | adequate | scattered"
  },
  "overallDeepScore": 0-10,
  "deepStrengths": ["3-5 key strengths"],
  "deepImprovements": ["3-5 key improvements"],
  "cinematicRating": "premium | professional | developing | basic",
  "viewerExperiencePrediction": "description of expected viewer experience"
}`

    try {
      const result = await this.providerManager.generate('openai', 'gpt-4o-mini', prompt, {
        maxTokens: 4096,
        temperature: 0.2,
        responseFormat: { type: 'json_object' }
      })

      if (!result || !result.content) return null
      const cleaned = result.content.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim()
      return { ...JSON.parse(cleaned), _source: 'ai' }
    } catch {
      return null
    }
  }

  _localDeepAnalyze(previewData, context) {
    const scenes = previewData.scenes || []
    const direction = previewData.creativeDirection || {}
    const motion = previewData.motionPlan || {}

    const emotionalContinuity = this._analyzeEmotionalContinuity(scenes)
    const sceneCoherence = this._analyzeSceneCoherence(scenes)
    const cinematicConsistency = this._analyzeCinematicConsistency(scenes, direction)
    const typographyHierarchy = this._analyzeTypographyHierarchy(direction)
    const motionFatigue = this._analyzeMotionFatigue(scenes, motion)
    const transitionOveruse = this._analyzeTransitionOveruse(scenes)
    const narrativeProgression = this._analyzeNarrativeProgression(scenes)
    const attentionManagement = this._analyzeAttentionManagement(scenes)

    const scores = [
      emotionalContinuity.score, sceneCoherence.score, cinematicConsistency.score,
      typographyHierarchy.score, motionFatigue.score, transitionOveruse.score,
      narrativeProgression.score, attentionManagement.score
    ]
    const overallScore = scores.reduce((a, b) => a + b, 0) / scores.length

    return {
      emotionalContinuity,
      sceneCoherence,
      cinematicConsistency,
      typographyHierarchy,
      motionFatigue,
      transitionOveruse,
      narrativeProgression,
      attentionManagement,
      overallDeepScore: Math.round(overallScore * 10) / 10,
      deepStrengths: this._extractDeepStrengths(emotionalContinuity, cinematicConsistency, narrativeProgression),
      deepImprovements: this._extractDeepImprovements(motionFatigue, transitionOveruse, attentionManagement),
      cinematicRating: overallScore >= 8 ? 'premium' : overallScore >= 6.5 ? 'professional' : overallScore >= 4.5 ? 'developing' : 'basic',
      viewerExperiencePrediction: this._predictViewerExperience(overallScore, emotionalContinuity),
      _source: 'local'
    }
  }

  _analyzeEmotionalContinuity(scenes) {
    if (scenes.length < 2) return { score: 7, analysis: 'Single scene — emotional continuity inherent', breaks: [], strength: 'consistent' }

    const emotions = scenes.map(s => ({ emotion: s.emotion || 'neutral', intensity: s.emotionalIntensity || 0.5 }))
    const breaks = []
    let continuityScore = 7

    for (let i = 1; i < emotions.length; i++) {
      const prev = emotions[i - 1]
      const curr = emotions[i]

      if (prev.emotion !== curr.emotion) {
        if (Math.abs(prev.intensity - curr.intensity) > 0.5) {
          breaks.push({ at: `Scene ${i}→${i + 1}`, from: prev.emotion, to: curr.emotion, severity: 'abrupt' })
          continuityScore -= 1.5
        } else if (prev.intensity !== curr.intensity) {
          continuityScore -= 0.5
        }
      } else if (prev.intensity === curr.intensity && scenes.length > 3) {
        continuityScore -= 0.3
      }
    }

    if (breaks.length === 0) continuityScore += 1

    return {
      score: Math.round(Math.max(continuityScore, 1) * 10) / 10,
      analysis: breaks.length === 0 ? 'Emotional flow is smooth with consistent tonal progression across scenes' :
        `${breaks.length} emotional continuity breaks detected — transitions between different emotional states could be softened`,
      breaks,
      strength: breaks.length === 0 ? 'consistent' : breaks.length <= 1 ? 'improving' : 'varied'
    }
  }

  _analyzeSceneCoherence(scenes) {
    if (scenes.length < 2) return { score: 7, analysis: 'Single scene — coherence inherent', disconnects: [], coherence: 'seamless' }

    const disconnects = []
    let coherenceScore = 7
    const cameras = new Set(scenes.map(s => s.camera))
    const styles = new Set(scenes.map(s => s.style || s.effect))

    if (cameras.size > scenes.length * 0.7 && scenes.length > 3) {
      disconnects.push({ type: 'camera-over-variety', description: 'Too many distinct camera styles across scenes may feel inconsistent' })
      coherenceScore -= 1
    }

    if (styles.size > 1 && styles.size <= 2) {
      coherenceScore += 1
    } else if (styles.size > 3) {
      disconnects.push({ type: 'style-fragmentation', description: 'Multiple distinct visual styles may fragment scene coherence' })
      coherenceScore -= 1.5
    }

    for (let i = 0; i < scenes.length - 1; i++) {
      const current = scenes[i]
      const next = scenes[i + 1]
      if (current.camera === next.camera && current.motion === next.motion && current.emotion === next.emotion) {
        disconnects.push({ type: 'adjacent-similarity', description: `Scene ${i + 1} and ${i + 2} have identical camera, motion, and emotion — may feel like same scene` })
        coherenceScore -= 0.5
      }
    }

    return {
      score: Math.round(Math.max(coherenceScore, 1) * 10) / 10,
      analysis: disconnects.length === 0 ? 'Scenes maintain strong visual and narrative coherence throughout' :
        `${disconnects.length} coherence issues detected — consider unifying visual language across scenes`,
      disconnects,
      coherence: disconnects.length === 0 ? 'seamless' : disconnects.length <= 1 ? 'connected' : 'adequate'
    }
  }

  _analyzeCinematicConsistency(scenes, direction) {
    if (scenes.length === 0) return { score: 5, analysis: 'No scenes to evaluate', styleMaintained: false, consistency: 'inconsistent' }

    let score = 7
    const cinematicElements = []

    const hasCinematicCamera = scenes.some(s => {
      const cam = (s.camera || '').toLowerCase()
      return /cinematic|dolly|push|pull|orbit|parallax|pan|tilt|dutch/i.test(cam)
    })
    const hasCinematicMotion = scenes.some(s => {
      const m = (s.motion || '').toLowerCase()
      return /cinematic|reveal|dramatic|float|glide|kinetic|burst/i.test(m)
    })
    const hasEmotionalVariety = new Set(scenes.map(s => s.emotion)).size > 1
    const hasTransitionVariety = new Set(scenes.map(s => s.transition)).size > 1

    if (hasCinematicCamera) cinematicElements.push('camera')
    if (hasCinematicMotion) cinematicElements.push('motion')
    if (hasEmotionalVariety) cinematicElements.push('emotion')
    if (hasTransitionVariety) cinematicElements.push('transition')

    score += Math.min(cinematicElements.length * 0.75, 3)
    const styleMaintained = cinematicElements.length >= 2

    return {
      score: Math.round(Math.min(score, 10) * 10) / 10,
      analysis: styleMaintained ? 'Cinematic language is consistently applied across scenes with good variety in camera, motion, and emotion' :
        'Cinematic elements are present but not consistently applied — strengthens coherence when unified',
      styleMaintained,
      cinematicElements,
      consistency: styleMaintained && cinematicElements.length >= 3 ? 'unified' :
        styleMaintained ? 'mostly-unified' : 'fragmented'
    }
  }

  _analyzeTypographyHierarchy(direction) {
    if (!direction || !direction.typography) {
      return { score: 5, analysis: 'No typography direction specified', issues: ['missing typography direction'], hierarchyQuality: 'poor' }
    }

    const issues = []
    let score = 6
    const type = direction.typography.toLowerCase()

    if (/serif|elegant|editorial/.test(type)) score += 1.5
    if (/display|bold|heavy/.test(type)) score += 0.5
    if (/sans|modern|clean|geometric/.test(type)) score += 1

    if (direction.typographyHierarchy) {
      score += 2
    } else if (!/single|one|uniform|mono/.test(type)) {
      issues.push('Typography hierarchy not explicitly defined')
      score -= 0.5
    }

    if (!direction.tracking && !direction.letterSpacing) {
      issues.push('Typography tracking/spacing not specified')
      score -= 0.3
    }

    return {
      score: Math.round(Math.max(Math.min(score, 10), 1) * 10) / 10,
      analysis: issues.length === 0 ? 'Typography hierarchy is well-defined with clear role differentiation' :
        `Typography direction exists but ${issues.length} aspects need attention`,
      issues,
      hierarchyQuality: score >= 8 ? 'excellent' : score >= 6 ? 'good' : score >= 4 ? 'adequate' : 'poor'
    }
  }

  _analyzeMotionFatigue(scenes, motion) {
    if (scenes.length < 2) return { score: 8, analysis: 'Single scene — fatigue risk minimal', fatigueFactors: [], fatigueRisk: 'low' }

    const factors = []
    let fatigueScore = 8

    const highEnergyCount = scenes.filter(s => {
      const m = (s.motion || '').toLowerCase()
      return /fast|rapid|kinetic|burst|explosive|dynamic/i.test(m)
    }).length

    const highEnergyRatio = highEnergyCount / scenes.length
    if (highEnergyRatio > 0.7) {
      factors.push(`${highEnergyCount}/${scenes.length} scenes are high-energy — may cause viewer fatigue`)
      fatigueScore -= 2
    } else if (highEnergyRatio > 0.5) {
      factors.push(`${highEnergyCount}/${scenes.length} scenes are high-energy — moderate fatigue risk`)
      fatigueScore -= 1
    }

    const shortSceneCount = scenes.filter(s => (s.duration || 2) < 1.5).length
    const shortRatio = shortSceneCount / scenes.length
    if (shortRatio > 0.6) {
      factors.push(`${shortSceneCount}/${scenes.length} scenes under 1.5s — rapid cutting may exhaust viewers`)
      fatigueScore -= 1.5
    }

    const staticMoments = scenes.filter(s => {
      const m = (s.motion || '').toLowerCase()
      return /static|still|pause|hold|rest|breathe/i.test(m) || (!s.motion && (s.duration || 2) > 2)
    }).length

    if (staticMoments < Math.ceil(scenes.length * 0.2)) {
      factors.push('No dedicated breathing/rest moments — continuous motion without pause')
      fatigueScore -= 1.5
    }

    const cameraMotionCount = scenes.filter(s => s.camera && s.camera.length > 3).length
    if (cameraMotionCount > scenes.length * 0.8 && scenes.length > 3) {
      factors.push('Continuous camera movement without static anchor points')
      fatigueScore -= 1
    }

    return {
      score: Math.round(Math.max(fatigueScore, 1) * 10) / 10,
      analysis: fatigueScore >= 8 ? 'Motion fatigue risk is low — good balance of energy and rest' :
        fatigueScore >= 6 ? 'Moderate motion fatigue risk — consider adding more rest moments' :
        'High motion fatigue risk — significant reduction in motion density recommended',
      fatigueFactors: factors,
      fatigueRisk: fatigueScore >= 8 ? 'low' : fatigueScore >= 6 ? 'moderate' : 'high'
    }
  }

  _analyzeTransitionOveruse(scenes) {
    if (scenes.length <= 1) return { score: 8, analysis: 'Single scene — no transitions to overuse', overused: [], overuseLevel: 'none' }

    const transitions = scenes.map(s => (s.transition || 'cut').toLowerCase())
    const transitionCounts = {}
    for (const t of transitions) {
      transitionCounts[t] = (transitionCounts[t] || 0) + 1
    }

    const overused = []
    let overuseScore = 8

    for (const [trans, count] of Object.entries(transitionCounts)) {
      const ratio = count / transitions.length
      if (ratio > 0.6 && transitions.length > 2) {
        overused.push(`${trans} (${count}/${transitions.length} scenes, ${Math.round(ratio * 100)}%)`)
        overuseScore -= 2
      } else if (ratio > 0.4 && transitions.length > 3) {
        overused.push(`${trans} (${count}/${transitions.length} scenes, ${Math.round(ratio * 100)}%)`)
        overuseScore -= 1
      }
    }

    const uniqueCount = Object.keys(transitionCounts).length
    if (uniqueCount === 1 && transitions.length > 2) {
      overuseScore -= 1
    } else if (uniqueCount >= 3) {
      overuseScore += 1
    }

    return {
      score: Math.round(Math.max(Math.min(overuseScore, 10), 1) * 10) / 10,
      analysis: overused.length === 0 ? 'Transition variety is well-balanced — no single transition dominates' :
        `${overused.length} transition type${overused.length > 1 ? 's are' : ' is'} overused — consider distributing transition types more evenly`,
      overused,
      overuseLevel: overused.length === 0 ? 'none' : overuseScore >= 6 ? 'minimal' : 'noticeable'
    }
  }

  _analyzeNarrativeProgression(scenes) {
    if (scenes.length < 2) return { score: 6, analysis: 'Single scene — narrative arc incomplete', arcPhases: ['hook'], narrativeQuality: 'basic' }

    let score = 6
    const arcPhases = []
    const emotions = scenes.map(s => s.emotion || '')
    const uniqueEmotions = new Set(emotions)

    if (scenes.length >= 1) arcPhases.push('hook')
    if (scenes.length >= 2) arcPhases.push('build')
    if (scenes.length >= 3) arcPhases.push('climax')
    if (scenes.length >= 4) arcPhases.push('resolution')

    const hasEmotionalProgression = emotions.some((e, i) => i > 0 && e !== emotions[i - 1])
    const startsStrong = scenes[0].emotion && /anticipat|curios|wonder|tension|excit/i.test(scenes[0].emotion)
    const endsWithResolution = scenes[scenes.length - 1].emotion && /resolv|satisf|calm|peace|complet/i.test(scenes[scenes.length - 1].emotion)

    if (startsStrong) score += 1.5
    if (endsWithResolution) score += 1.5
    if (hasEmotionalProgression) score += 1.5
    if (uniqueEmotions.size >= 3) score += 1

    if (scenes.length < 3) score -= 1.5

    return {
      score: Math.round(Math.max(Math.min(score, 10), 1) * 10) / 10,
      analysis: score >= 8 ? 'Strong narrative arc with clear progression from hook through build-up to meaningful resolution' :
        score >= 6 ? 'Basic narrative structure present with some emotional progression' :
        'Narrative arc needs strengthening — consider adding more phases of the story journey',
      arcPhases,
      narrativeQuality: score >= 8 ? 'compelling' : score >= 6 ? 'coherent' : score >= 4 ? 'basic' : 'absent'
    }
  }

  _analyzeAttentionManagement(scenes) {
    if (scenes.length === 0) return { score: 5, analysis: 'No scenes to evaluate', attentionTechniques: [], attentionQuality: 'scattered' }

    const techniques = []
    let score = 6

    for (let i = 0; i < scenes.length; i++) {
      const s = scenes[i]
      const motion = (s.motion || '').toLowerCase()
      const camera = (s.camera || '').toLowerCase()
      const emotion = (s.emotion || '').toLowerCase()

      if (i === 0) {
        techniques.push('opening-hook')
        if (/anticipat|curios|mystery|wonder|tension|striking|dramatic/i.test(emotion)) {
          score += 0.5
          techniques.push('emotion-hook')
        }
      }

      if (/push.*in|zoom.*in|focus/i.test(motion + ' ' + camera)) {
        score += 0.5
        if (!techniques.includes('selective-focus')) techniques.push('selective-focus')
      }
      if (/reveal|unveil|expos|appear/i.test(motion)) {
        score += 0.5
        if (!techniques.includes('progressive-disclosure')) techniques.push('progressive-disclosure')
      }
      if (/burst|explod|expand|scatter|radiate/i.test(motion)) {
        score += 0.5
        if (!techniques.includes('visual-impact')) techniques.push('visual-impact')
      }
      if (/static|still|pause|hold/i.test(motion) && (s.duration || 2) > 2) {
        score += 0.3
        if (!techniques.includes('rest-point')) techniques.push('rest-point')
      }
    }

    if (scenes.length >= 3) {
      const midPoint = Math.floor(scenes.length / 2)
      const hasMidShift = scenes[midPoint].emotion !== scenes[0].emotion
      if (hasMidShift) {
        techniques.push('mid-point-shift')
        score += 0.5
      }
    }

    return {
      score: Math.round(Math.max(Math.min(score, 10), 1) * 10) / 10,
      analysis: techniques.length >= 3 ? 'Attention is well-managed through multiple techniques — hooks, focus shifts, and rest points create guided viewer journey' :
        techniques.length >= 2 ? 'Some attention management techniques present but more variety would improve guidance' :
        'Attention management relies on basic sequencing — add focus, reveal, and rest techniques',
      attentionTechniques: [...new Set(techniques)],
      attentionQuality: score >= 8 ? 'masterful' : score >= 6.5 ? 'effective' : score >= 4.5 ? 'adequate' : 'scattered'
    }
  }

  _extractDeepStrengths(emotionalContinuity, cinematicConsistency, narrativeProgression) {
    const strengths = []

    if (emotionalContinuity.score >= 7) strengths.push('Emotional continuity is well-maintained throughout the sequence')
    if (cinematicConsistency.score >= 7) strengths.push('Cinematic language is consistently applied with professional coherence')
    if (narrativeProgression.score >= 7) strengths.push('Narrative structure provides compelling story progression')
    if (emotionalContinuity.strength === 'consistent') strengths.push('Smooth emotional transitions create immersive viewer experience')

    if (strengths.length === 0) strengths.push('Foundational structure is in place for further refinement')

    return strengths.slice(0, 4)
  }

  _extractDeepImprovements(motionFatigue, transitionOveruse, attentionManagement) {
    const improvements = []

    if (motionFatigue.fatigueRisk === 'high' || motionFatigue.fatigueRisk === 'moderate') {
      improvements.push('Reduce motion density — add more rest moments between high-energy sequences to prevent viewer fatigue')
    }
    if (transitionOveruse.overused.length > 0) {
      improvements.push('Diversify transition palette — reduce reliance on overused transition types for more dynamic flow')
    }
    if (attentionManagement.attentionQuality === 'adequate' || attentionManagement.attentionQuality === 'scattered') {
      improvements.push('Strengthen attention guidance — use selective focus and progressive disclosure techniques more intentionally')
    }

    if (improvements.length === 0) improvements.push('Refine micro-transitions and motion easing for even smoother viewer experience')

    return improvements.slice(0, 4)
  }

  _predictViewerExperience(overallScore, emotionalContinuity) {
    if (overallScore >= 8) {
      return 'Viewers will experience a premium, emotionally engaging sequence that maintains attention throughout with satisfying narrative resolution.'
    }
    if (overallScore >= 6.5) {
      return 'Viewers will find the sequence professional and coherent with some emotionally resonant moments, though pacing could be more refined for maximum engagement.'
    }
    if (overallScore >= 4.5) {
      return 'Viewers may experience some engagement but emotional disconnects and motion fatigue could reduce overall impact.'
    }
    return 'Viewers are likely to experience attention drift due to narrative gaps, motion fatigue, or inconsistent cinematic language.'
  }

  getAnalysis(analysisId) {
    return this.analysisHistory.get(analysisId) || null
  }

  getHistory() {
    const result = []
    for (const [id, analysis] of this.analysisHistory) {
      result.push({
        id,
        overallDeepScore: analysis.overallDeepScore,
        cinematicRating: analysis.cinematicRating,
        _timestamp: analysis._timestamp
      })
    }
    return result.sort((a, b) => (b._timestamp || 0) - (a._timestamp || 0)).slice(0, 20)
  }

  destroy() {
    this.analysisHistory.clear()
  }
}

module.exports = { EnhancedPreviewAnalysisEngine }
