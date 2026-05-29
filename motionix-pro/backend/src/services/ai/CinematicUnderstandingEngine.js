class CinematicUnderstandingEngine {
  constructor() {
    this.understandingCache = new Map()
  }

  async analyze(scenes, context = {}) {
    const { prompt, creativeDirection, styleProfile } = context
    const analysisId = 'cu_' + Date.now()

    const pacingAnalysis = this._analyzePacing(scenes, context)
    const timingAnalysis = this._analyzeCinematicTiming(scenes, context)
    const rhythmAnalysis = this._analyzeVisualRhythm(scenes)
    const motionPsychology = this._analyzeMotionPsychology(scenes, context)
    const transitionAnalysis = this._analyzeTransitionContinuity(scenes)
    const typographyAnalysis = this._analyzeTypographyEnergy(creativeDirection)
    const storytellingFlow = this._analyzeStorytellingFlow(scenes, creativeDirection)

    const understanding = {
      analysisId,
      pacing: pacingAnalysis,
      cinematicTiming: timingAnalysis,
      visualRhythm: rhythmAnalysis,
      motionPsychology,
      transitionContinuity: transitionAnalysis,
      typographyEnergy: typographyAnalysis,
      storytellingFlow,
      cinematicIntelligence: this._synthesizeIntelligence({
        pacingAnalysis, timingAnalysis, rhythmAnalysis,
        motionPsychology, transitionAnalysis, typographyAnalysis, storytellingFlow
      }),
      recommendations: this._generateRecommendations({
        pacingAnalysis, timingAnalysis, rhythmAnalysis,
        motionPsychology, transitionAnalysis, storytellingFlow
      }),
      _analyzedAt: Date.now()
    }

    this.understandingCache.set(analysisId, understanding)
    return understanding
  }

  _analyzePacing(scenes, context) {
    if (!scenes || scenes.length === 0) {
      return { score: 5, reasoning: 'No scenes to analyze', rhythm: 'unknown' }
    }

    const durations = scenes.map(s => s.duration || 2)
    const totalDuration = durations.reduce((a, b) => a + b, 0)
    const avgDuration = totalDuration / durations.length

    const durationVariation = durations.reduce((sum, d) => sum + Math.abs(d - avgDuration), 0) / durations.length
    const rhythmVariety = durationVariation / Math.max(avgDuration, 0.1)

    let pacingReasoning = ''
    let rhythmType = ''

    if (rhythmVariety > 0.4) {
      rhythmType = 'dynamic-contrast'
      pacingReasoning = `High duration variation (${(rhythmVariety * 100).toFixed(0)}%) creates dynamic rhythmic contrast — scenes breathe with intentional variety. This supports emotional engagement through unexpected pacing shifts.`
    } else if (rhythmVariety > 0.2) {
      rhythmType = 'balanced-flow'
      pacingReasoning = `Moderate duration variation (${(rhythmVariety * 100).toFixed(0)}%) provides natural rhythmic flow while maintaining coherence. Each scene has room to land before the next begins.`
    } else {
      rhythmType = 'uniform-consistent'
      pacingReasoning = `Low duration variation suggests a uniform pacing approach. This works for certain styles (minimal, corporate) but may benefit from more intentional rhythm variation for emotional impact.`
    }

    const slowCount = durations.filter(d => d > 3).length
    const fastCount = durations.filter(d => d < 1.5).length
    const pacingProfile = slowCount > fastCount ? 'slow-cinematic' : fastCount > slowCount ? 'fast-dynamic' : 'balanced'

    let emotionalRationale = ''
    if (pacingProfile === 'slow-cinematic') {
      emotionalRationale = 'Extended scene durations allow emotional immersion and premium atmosphere — each moment has space to resonate with the audience.'
    } else if (pacingProfile === 'fast-dynamic') {
      emotionalRationale = 'Shorter scene durations create energetic momentum and keep audience engagement high — rapid pacing suits high-energy content.'
    } else {
      emotionalRationale = 'Balanced pacing provides narrative versatility — each scene gets appropriate duration for its emotional weight.'
    }

    const smoothnessScore = this._assessPacingSmoothness(durations)
    const transitions = scenes.map(s => (s.transition || 'cut').toLowerCase())
    const transitionDiversity = new Set(transitions).size / Math.max(transitions.length, 1)
    const hasSoftTransitions = transitions.some(t => /fade|dissolve|blur|morph/.test(t))
    const hasDynamicTransitions = transitions.some(t => /wipe|slide|push|zoom/.test(t))

    let transitionQualityReasoning = ''
    if (transitionDiversity > 0.5 && hasSoftTransitions && hasDynamicTransitions) {
      transitionQualityReasoning = 'Transition palette is rich and intentional — soft dissolves for emotional beats, dynamic wipes for energy shifts. This is hallmark of professional cinematic editing.'
    } else if (transitionDiversity > 0.3) {
      transitionQualityReasoning = 'Moderate transition variety present. Consider adding more contrast — soft transitions for emotional moments and dynamic transitions for pacing shifts.'
    } else {
      transitionQualityReasoning = 'Limited transition vocabulary. Professional editing typically uses 3-4 transition types mapped to narrative function.'
    }

    const motionContinuity = this._assessMotionContinuity(scenes)
    const densityBalance = this._assessMotionDensityBalance(scenes)

    const score = Math.min(
      4 +
      rhythmVariety * 3 +
      smoothnessScore * 1.5 +
      transitionDiversity * 1.5 +
      (motionContinuity ? 1 : 0) +
      densityBalance * 0.5 +
      (scenes.length >= 3 ? 0.5 : 0),
      10
    )

    return {
      score: Math.round(score * 10) / 10,
      rhythmType,
      pacingProfile,
      totalDuration,
      avgDuration,
      durationVariation: Math.round(rhythmVariety * 100) / 100,
      smoothnessScore: Math.round(smoothnessScore * 10) / 10,
      transitionQuality: transitionQualityReasoning,
      transitionDiversity: Math.round(transitionDiversity * 10) / 10,
      hasSoftTransitions,
      hasDynamicTransitions,
      motionContinuity,
      densityBalance: Math.round(densityBalance * 10) / 10,
      sceneRhythm: scenes.map((s, i) => ({
        scene: s.title,
        duration: s.duration,
        phase: i === 0 ? 'opening' : i === scenes.length - 1 ? 'closing' : i < scenes.length / 2 ? 'build-up' : 'climax-approach',
        effectivePacing: s.duration > 3 ? 'slow' : s.duration < 1.5 ? 'fast' : 'moderate'
      })),
      reasoning: pacingReasoning,
      emotionalRationale
    }
  }

  _assessPacingSmoothness(durations) {
    if (durations.length < 2) return 0.7
    let smoothness = 1.0
    for (let i = 1; i < durations.length; i++) {
      const ratio = Math.abs(durations[i] - durations[i - 1]) / Math.max(durations[i], durations[i - 1], 0.1)
      if (ratio > 0.8) smoothness -= 0.15
      else if (ratio > 0.5) smoothness -= 0.05
    }
    return Math.max(0, Math.min(1, smoothness))
  }

  _assessMotionContinuity(scenes) {
    if (scenes.length < 2) return true
    let continuityIssues = 0
    for (let i = 0; i < scenes.length - 1; i++) {
      const currentMotion = (scenes[i].motion || scenes[i].movement || '').toLowerCase()
      const nextMotion = (scenes[i + 1].motion || scenes[i + 1].movement || '').toLowerCase()
      if (currentMotion && nextMotion) {
        if (/fast|rapid|kinetic/.test(currentMotion) && /slow|gentle|floating/.test(nextMotion)) {
          continuityIssues++
        }
        if (/push|dolly/.test(currentMotion) && /push|dolly/.test(nextMotion)) {
          continuityIssues++
        }
      }
    }
    return continuityIssues <= 1
  }

  _assessMotionDensityBalance(scenes) {
    if (scenes.length < 2) return 0.7
    const motionScenes = scenes.filter(s => s.motion || s.movement || s.camera).length
    const ratio = motionScenes / scenes.length
    if (ratio > 0.8) return 0.5
    if (ratio > 0.4) return 0.9
    if (ratio > 0.2) return 0.7
    return 0.4
  }

  _analyzeCinematicTiming(scenes, context) {
    if (!scenes || scenes.length === 0) {
      return { score: 5, reasoning: 'No scenes to analyze', timingQuality: 'unknown' }
    }

    const hasVariedCameras = new Set(scenes.map(s => s.camera)).size >= 2
    const hasVariedTransitions = new Set(scenes.map(s => s.transition)).size >= 2
    const hasEmotionalArc = new Set(scenes.map(s => s.emotion)).size >= 2

    let reasoning = ''
    if (hasVariedCameras && hasVariedTransitions && hasEmotionalArc) {
      reasoning = 'Cinematic timing shows strong intentionality — varied camera work, transitions, and emotional beats create a professional rhythm. Each scene has distinct visual identity while maintaining coherence.'
    } else if (hasVariedCameras || hasVariedTransitions) {
      reasoning = 'Some cinematic timing elements are present but the overall rhythm could benefit from more intentional variation across camera, transition, and emotional dimensions.'
    } else {
      reasoning = 'Cinematic timing is uniform — consider adding camera variety and emotional beats to create more engaging visual rhythm.'
    }

    const score = Math.min(5 + (hasVariedCameras ? 1.5 : 0) + (hasVariedTransitions ? 1.5 : 0) + (hasEmotionalArc ? 1.5 : 0), 10)

    return {
      score: Math.round(score * 10) / 10,
      timingQuality: score >= 8 ? 'cinematic-premium' : score >= 6 ? 'balanced-professional' : 'basic-functional',
      cameraVariety: hasVariedCameras,
      transitionVariety: hasVariedTransitions,
      emotionalArcPresent: hasEmotionalArc,
      reasoning
    }
  }

  _analyzeVisualRhythm(scenes) {
    if (!scenes || scenes.length === 0) {
      return { score: 5, reasoning: 'No scenes to analyze', pattern: 'unknown' }
    }

    const motionPatterns = scenes.map(s => {
      const motion = (s.motion || s.movement || '').toLowerCase()
      const camera = (s.camera || '').toLowerCase()
      if (/push|pull|dolly|zoom/.test(motion) || /push|pull|dolly|zoom/.test(camera)) return 'depth-movement'
      if (/pan|tilt|orbit|rotate/.test(motion) || /pan|tilt|orbit/.test(camera)) return 'rotational-movement'
      if (/float|drift|glide|smooth|parallax/.test(motion) || /drift|parallax/.test(camera)) return 'floating-movement'
      if (/reveal|appear|fade|dissolve/.test(motion)) return 'reveal-movement'
      if (/scale|grow|shrink|expand|contract/.test(motion)) return 'scale-movement'
      return 'standard-movement'
    })

    const patternCounts = {}
    for (const p of motionPatterns) {
      patternCounts[p] = (patternCounts[p] || 0) + 1
    }
    const dominantPattern = Object.entries(patternCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'standard-movement'
    const patternVariety = Object.keys(patternCounts).length

    let reasoning = ''
    if (patternVariety >= 3) {
      reasoning = 'Rich visual rhythm with multiple motion patterns interwoven — creates sophisticated kinetic texture that maintains viewer interest through variety.'
    } else if (patternVariety >= 2) {
      reasoning = 'Balanced visual rhythm with complementary motion patterns — provides enough variety while maintaining coherent visual language.'
    } else {
      reasoning = 'Uniform visual rhythm — consistent but may benefit from additional motion pattern variety for more dynamic engagement.'
    }

    const score = Math.min(4 + patternVariety * 1.5 + (scenes.length >= 3 ? 1 : 0), 10)

    return {
      score: Math.round(score * 10) / 10,
      dominantPattern,
      patternVariety,
      patternDistribution: patternCounts,
      motionProgression: motionPatterns,
      reasoning
    }
  }

  _analyzeMotionPsychology(scenes, context) {
    if (!scenes || scenes.length === 0) {
      return { score: 5, reasoning: 'No scenes to analyze', psychologicalImpact: 'unknown' }
    }

    const insights = []

    for (const scene of scenes) {
      const camera = (scene.camera || '').toLowerCase()
      const motion = (scene.motion || '').toLowerCase()
      const emotion = (scene.emotion || '').toLowerCase()

      if (/push|push-in/.test(camera) || /push/.test(motion)) {
        insights.push(`"${scene.title}" uses push-in camera — psychologically creates focus and importance, drawing audience attention to key elements. Push-ins signal significance.`)
      }
      if (/pull|pull-out|pull-back/.test(camera) || /pull/.test(motion)) {
        insights.push(`"${scene.title}" uses pull-out camera — creates context and reveals scale, emotionally provides breathing room or closure.`)
      }
      if (/slow|gentle|floating|drift/.test(camera) || /slow|float|drift|glide/.test(motion)) {
        insights.push(`"${scene.title}" uses slow floating motion — psychologically induces calm, premium feeling. Slow motion signals confidence and luxury.`)
      }
      if (/fast|quick|rapid|dynamic|whip/.test(camera) || /fast|kinetic|dynamic/.test(motion)) {
        insights.push(`"${scene.title}" uses fast dynamic motion — creates excitement and urgency, psychologically increases heart rate and attention.`)
      }
      if (/orbit|around|circular/.test(camera)) {
        insights.push(`"${scene.title}" uses orbital camera — creates a sense of examination and thoroughness, psychologically suggests completeness.`)
      }
      if (/parallax|depth|layer/.test(camera) || /parallax|depth/.test(motion)) {
        insights.push(`"${scene.title}" uses parallax depth — psychologically creates immersive spatial awareness, making the composition feel dimensional and rich.`)
      }
      if (/anticipat|anticipation/i.test(emotion) || /curios/i.test(emotion)) {
        insights.push(`"${scene.title}" evokes anticipation — psychologically prepares the audience for a reveal, creating tension and expectation.`)
      }
      if (/satisf|resolv|complet/i.test(emotion)) {
        insights.push(`"${scene.title}" provides resolution — psychologically delivers closure and satisfaction, completing the narrative loop.`)
      }
    }

    const uniqueEmotions = [...new Set(scenes.map(s => s.emotion))]
    const emotionCount = uniqueEmotions.length
    let emotionalArcAnalysis = ''
    if (emotionCount >= 3) {
      emotionalArcAnalysis = `Strong emotional arc with ${emotionCount} distinct emotional beats — psychologically engaging as emotions progress through a journey, creating empathy and connection.`
    } else if (emotionCount >= 2) {
      emotionalArcAnalysis = `Basic emotional progression with ${emotionCount} emotional states — some psychological engagement, but deeper emotional variety would strengthen connection.`
    } else {
      emotionalArcAnalysis = 'Uniform emotional tone — minimal psychological variation. Consider adding emotional contrast for deeper audience engagement.'
    }

    const score = Math.min(4 + insights.length * 0.8 + emotionCount * 0.5, 10)

    return {
      score: Math.round(score * 10) / 10,
      insights: insights.slice(0, 6),
      emotionalArcAnalysis,
      emotionCount,
      uniqueEmotions,
      psychologicalDepth: insights.length >= 3 ? 'deep' : insights.length >= 1 ? 'moderate' : 'minimal'
    }
  }

  _analyzeTransitionContinuity(scenes) {
    if (!scenes || scenes.length <= 1) {
      return { score: 7, reasoning: 'Single scene — no transitions to analyze', continuity: 'single-scene', transitions: [] }
    }

    const transitions = []
    for (let i = 0; i < scenes.length - 1; i++) {
      const current = scenes[i]
      const next = scenes[i + 1]
      const transitionType = (current.transition || 'cut').toLowerCase()

      let continuityScore = 0.7
      let reasoning = ''
      let motionMatchQuality = 0.5

      if (/fade|dissolve|crossfade/.test(transitionType)) {
        continuityScore = 0.85
        reasoning = `Soft transition (${transitionType}) from "${current.title}" to "${next.title}" — maintains emotional continuity through gentle visual blend. Psychologically, this signals time passage or emotional continuity.`
        motionMatchQuality = 0.8
      } else if (/wipe|slide|push/.test(transitionType)) {
        continuityScore = 0.65
        reasoning = `Dynamic transition (${transitionType}) from "${current.title}" to "${next.title}" — creates energy through spatial movement. Psychologically, this signals a clear scene change or progression.`
        motionMatchQuality = 0.6
      } else if (/cut|hard/i.test(transitionType)) {
        continuityScore = 0.5
        reasoning = `Hard cut from "${current.title}" to "${next.title}" — abrupt but decisive. Psychologically, this signals immediacy and can create emphasis through contrast.`
        motionMatchQuality = 0.4
      } else if (/light.?leak|lens.?flare|glow/.test(transitionType)) {
        continuityScore = 0.75
        reasoning = `Stylized transition (${transitionType}) from "${current.title}" to "${next.title}" — adds cinematic production value. Psychologically, this signals premium production quality.`
        motionMatchQuality = 0.7
      } else if (/morph|blur|zoom/.test(transitionType)) {
        continuityScore = 0.8
        reasoning = `Fluid transition (${transitionType}) from "${current.title}" to "${next.title}" — maintains spatial continuity through shared movement. Psychologically, this creates seamless flow.`
        motionMatchQuality = 0.85
      } else {
        continuityScore = 0.6
        reasoning = `${transitionType} transition from "${current.title}" to "${next.title}" — standard but functional transition maintaining basic continuity.`
        motionMatchQuality = 0.5
      }

      const emotionShift = current.emotion !== next.emotion
      if (emotionShift && continuityScore > 0.6) {
        reasoning += ` Emotional shift from "${current.emotion}" to "${next.emotion}" enhances the transition's narrative purpose.`
        motionMatchQuality += 0.1
      }

      const currentMotion = (current.motion || current.movement || '').toLowerCase()
      const nextMotion = (next.motion || next.movement || '').toLowerCase()
      if (currentMotion && nextMotion) {
        const sameDirection = currentMotion === nextMotion
        const complementaryMotion = (/float|drift|glide/.test(currentMotion) && /float|drift|glide/.test(nextMotion)) ||
          (/push|zoom/.test(currentMotion) && /pull|zoom/.test(nextMotion))
        if (sameDirection || complementaryMotion) {
          motionMatchQuality = Math.min(1, motionMatchQuality + 0.15)
          reasoning += ' Motion direction is consistent across the transition, preserving visual flow.'
        }
      }

      transitions.push({
        from: current.title,
        to: next.title,
        type: current.transition || 'cut',
        continuityScore: Math.round(continuityScore * 100) / 100,
        motionMatchQuality: Math.round(motionMatchQuality * 10) / 10,
        reasoning
      })
    }

    const avgContinuity = transitions.reduce((s, t) => s + t.continuityScore, 0) / transitions.length
    const avgMotionMatch = transitions.reduce((s, t) => s + (t.motionMatchQuality || 0.5), 0) / transitions.length

    let overallReasoning = ''
    if (avgContinuity > 0.75 && avgMotionMatch > 0.7) {
      overallReasoning = `Strong transition continuity (${(avgContinuity * 100).toFixed(0)}%) with excellent motion matching (${(avgMotionMatch * 100).toFixed(0)}%) — scene-to-scene flow is smooth, emotionally coherent, and kinetically consistent. Transitions enhance rather than disrupt the narrative.`
    } else if (avgContinuity > 0.75) {
      overallReasoning = `Strong transition continuity (${(avgContinuity * 100).toFixed(0)}%) — scene-to-scene flow is smooth and emotionally coherent. Transitions support rather than disrupt the narrative.`
    } else if (avgContinuity > 0.55) {
      overallReasoning = `Adequate transition continuity (${(avgContinuity * 100).toFixed(0)}%) — transitions maintain basic flow but could be more intentional about emotional and visual coherence.`
    } else {
      overallReasoning = `Weak transition continuity (${(avgContinuity * 100).toFixed(0)}%) — transitions may feel disjointed. Consider matching transition style to emotional content for better flow.`
    }

    return {
      score: Math.round((avgContinuity * 0.7 + avgMotionMatch * 0.3) * 10),
      continuity: avgContinuity > 0.75 ? 'smooth' : avgContinuity > 0.55 ? 'adequate' : 'disjointed',
      motionMatchQuality: Math.round(avgMotionMatch * 10) / 10,
      transitions,
      avgContinuity: Math.round(avgContinuity * 100) / 100,
      reasoning: overallReasoning
    }
  }

  _analyzeTypographyEnergy(creativeDirection) {
    if (!creativeDirection || !creativeDirection.typography) {
      return { score: 5, reasoning: 'No typography direction specified', energy: 'neutral' }
    }

    const type = creativeDirection.typography.toLowerCase()
    const concept = (creativeDirection.concept || '').toLowerCase()

    let energy = 0.5
    let style = ''

    if (/serif|elegant|editorial|classic/.test(type)) {
      energy = 0.3
      style = 'editorial-elegant'
    } else if (/sans|modern|clean|geometric|grotesk/.test(type)) {
      energy = 0.5
      style = 'modern-clean'
    } else if (/display|bold|heavy|kinetic|dynamic/.test(type)) {
      energy = 0.8
      style = 'dynamic-bold'
    } else if (/tech|futuristic|neon|glitch|digital/.test(type)) {
      energy = 0.75
      style = 'tech-energy'
    } else if (/hand|script|organic|brush/.test(type)) {
      energy = 0.6
      style = 'organic-hand'
    } else {
      energy = 0.45
      style = 'neutral-contemporary'
    }

    if (/cinematic|premium|dramatic|epic/.test(concept)) energy += 0.1
    energy = Math.min(energy, 1)

    let reasoning = ''
    if (energy >= 0.7) {
      reasoning = `High-energy typography (${style}) — bold presence commands attention and creates visual impact. Works well for dynamic content where type is a primary visual element.`
    } else if (energy >= 0.45) {
      reasoning = `Moderate typography energy (${style}) — balanced approach where type supports rather than dominates. Suitable for content-driven narratives.`
    } else {
      reasoning = `Low typography energy (${style}) — restrained approach where type recedes into the background. Effective for premium/minimal aesthetics where imagery carries the narrative.`
    }

    const score = Math.min(4 + energy * 6, 10)

    return {
      score: Math.round(score * 10) / 10,
      energyLevel: energy >= 0.7 ? 'high' : energy >= 0.45 ? 'moderate' : 'low',
      energy,
      style,
      reasoning
    }
  }

  _analyzeStorytellingFlow(scenes, creativeDirection) {
    if (!scenes || scenes.length === 0) {
      return { score: 5, reasoning: 'No scenes to analyze', flowQuality: 'unknown' }
    }

    const emotions = scenes.map(s => s.emotion || '').filter(Boolean)
    const emotionArc = this._detectEmotionArc(emotions)

    const cameras = scenes.map(s => s.camera || '')
    const cameraProgression = this._detectCameraProgression(cameras)

    const hasIntro = scenes.length >= 1
    const hasBuildUp = scenes.length >= 2
    const hasClimax = scenes.length >= 3
    const hasResolution = scenes.length >= 4
    const narrativeCompleteness = [hasIntro, hasBuildUp, hasClimax, hasResolution].filter(Boolean).length / 4

    let reasoning = ''
    if (narrativeCompleteness >= 0.75 && emotionArc === 'progressive') {
      reasoning = `Strong narrative flow with ${scenes.length}-scene structure following: ${emotionArc} emotional arc. Camera progression (${cameraProgression}) supports the visual storytelling.`
    } else if (narrativeCompleteness >= 0.5) {
      reasoning = `Functional narrative flow with basic story structure. ${emotionArc === 'progressive' ? 'Emotional progression' : 'Emotional consistency'} is maintained across scenes.`
    } else {
      reasoning = 'Minimal narrative structure — consider adding more scenes to establish a clear storytelling arc with build-up, climax, and resolution.'
    }

    const score = Math.min(3 + narrativeCompleteness * 4 + (emotionArc === 'progressive' ? 2 : 0) + (scenes.length >= 4 ? 1 : 0), 10)

    return {
      score: Math.round(score * 10) / 10,
      flowQuality: score >= 8 ? 'cinematic-narrative' : score >= 6 ? 'coherent-story' : 'basic-sequence',
      narrativeCompleteness: Math.round(narrativeCompleteness * 100) / 100,
      emotionArc,
      cameraProgression,
      sceneProgression: scenes.map((s, i) => ({
        index: i,
        title: s.title,
        narrativePhase: i === 0 ? 'hook' : i === scenes.length - 1 ? 'resolution' : i < scenes.length / 2 ? 'development' : 'climax-build',
        emotionalBeat: s.emotion || 'neutral'
      })),
      reasoning,
      structuralNotes: [
        !hasBuildUp && 'Add build-up scenes between opening and climax for narrative tension',
        !hasClimax && 'Include a climax scene for emotional peak',
        !hasResolution && 'Add resolution scene for narrative closure'
      ].filter(Boolean)
    }
  }

  _detectEmotionArc(emotions) {
    if (emotions.length < 2) return 'flat'
    const positiveTerms = /excit|wonder|joy|inspire|delight|satisf|anticipat|curios/i
    const negativeTerms = /tension|conflict|sad|melanchol|dark|intense/i
    const resolutionTerms = /satisf|resolv|complet|peace|calm/i

    const hasPositive = emotions.some(e => positiveTerms.test(e))
    const hasNegative = emotions.some(e => negativeTerms.test(e))
    const hasResolution = emotions.some(e => resolutionTerms.test(e))

    if (hasPositive && hasNegative && hasResolution) return 'full-arc'
    if (emotions.length >= 3 && new Set(emotions).size >= 2) return 'progressive'
    return 'consistent'
  }

  _detectCameraProgression(cameras) {
    const variety = new Set(cameras).size
    if (variety >= 3) return 'dynamic-varied'
    if (variety >= 2) return 'moderately-varied'
    return 'uniform'
  }

  _synthesizeIntelligence(analyses) {
    const scores = Object.values(analyses).map(a => a.score || 5).filter(s => typeof s === 'number')
    const avgScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 5

    let level = ''
    if (avgScore >= 8) {
      level = 'cinematic-master'
    } else if (avgScore >= 6.5) {
      level = 'cinematic-competent'
    } else if (avgScore >= 4.5) {
      level = 'cinematic-developing'
    } else {
      level = 'cinematic-basic'
    }

    return {
      overallCinematicScore: Math.round(avgScore * 10) / 10,
      level,
      dimensionScores: {
        pacing: analyses.pacingAnalysis?.score || 5,
        cinematicTiming: analyses.timingAnalysis?.score || 5,
        visualRhythm: analyses.rhythmAnalysis?.score || 5,
        motionPsychology: analyses.motionPsychology?.score || 5,
        transitionContinuity: analyses.transitionAnalysis?.score || 5,
        typographyEnergy: analyses.typographyAnalysis?.score || 5,
        storytellingFlow: analyses.storytellingFlow?.score || 5
      },
      strongestDimension: Object.entries({
        Pacing: analyses.pacingAnalysis?.score || 0,
        'Cinematic Timing': analyses.timingAnalysis?.score || 0,
        'Visual Rhythm': analyses.rhythmAnalysis?.score || 0,
        'Motion Psychology': analyses.motionPsychology?.score || 0,
        Continuity: analyses.transitionAnalysis?.score || 0,
        'Typography Energy': analyses.typographyAnalysis?.score || 0,
        Storytelling: analyses.storytellingFlow?.score || 0
      }).sort((a, b) => b[1] - a[1])[0]?.[0] || 'unknown',
      improvementDimension: Object.entries({
        Pacing: analyses.pacingAnalysis?.score || 10,
        'Cinematic Timing': analyses.timingAnalysis?.score || 10,
        'Visual Rhythm': analyses.rhythmAnalysis?.score || 10,
        'Motion Psychology': analyses.motionPsychology?.score || 10,
        Continuity: analyses.transitionAnalysis?.score || 10,
        'Typography Energy': analyses.typographyAnalysis?.score || 10,
        Storytelling: analyses.storytellingFlow?.score || 10
      }).sort((a, b) => a[1] - b[1])[0]?.[0] || 'unknown'
    }
  }

  _generateRecommendations(analyses) {
    const recs = []
    const { pacingAnalysis, timingAnalysis, rhythmAnalysis, motionPsychology, storytellingFlow } = analyses

    if (pacingAnalysis && pacingAnalysis.rhythmType === 'uniform-consistent') {
      recs.push('Introduce pacing variety — use longer durations for emotional scenes and shorter cuts for energy. Contrast creates engagement.')
    }
    if (pacingAnalysis && pacingAnalysis.rhythmType === 'dynamic-contrast' && pacingAnalysis.score < 7) {
      recs.push('Refine pacing contrast — ensure duration changes serve narrative purpose rather than feeling arbitrary.')
    }

    if (timingAnalysis && !timingAnalysis.cameraVariety) {
      recs.push('Add camera movement variety — mix push-ins, pull-outs, pans, and static shots for richer visual language.')
    }
    if (timingAnalysis && !timingAnalysis.transitionVariety) {
      recs.push('Vary transition types — different transitions (fades, wipes, morphs) signal different narrative purposes.')
    }
    if (timingAnalysis && !timingAnalysis.emotionalArcPresent) {
      recs.push('Build an emotional arc — scenes should progress through different emotional states (curiosity → engagement → excitement → satisfaction).')
    }

    if (rhythmAnalysis && rhythmAnalysis.patternVariety < 2) {
      recs.push('Diversify motion patterns — combine reveals, floats, scales, and depth movements for richer kinetic texture.')
    }

    if (motionPsychology && motionPsychology.psychologicalDepth === 'minimal') {
      recs.push('Deepen motion psychology — each camera movement should have a psychological purpose (push for focus, pull for context, orbit for examination).')
    }

    if (storytellingFlow && storytellingFlow.narrativeCompleteness < 0.75) {
      recs.push('Strengthen narrative structure — a complete story arc needs hook → build → climax → resolution.')
    }

    return recs.slice(0, 5)
  }

  getUnderstanding(analysisId) {
    return this.understandingCache.get(analysisId) || null
  }

  destroy() {
    this.understandingCache.clear()
  }
}

module.exports = { CinematicUnderstandingEngine }
