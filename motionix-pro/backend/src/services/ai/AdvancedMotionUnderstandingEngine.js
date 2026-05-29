class AdvancedMotionUnderstandingEngine {
  constructor() {
    this.analysisCache = new Map()
  }

  async analyzeMotion(scenes, motionPlan, context = {}) {
    const analysisId = 'amu_' + Date.now()

    const anticipation = this._analyzeAnticipation(scenes, motionPlan)
    const impactTiming = this._analyzeImpactTiming(scenes, motionPlan)
    const visualMomentum = this._analyzeVisualMomentum(scenes, motionPlan)
    const tensionRelease = this._analyzeTensionRelease(scenes, context)
    const cinematicRhythm = this._analyzeCinematicRhythm(scenes, motionPlan)
    const emotionalPacing = this._analyzeEmotionalPacing(scenes, context)
    const cameraPsychology = this._analyzeCameraPsychology(scenes)
    const transitionEnergy = this._analyzeTransitionEnergy(scenes)
    const visualBreathing = this._analyzeVisualBreathing(scenes, motionPlan)
    const motionLayering = this._analyzeMotionLayering(scenes, motionPlan)
    const attentionFlow = this._analyzeAttentionFlow(scenes, motionPlan)

    const understanding = {
      analysisId,
      anticipation,
      impactTiming,
      visualMomentum,
      tensionRelease,
      cinematicRhythm,
      emotionalPacing,
      cameraPsychology,
      transitionEnergy,
      visualBreathing,
      motionLayering,
      attentionFlow,
      higherOrderIntelligence: this._synthesizeHigherOrder({
        anticipation, impactTiming, visualMomentum, tensionRelease,
        cinematicRhythm, emotionalPacing, cameraPsychology,
        transitionEnergy, visualBreathing, motionLayering, attentionFlow
      }),
      recommendations: this._generateAdvancedRecommendations({
        anticipation, impactTiming, visualMomentum, tensionRelease,
        cinematicRhythm, emotionalPacing, cameraPsychology,
        transitionEnergy, visualBreathing, motionLayering, attentionFlow
      }),
      _analyzedAt: Date.now()
    }

    this.analysisCache.set(analysisId, understanding)
    return understanding
  }

  _analyzeAnticipation(scenes, motionPlan) {
    if (!scenes || scenes.length === 0) return { score: 5, quality: 'unknown', reasoning: 'No scenes to analyze' }

    let anticipationScore = 0
    let anticipationMoments = []

    for (const scene of scenes) {
      const motion = (scene.motion || '').toLowerCase()
      const camera = (scene.camera || '').toLowerCase()
      const emotion = (scene.emotion || '').toLowerCase()

      if (/slow.*in|anticipat|build.*up|suspend|pause|hold/i.test(motion + ' ' + camera + ' ' + emotion)) {
        anticipationScore += 2
        anticipationMoments.push({ scene: scene.title, type: 'sustained-anticipation' })
      }
      if (/pull.*back|reveal|unveil|expos/i.test(motion + ' ' + camera)) {
        anticipationScore += 1.5
        anticipationMoments.push({ scene: scene.title, type: 'reveal-anticipation' })
      }
      if (/push.*in|zoom/i.test(camera) && !/fast|quick|rapid/i.test(motion)) {
        anticipationScore += 1
        anticipationMoments.push({ scene: scene.title, type: 'push-anticipation' })
      }
      if (/rhythm.*change|pacing.*shift|tempo.*change/i.test(scene.description || '')) {
        anticipationScore += 1.5
        anticipationMoments.push({ scene: scene.title, type: 'rhythm-shift-anticipation' })
      }
    }

    const hasBuildUp = scenes.length >= 2
    const hasSlowOpening = scenes[0] && ((scenes[0].duration || 2) > 2.5)
    if (hasBuildUp) anticipationScore += 1
    if (hasSlowOpening) anticipationScore += 0.5

    const score = Math.min(anticipationScore * 1.2, 10)

    return {
      score: Math.round(score * 10) / 10,
      quality: score >= 7 ? 'strong-anticipation' : score >= 4 ? 'moderate-anticipation' : 'weak-anticipation',
      anticipationMoments: anticipationMoments.slice(0, 5),
      hasBuildUp,
      hasSlowOpening,
      totalAnticipationMoments: anticipationMoments.length,
      reasoning: score >= 7 ? 'Strong anticipation structure — scenes intentionally build tension before release, creating satisfying dramatic arcs.' :
        score >= 4 ? 'Moderate anticipation present — some moments build tension but could benefit from more deliberate preparation before key reveals.' :
        'Weak anticipation detected — scenes transition without sufficient tension building. Consider adding pause or slow-build moments before impactful sequences.'
    }
  }

  _analyzeImpactTiming(scenes, motionPlan) {
    if (!scenes || scenes.length === 0) return { score: 5, quality: 'unknown', reasoning: 'No scenes to analyze' }

    const durations = scenes.map(s => s.duration || 2)
    let impactScore = 0
    let impactMoments = []

    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i]
      const motion = (scene.motion || '').toLowerCase()
      const emotion = (scene.emotion || '').toLowerCase()
      const isClimax = i === Math.floor(scenes.length / 2) || /peak|climax|crescendo|explosion|burst|impact/i.test(emotion)

      if (isClimax) {
        const surroundingDuration = i > 0 ? durations[i - 1] : 2
        const climaxDuration = scene.duration || 2
        const durationContrast = surroundingDuration / Math.max(climaxDuration, 0.5)
        if (durationContrast > 1.5) {
          impactScore += 2.5
          impactMoments.push({ scene: scene.title, type: 'duration-contrast-impact', contrastRatio: durationContrast })
        }
        if (/fast|quick|rapid|burst|explosive|staccato/i.test(motion)) {
          impactScore += 2
          impactMoments.push({ scene: scene.title, type: 'speed-impact' })
        }
        if (/cut|hard|sharp|abrupt/i.test(scene.transition || '')) {
          impactScore += 1.5
          impactMoments.push({ scene: scene.title, type: 'hard-cut-impact' })
        }
      }
    }

    const hasClimaxScene = impactMoments.length > 0
    const avgDuration = durations.length > 0 ? durations.reduce((a, b) => a + b, 0) / durations.length : 2
    const hasContrast = durations.some(d => Math.abs(d - avgDuration) > avgDuration * 0.5)

    if (hasClimaxScene) impactScore += 1
    if (hasContrast) impactScore += 0.5

    const score = Math.min(impactScore * 1.1, 10)

    return {
      score: Math.round(score * 10) / 10,
      quality: score >= 7 ? 'strong-timing' : score >= 4 ? 'moderate-timing' : 'weak-timing',
      impactMoments: impactMoments.slice(0, 5),
      hasClimaxScene,
      hasDurationContrast: hasContrast,
      totalImpactMoments: impactMoments.length,
      reasoning: score >= 7 ? 'Impact timing is well-calibrated — climax moments land with appropriate force through duration contrast and speed variation.' :
        score >= 4 ? 'Some impact moments exist but timing could be sharper — consider using duration contrast to make climax scenes hit harder.' :
        'Impact timing is flat — scenes lack dramatic punctuation. Add duration contrast and speed variation to create emphasis at key narrative moments.'
    }
  }

  _analyzeVisualMomentum(scenes, motionPlan) {
    if (!scenes || scenes.length < 2) return { score: 5, quality: 'unknown', reasoning: 'Need at least 2 scenes for momentum analysis' }

    let momentumScore = 0
    let momentumProfile = []
    let momentumDirection = 'neutral'

    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i]
      const motion = (scene.motion || '').toLowerCase()
      const camera = (scene.camera || '').toLowerCase()

      let momentumAtPoint = 0.5
      let direction = 'neutral'

      if (/push|dolly.*in|zoom.*in|accelerate|speed.*up|fast|rapid|kinetic/i.test(motion + ' ' + camera)) {
        momentumAtPoint = 0.8
        direction = 'accelerating'
      } else if (/pull.*out|slow|decelerate|float|drift|glide|gentle/i.test(motion + ' ' + camera)) {
        momentumAtPoint = 0.3
        direction = 'decelerating'
      } else if (/pan|tilt|track|follow|orbit/i.test(motion + ' ' + camera)) {
        momentumAtPoint = 0.6
        direction = 'sustained'
      }

      momentumProfile.push({
        scene: scene.title,
        momentum: momentumAtPoint,
        direction,
        duration: scene.duration || 2
      })
    }

    const momentums = momentumProfile.map(m => m.momentum)
    const momentumChange = momentums.reduce((acc, m, i) => {
      if (i === 0) return acc
      return acc + Math.abs(m - momentums[i - 1])
    }, 0)

    const avgMomentum = momentums.reduce((a, b) => a + b, 0) / momentums.length
    momentumScore = avgMomentum * 6 + Math.min(momentumChange * 3, 4)

    const endMomentum = momentums[momentums.length - 1]
    const startMomentum = momentums[0]
    momentumDirection = endMomentum > startMomentum + 0.15 ? 'building' :
      endMomentum < startMomentum - 0.15 ? 'decaying' : 'stable'

    const score = Math.min(momentumScore, 10)

    return {
      score: Math.round(score * 10) / 10,
      quality: score >= 7 ? 'dynamic-momentum' : score >= 4 ? 'moderate-momentum' : 'static',
      momentumProfile,
      momentumDirection,
      avgMomentum: Math.round(avgMomentum * 100) / 100,
      momentumVariability: Math.round(momentumChange * 100) / 100,
      reasoning: score >= 7 ? `Visual momentum is strong — ${momentumDirection} momentum profile creates dynamic viewer energy throughout.` :
        score >= 4 ? 'Moderate visual momentum — consider adding more acceleration/deceleration contrast for dynamic energy.' :
        'Visual momentum is flat — scenes maintain uniform kinetic energy. Add accelerating sequences for build and decelerating moments for impact.'
    }
  }

  _analyzeTensionRelease(scenes, context) {
    if (!scenes || scenes.length < 2) return { score: 5, quality: 'unknown', reasoning: 'Need at least 2 scenes for tension analysis' }

    let tensionScore = 0
    let tensionArc = []
    let releaseMoments = []

    const tensionKeywords = {
      high: /tension|intense|dramatic|conflict|urgent|crisis|climax|peak|explosive|chaotic/i,
      medium: /build|rising|anticipat|curios|suspense|expectation|unfold|develop/i,
      low: /calm|peace|resolv|satisfy|settle|release|breathe|quiet|serene|soft/i
    }

    for (const scene of scenes) {
      const emotions = (scene.emotion || '') + ' ' + (scene.description || '')
      let tension = 0.5
      let label = 'neutral'

      if (tensionKeywords.high.test(emotions)) { tension = 0.85; label = 'high-tension' }
      else if (tensionKeywords.medium.test(emotions)) { tension = 0.65; label = 'building-tension' }
      else if (tensionKeywords.low.test(emotions)) { tension = 0.25; label = 'release' }

      tensionArc.push({ scene: scene.title, tension, label })
    }

    const tensions = tensionArc.map(t => t.tension)
    const hasHighTension = tensions.some(t => t > 0.7)
    const hasRelease = tensions.some(t => t < 0.35)
    const tensionRange = Math.max(...tensions) - Math.min(...tensions)
    const tensionVariety = new Set(tensionArc.map(t => t.label)).size

    if (hasHighTension && hasRelease && tensionRange > 0.4) {
      tensionScore = 8
      releaseMoments.push({ type: 'satisfying-release', reason: 'High tension followed by resolution creates cathartic release' })
    } else if (hasHighTension || tensionRange > 0.3) {
      tensionScore = 6
    } else {
      tensionScore = 4
    }

    tensionScore += Math.min(tensionVariety * 0.8, 2)

    const score = Math.min(tensionScore, 10)

    return {
      score: Math.round(score * 10) / 10,
      quality: score >= 7 ? 'effective-tension-arc' : score >= 5 ? 'moderate-tension' : 'flat-tension',
      tensionArc,
      releaseMoments,
      tensionRange: Math.round(tensionRange * 100) / 100,
      hasHighTension,
      hasRelease,
      tensionVariety,
      reasoning: score >= 7 ? 'Strong tension-release architecture — emotional tension builds and releases in satisfying cycles, creating cathartic viewer experience.' :
        score >= 5 ? 'Moderate tension structure — some tension variation exists but more deliberate build-release cycles would strengthen emotional engagement.' :
        'Tension is relatively flat — emotional intensity stays consistent. Introduce tension peaks and intentional release moments for dynamic engagement.'
    }
  }

  _analyzeCinematicRhythm(scenes, motionPlan) {
    if (!scenes || scenes.length < 3) return { score: 5, quality: 'unknown', reasoning: 'Need at least 3 scenes for rhythm analysis' }

    const durations = scenes.map(s => s.duration || 2)
    const motionEnergies = scenes.map(s => {
      const m = (s.motion || '').toLowerCase()
      if (/fast|rapid|kinetic|explosive|burst/i.test(m)) return 0.85
      if (/moderate|pan|track|orbit|dynamic/i.test(m)) return 0.6
      if (/slow|float|drift|glide|gentle|subtle/i.test(m)) return 0.3
      return 0.5
    })

    let rhythmPattern = []
    for (let i = 0; i < scenes.length; i++) {
      const dur = durations[i]
      const energy = motionEnergies[i]
      if (dur > 3 && energy < 0.4) rhythmPattern.push('long-slow')
      else if (dur > 3 && energy >= 0.6) rhythmPattern.push('long-energetic')
      else if (dur < 2 && energy > 0.6) rhythmPattern.push('short-dynamic')
      else if (dur < 2 && energy <= 0.4) rhythmPattern.push('short-quiet')
      else rhythmPattern.push('balanced')
    }

    const patternVariety = new Set(rhythmPattern).size
    const hasDynamicContrast = rhythmPattern.some(p => p === 'short-dynamic') && rhythmPattern.some(p => p === 'long-slow')
    const rhythmChanges = rhythmPattern.filter((p, i) => i > 0 && p !== rhythmPattern[i - 1]).length

    let score = 5 + patternVariety * 0.8
    if (hasDynamicContrast) score += 1.5
    score += Math.min(rhythmChanges * 0.3, 1.5)

    let rhythmType = 'varied-rhythm'
    if (patternVariety <= 2) rhythmType = 'consistent-pulse'
    if (hasDynamicContrast && rhythmChanges > 2) rhythmType = 'dramatic-contrast-rhythm'

    const finalScore = Math.min(score, 10)

    return {
      score: Math.round(finalScore * 10) / 10,
      quality: finalScore >= 7 ? 'sophisticated-rhythm' : finalScore >= 5 ? 'functional-rhythm' : 'monotonous-rhythm',
      rhythmType,
      rhythmPattern,
      patternVariety,
      rhythmChanges,
      hasDynamicContrast,
      avgTempo: durations.length > 0 ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length * 10) / 10 : 0,
      reasoning: finalScore >= 7 ? 'Cinematic rhythm is sophisticated — varied duration and energy patterns create engaging tempo with intentional dynamic contrast.' :
        finalScore >= 5 ? 'Rhythm is functional but could be more intentional — consider mixing long-slow and short-dynamic patterns for greater engagement.' :
        'Rhythm is monotonous — scenes follow similar duration-energy patterns. Introduce tempo variation for more engaging cinematic flow.'
    }
  }

  _analyzeEmotionalPacing(scenes, context) {
    if (!scenes || scenes.length === 0) return { score: 5, quality: 'unknown', reasoning: 'No scenes to analyze' }

    const emotions = scenes.map(s => ({
      emotion: s.emotion || 'neutral',
      intensity: s.emotionalIntensity || 0.5,
      duration: s.duration || 2
    }))

    const uniqueEmotions = new Set(emotions.map(e => e.emotion)).size
    let emotionalProgression = []
    for (let i = 0; i < emotions.length; i++) {
      const curr = emotions[i]
      const prev = i > 0 ? emotions[i - 1] : null
      let progression = 'consistent'

      if (prev) {
        if (curr.intensity > prev.intensity + 0.2) progression = 'intensifying'
        else if (curr.intensity < prev.intensity - 0.2) progression = 'subsiding'
        else if (curr.emotion !== prev.emotion) progression = 'shifting'
      }

      emotionalProgression.push({
        scene: scenes[i]?.title || `Scene ${i + 1}`,
        emotion: curr.emotion,
        intensity: curr.intensity,
        progression
      })
    }

    const intensifyingMoments = emotionalProgression.filter(e => e.progression === 'intensifying').length
    const subsidingMoments = emotionalProgression.filter(e => e.progression === 'subsiding').length
    const shifts = emotionalProgression.filter(e => e.progression === 'shifting').length

    let score = 5 + Math.min(uniqueEmotions * 1.5, 3) + Math.min(intensifyingMoments * 0.8, 2)
    if (subsidingMoments > 0) score += 1
    if (shifts > 0) score += 0.5

    const finalScore = Math.min(score, 10)

    return {
      score: Math.round(finalScore * 10) / 10,
      quality: finalScore >= 7 ? 'dynamic-emotional-pacing' : finalScore >= 5 ? 'moderate-emotional' : 'flat-emotional',
      emotionalProgression,
      uniqueEmotionCount: uniqueEmotions,
      intensifyingMoments,
      subsidingMoments,
      emotionalShifts: shifts,
      reasoning: finalScore >= 7 ? 'Emotional pacing is dynamic — emotions intensify, shift, and resolve across scenes, creating a compelling emotional journey.' :
        finalScore >= 5 ? 'Emotional pacing has some variation but could benefit from more intentional intensification and release cycles.' :
        'Emotional pacing stays consistent — introduce emotional contrast and intensity variation for deeper audience connection.'
    }
  }

  _analyzeCameraPsychology(scenes) {
    if (!scenes || scenes.length === 0) return { score: 5, quality: 'unknown', reasoning: 'No scenes to analyze' }

    let psychScore = 0
    let psychologicalMoves = []
    let viewerRelationships = []

    for (const scene of scenes) {
      const camera = (scene.camera || '').toLowerCase()

      if (/push.*in|dolly.*in|zoom.*in/i.test(camera)) {
        psychologicalMoves.push({ scene: scene.title, technique: 'push-in', effect: 'creates importance and focus, demands attention' })
        psychScore += 1.5
        viewerRelationships.push('drawn-in')
      }
      if (/pull.*out|pull.*back|zoom.*out/i.test(camera)) {
        psychologicalMoves.push({ scene: scene.title, technique: 'pull-out', effect: 'provides context and relief, allows breathing' })
        psychScore += 1.5
        viewerRelationships.push('distanced')
      }
      if (/orbit|around|circular/i.test(camera)) {
        psychologicalMoves.push({ scene: scene.title, technique: 'orbit', effect: 'creates examination and thoroughness, builds completeness' })
        psychScore += 1.5
        viewerRelationships.push('examining')
      }
      if (/dutch|canted|tilted/i.test(camera)) {
        psychologicalMoves.push({ scene: scene.title, technique: 'dutch-angle', effect: 'creates unease and disorientation, signals tension' })
        psychScore += 1.5
        viewerRelationships.push('unsettled')
      }
      if (/low.?angle|upward/i.test(camera)) {
        psychologicalMoves.push({ scene: scene.title, technique: 'low-angle', effect: 'empowers subject, creates dominance and authority' })
        psychScore += 1
        viewerRelationships.push('inferior')
      }
      if (/high.?angle|downward|overhead/i.test(camera)) {
        psychologicalMoves.push({ scene: scene.title, technique: 'high-angle', effect: 'diminishes subject, creates vulnerability' })
        psychScore += 1
        viewerRelationships.push('superior')
      }
      if (/track|follow|side|lateral/i.test(camera)) {
        psychologicalMoves.push({ scene: scene.title, technique: 'tracking', effect: 'creates journey and progression, viewer moves with subject' })
        psychScore += 1
        viewerRelationships.push('accompanying')
      }
      if (/handheld|shaky|whip/i.test(camera)) {
        psychologicalMoves.push({ scene: scene.title, technique: 'handheld', effect: 'creates immediacy and documentary realism, intimate urgency' })
        psychScore += 1
        viewerRelationships.push('immersed')
      }
      if (/aerial|crane|drone|birdseye/i.test(camera)) {
        psychologicalMoves.push({ scene: scene.title, technique: 'aerial', effect: 'creates omniscience and scale, grand perspective' })
        psychScore += 1
        viewerRelationships.push('god-like')
      }
    }

    const relationshipVariety = new Set(viewerRelationships).size
    psychScore += Math.min(relationshipVariety * 0.5, 2)

    const score = Math.min(psychScore * 1.1, 10)

    return {
      score: Math.round(score * 10) / 10,
      quality: score >= 7 ? 'sophisticated-camera-psychology' : score >= 4 ? 'developing-camera-psychology' : 'basic-camera-psychology',
      psychologicalMoves: psychologicalMoves.slice(0, 8),
      viewerRelationshipJourney: [...new Set(viewerRelationships)],
      relationshipVariety,
      psychologicalDepth: psychologicalMoves.length >= 4 ? 'deep' : psychologicalMoves.length >= 2 ? 'moderate' : 'minimal',
      reasoning: score >= 7 ? 'Camera psychology is sophisticated — each camera move serves a psychological purpose, creating intentional viewer relationship dynamics.' :
        score >= 4 ? 'Camera psychology is developing — some moves have psychological intent but variety and intentionality could be deeper.' :
        'Camera psychology is basic — consider what psychological effect each camera move creates on the viewer.'
    }
  }

  _analyzeTransitionEnergy(scenes) {
    if (!scenes || scenes.length <= 1) return { score: 7, quality: 'single-scene', reasoning: 'Single scene — no transition energy to analyze' }

    let energyScore = 0
    let transitionProfiles = []

    const transitionEnergyMap = {
      'cut': { base: 0.5, quality: 'abrupt-decisive' },
      'hard cut': { base: 0.5, quality: 'abrupt-decisive' },
      'fade': { base: 0.2, quality: 'soft-dissolve' },
      'crossfade': { base: 0.25, quality: 'soft-blend' },
      'dissolve': { base: 0.25, quality: 'soft-blend' },
      'wipe': { base: 0.7, quality: 'dynamic-sweep' },
      'slide': { base: 0.65, quality: 'dynamic-translate' },
      'push': { base: 0.7, quality: 'dynamic-push' },
      'morph': { base: 0.4, quality: 'fluid-transition' },
      'blur': { base: 0.3, quality: 'soft-focus' },
      'zoom': { base: 0.6, quality: 'dynamic-zoom' },
      'glitch': { base: 0.85, quality: 'disruptive-digital' },
      'light leak': { base: 0.35, quality: 'stylized-glare' },
      'lens flare': { base: 0.4, quality: 'stylized-flare' },
      'mask': { base: 0.45, quality: 'creative-reveal' }
    }

    for (let i = 0; i < scenes.length - 1; i++) {
      const current = scenes[i]
      const next = scenes[i + 1]
      const transType = (current.transition || 'cut').toLowerCase()

      let matchedTransition = Object.entries(transitionEnergyMap).find(([key]) => transType.includes(key))
      const transitionInfo = matchedTransition ? matchedTransition[1] : { base: 0.4, quality: 'standard' }

      const emotionShift = current.emotion !== next.emotion
      const energyModifier = emotionShift ? 0.15 : 0
      const energy = Math.min(transitionInfo.base + energyModifier, 1)

      transitionProfiles.push({
        from: current.title,
        to: next.title,
        type: current.transition || 'cut',
        energy: Math.round(energy * 100) / 100,
        quality: transitionInfo.quality,
        emotionShift
      })

      energyScore += energy
    }

    const avgEnergy = transitionProfiles.length > 0 ? energyScore / transitionProfiles.length : 0.5
    const energyVariety = new Set(transitionProfiles.map(t => t.quality)).size
    const score = Math.min(4 + avgEnergy * 4 + Math.min(energyVariety * 0.5, 2), 10)

    return {
      score: Math.round(score * 10) / 10,
      quality: score >= 7 ? 'dynamic-transition-energy' : score >= 5 ? 'balanced-transition-energy' : 'low-transition-energy',
      transitionProfiles,
      avgTransitionEnergy: Math.round(avgEnergy * 100) / 100,
      energyVariety,
      reasoning: score >= 7 ? 'Transition energy is well-calibrated — variety in transition styles creates appropriate energy flow between scenes.' :
        score >= 5 ? 'Transition energy is adequate — more variety in transition types would create better dynamic contrast.' :
        'Transition energy is low — consider mixing high-energy transitions for impact moments and soft transitions for emotional scenes.'
    }
  }

  _analyzeVisualBreathing(scenes, motionPlan) {
    if (!scenes || scenes.length < 2) return { score: 5, quality: 'unknown', reasoning: 'Need at least 2 scenes for breathing analysis' }

    let breathingScore = 0
    let restingMoments = []

    for (const scene of scenes) {
      const motion = (scene.motion || '').toLowerCase()
      const camera = (scene.camera || '').toLowerCase()
      const duration = scene.duration || 2
      const isRest = /static|still|pause|hold|slow.*drift|gentle|float|rest|breathe|settle/i.test(motion + ' ' + camera)

      if (isRest && duration > 1.5) {
        breathingScore += 2
        restingMoments.push({ scene: scene.title, duration, type: 'intentional-rest' })
      } else if (duration > 3) {
        breathingScore += 1.5
        restingMoments.push({ scene: scene.title, duration, type: 'duration-rest' })
      } else if (duration > 2 && !/fast|rapid|kinetic|dynamic|explosive/i.test(motion)) {
        breathingScore += 0.5
      }
    }

    const density = motionPlan?.complexity || 0.5
    const needsMoreBreathing = density > 0.7 && restingMoments.length < 2
    if (restingMoments.length > 0) breathingScore += Math.min(restingMoments.length * 0.5, 2)

    const score = Math.min(breathingScore + 3, 10)

    return {
      score: Math.round(score * 10) / 10,
      quality: score >= 7 ? 'generous-breathing' : score >= 4 ? 'adequate-breathing' : 'tight-no-breathing',
      restingMoments,
      restCount: restingMoments.length,
      needsMoreBreathing: needsMoreBreathing,
      reasoning: score >= 7 ? 'Visual breathing is well-managed — intentional rest moments allow the audience to process information between intense sequences.' :
        score >= 4 ? 'Some breathing room exists but more strategic pauses would improve information absorption and emotional landing.' :
        'Visual breathing is insufficient — scenes transition without pause. Add static or gentle drifting moments for viewer processing time.'
    }
  }

  _analyzeMotionLayering(scenes, motionPlan) {
    if (!scenes || scenes.length === 0) return { score: 5, quality: 'unknown', reasoning: 'No scenes to analyze' }

    let layeringScore = 0
    let layerProfiles = []

    for (const scene of scenes) {
      const motion = (scene.motion || '').toLowerCase()
      const camera = (scene.camera || '').toLowerCase()
      const hasParallax = /parallax|depth|layer|multi.?layer/i.test(motion + ' ' + camera)
      const hasMultipleMovements = (motion.match(/and|with|\+|\,/g) || []).length > 0
      const hasBackgroundMotion = /bg|background|backdrop|environment|ambient/i.test(motion) || /parallax|drift|float/i.test(motion)
      const hasForegroundAction = /push|pull|zoom|pan|track|orbit|reveal|burst|explode/i.test(motion)
      const hasSecondaryMotion = /ease|secondary|follow|overlap|offset|delay|stagger/i.test(motion)

      let layerDepth = 1
      if (hasParallax) layerDepth = 3
      else if (hasBackgroundMotion && hasForegroundAction) layerDepth = 2

      layeringScore += hasParallax ? 2.5 : 0
      layeringScore += hasMultipleMovements ? 1.5 : 0
      layeringScore += hasBackgroundMotion ? 1 : 0
      layeringScore += hasSecondaryMotion ? 1.5 : 0

      layerProfiles.push({
        scene: scene.title,
        depth: layerDepth,
        hasParallax,
        hasMultipleMovements,
        hasBackgroundMotion,
        hasSecondaryMotion
      })
    }

    const avgLayers = layerProfiles.reduce((s, l) => s + l.depth, 0) / layerProfiles.length
    const score = Math.min(layeringScore / scenes.length * 2 + 3, 10)

    return {
      score: Math.round(score * 10) / 10,
      quality: score >= 7 ? 'rich-layering' : score >= 4 ? 'moderate-layering' : 'flat-layering',
      layerProfiles,
      avgLayerDepth: Math.round(avgLayers * 10) / 10,
      totalLayeringScore: Math.round(layeringScore * 10) / 10,
      reasoning: score >= 7 ? 'Motion layering is sophisticated — parallax depth, background motion, and secondary movements create rich dimensional storytelling.' :
        score >= 4 ? 'Some motion layering exists but depth could be enhanced with parallax effects and coordinated background/foreground movement.' :
        'Motion layering is minimal — add depth through parallax, secondary motion, and layered background/foreground choreography.'
    }
  }

  _analyzeAttentionFlow(scenes, motionPlan) {
    if (!scenes || scenes.length === 0) return { score: 5, quality: 'unknown', reasoning: 'No scenes to analyze' }

    let attentionScore = 0
    let attentionGuide = []

    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i]
      const motion = (scene.motion || '').toLowerCase()
      const camera = (scene.camera || '').toLowerCase()
      const emotion = (scene.emotion || '').toLowerCase()

      if (/push.*in|zoom.*in|focus|highlight|isolate|center/i.test(motion + ' ' + camera)) {
        attentionScore += 1.5
        attentionGuide.push({ scene: scene.title, phase: 'focus', technique: 'push-in/zoom' })
      }
      if (/reveal|unveil|expos|appear|emerge|show/i.test(motion + ' ' + emotion)) {
        attentionScore += 1.5
        attentionGuide.push({ scene: scene.title, phase: 'reveal', technique: 'progressive-disclosure' })
      }
      if (/pan|tilt|track|follow|scan|traverse/i.test(motion + ' ' + camera)) {
        attentionScore += 1
        attentionGuide.push({ scene: scene.title, phase: 'guide', technique: 'directed-movement' })
      }
      if (/burst|explode|expand|spread|radiate|scatter/i.test(motion)) {
        attentionScore += 1.5
        attentionGuide.push({ scene: scene.title, phase: 'explosion', technique: 'radial-expansion' })
      }
      if (/static|still|pause|hold|center|fixed/i.test(motion)) {
        attentionScore += 0.5
        attentionGuide.push({ scene: scene.title, phase: 'stillness', technique: 'visual-rest' })
      }

      if (/anticipat|curios|wonder|mystery|suspense|build/i.test(emotion)) {
        attentionScore += 1
      }
    }

    const guidanceVariety = new Set(attentionGuide.map(g => g.phase)).size
    attentionScore += Math.min(guidanceVariety * 0.5, 2)

    const score = Math.min(attentionScore * 1.2, 10)

    return {
      score: Math.round(score * 10) / 10,
      quality: score >= 7 ? 'masterful-attention-guidance' : score >= 4 ? 'developing-attention' : 'undirected-attention',
      attentionGuide: attentionGuide.slice(0, 8),
      attentionTechniques: [...new Set(attentionGuide.map(a => a.phase))],
      guidanceVariety,
      reasoning: score >= 7 ? 'Attention flow is masterfully guided — push-ins create focus, reveals control discovery, and movement directs gaze across the composition.' :
        score >= 4 ? 'Attention guidance is developing — some techniques direct viewer focus but more intentional variety would improve flow.' :
        'Attention flow lacks direction — consider using push-ins for focus, reveals for discovery, and directed movement for gaze control.'
    }
  }

  _synthesizeHigherOrder(analyses) {
    const scores = Object.values(analyses).map(a => a.score || 5)
    const avgScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 5

    let level = 'beginning-cinematic-awareness'
    if (avgScore >= 8) level = 'cinematic-mastery'
    else if (avgScore >= 6.5) level = 'advanced-cinematic-understanding'
    else if (avgScore >= 4.5) level = 'developing-cinematic-sense'

    return {
      overallAdvancedScore: Math.round(avgScore * 10) / 10,
      level,
      dimensionScores: Object.fromEntries(
        Object.entries(analyses).map(([key, val]) => [key, val.score || 5])
      ),
      strongestDimension: Object.entries({
        Anticipation: analyses.anticipation?.score || 0,
        'Impact Timing': analyses.impactTiming?.score || 0,
        'Visual Momentum': analyses.visualMomentum?.score || 0,
        'Tension Release': analyses.tensionRelease?.score || 0,
        'Cinematic Rhythm': analyses.cinematicRhythm?.score || 0,
        'Emotional Pacing': analyses.emotionalPacing?.score || 0,
        'Camera Psychology': analyses.cameraPsychology?.score || 0,
        'Transition Energy': analyses.transitionEnergy?.score || 0,
        'Visual Breathing': analyses.visualBreathing?.score || 0,
        'Motion Layering': analyses.motionLayering?.score || 0,
        'Attention Flow': analyses.attentionFlow?.score || 0
      }).sort((a, b) => b[1] - a[1])[0]?.[0] || 'unknown',
      improvementDimension: Object.entries({
        Anticipation: analyses.anticipation?.score || 10,
        'Impact Timing': analyses.impactTiming?.score || 10,
        'Visual Momentum': analyses.visualMomentum?.score || 10,
        'Tension Release': analyses.tensionRelease?.score || 10,
        'Cinematic Rhythm': analyses.cinematicRhythm?.score || 10,
        'Emotional Pacing': analyses.emotionalPacing?.score || 10,
        'Camera Psychology': analyses.cameraPsychology?.score || 10,
        'Transition Energy': analyses.transitionEnergy?.score || 10,
        'Visual Breathing': analyses.visualBreathing?.score || 10,
        'Motion Layering': analyses.motionLayering?.score || 10,
        'Attention Flow': analyses.attentionFlow?.score || 10
      }).sort((a, b) => a[1] - b[1])[0]?.[0] || 'unknown'
    }
  }

  _generateAdvancedRecommendations(analyses) {
    const recs = []
    const { anticipation, impactTiming, visualMomentum, tensionRelease, cinematicRhythm, emotionalPacing, cameraPsychology, transitionEnergy, visualBreathing, motionLayering, attentionFlow } = analyses

    if (anticipation && anticipation.score < 6) {
      recs.push('Strengthen anticipation — add slow push-ins or pause moments before key reveals to build dramatic tension.')
    }
    if (impactTiming && impactTiming.score < 6) {
      recs.push('Sharpen impact timing — use duration contrast and speed variation to make climax scenes hit with more force.')
    }
    if (visualMomentum && visualMomentum.score < 6) {
      recs.push('Build visual momentum — create kinetic energy progression with accelerating movements followed by controlled deceleration.')
    }
    if (tensionRelease && tensionRelease.score < 6) {
      recs.push('Design tension-release cycles — alternate emotional intensity peaks with calm resolution moments for cathartic viewer experience.')
    }
    if (cinematicRhythm && cinematicRhythm.score < 6) {
      recs.push('Vary cinematic rhythm — mix long-slow sequences with short-dynamic bursts for engaging tempo contrast.')
    }
    if (emotionalPacing && emotionalPacing.score < 6) {
      recs.push('Deepen emotional pacing — create intentional emotional progression with intensification, contrast, and resolution arcs.')
    }
    if (cameraPsychology && cameraPsychology.score < 6) {
      recs.push('Apply camera psychology — each camera move should serve a psychological purpose: push for importance, orbit for examination, low-angle for power.')
    }
    if (transitionEnergy && transitionEnergy.score < 6) {
      recs.push('Calibrate transition energy — use high-energy transitions for impact moments and soft transitions for emotional continuity.')
    }
    if (visualBreathing && visualBreathing.score < 6) {
      recs.push('Create visual breathing room — insert intentional rest moments between intense sequences for viewer processing and emotional landing.')
    }
    if (motionLayering && motionLayering.score < 6) {
      recs.push('Enhance motion layering — combine parallax depth, background motion, and secondary movements for dimensional storytelling.')
    }
    if (attentionFlow && attentionFlow.score < 6) {
      recs.push('Guide attention flow — use push-ins for focus, reveals for discovery, and directed movement for gaze control across scenes.')
    }

    if (recs.length === 0) {
      recs.push('Advanced cinematic motion understanding is strong — all dimensions demonstrate sophisticated comprehension of motion psychology and timing.')
    }

    return recs.slice(0, 6)
  }

  getUnderstanding(analysisId) {
    return this.analysisCache.get(analysisId) || null
  }

  destroy() {
    this.analysisCache.clear()
  }
}

module.exports = { AdvancedMotionUnderstandingEngine }
