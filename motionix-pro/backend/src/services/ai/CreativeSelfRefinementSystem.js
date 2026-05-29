class CreativeSelfRefinementSystem {
  constructor(providerManager) {
    this.providerManager = providerManager
    this.refinementHistory = []
    this.maxHistory = 200
    this.autoRefineEnabled = false
  }

  async critique(refinementData, options = {}) {
    const { creativeDirection, scenes, motionPlan, previewAnalysis, cinematicUnderstanding, advancedUnderstanding, trendAlignment } = refinementData

    const critiqueId = 'critique_' + Date.now()

    const critique = {
      critiqueId,
      pacingCritique: this._analyzePacingCritique(scenes, creativeDirection),
      compositionCritique: this._analyzeCompositionCritique(creativeDirection),
      transitionCritique: this._analyzeTransitionCritique(scenes),
      timingCritique: this._analyzeTimingCritique(scenes, motionPlan),
      emotionCritique: this._analyzeEmotionCritique(scenes),
      typographyCritique: this._analyzeTypographyCritique(creativeDirection),
      motionQualityCritique: this._analyzeMotionQuality(scenes),
      narrativeCritique: this._analyzeNarrativeFlow(scenes),
      advancedMotionCritique: this._integrateAdvancedCritique(advancedUnderstanding),
      trendAlignmentCritique: this._analyzeTrendAlignment(trendAlignment),
      previewScoreCritique: this._analyzePreviewScores(previewAnalysis),
      overallAssessment: null,
      priorityImprovements: [],
      suggestedRefinements: [],
      canAutoRefine: false,
      refinementReadiness: null,
      _analyzedAt: Date.now()
    }

    critique.overallAssessment = this._generateOverallAssessment(critique)
    critique.priorityImprovements = this._prioritizeImprovements(critique)
    critique.suggestedRefinements = this._generateSuggestedRefinements(critique, creativeDirection)
    critique.canAutoRefine = this._evaluateAutoRefineReadiness(critique)
    critique.refinementReadiness = this._assessRefinementReadiness(critique)

    if (critique.canAutoRefine && this.autoRefineEnabled && options.autoRefine) {
      critique.autoRefinedDirection = await this._autoRefine(creativeDirection, critique)
    }

    this.refinementHistory.push(critique)
    if (this.refinementHistory.length > this.maxHistory) this.refinementHistory.shift()

    return critique
  }

  _analyzePacingCritique(scenes, creativeDirection) {
    if (!scenes || scenes.length === 0) return { score: 5, issues: [], assessment: 'No scenes to analyze' }

    const issues = []
    const durations = scenes.map(s => s.duration || 2)
    const avgDuration = durations.reduce((a, b) => a + b, 0) / durations.length
    const hasVariation = new Set(durations.map(d => Math.round(d))).size > 1

    if (!hasVariation) {
      issues.push({ severity: 'major', aspect: 'uniform-durations', message: 'All scenes have similar duration — creates monotonous rhythm', suggestion: 'Vary scene durations to create pacing contrast (short for energy, long for emphasis)' })
    }

    const sequentialIncrease = durations.every((d, i) => i === 0 || d >= durations[i - 1])
    if (sequentialIncrease && durations.length > 2) {
      issues.push({ severity: 'suggestion', aspect: 'predictable-lengthening', message: 'Scene durations consistently increase — predictable pattern', suggestion: 'Mix short and long scenes for dynamic pacing' })
    }

    const hasClimaxTiming = durations.some((d, i) => i > 0 && i < durations.length - 1 && d > avgDuration * 1.5)
    if (!hasClimaxTiming && durations.length >= 3) {
      issues.push({ severity: 'minor', aspect: 'missing-climax-pacing', message: 'No scene stands out durationally as a climax moment', suggestion: 'Extend duration of the emotional peak scene for greater impact' })
    }

    const score = Math.min(5 + (hasVariation ? 2 : 0) + (hasClimaxTiming ? 1.5 : 0) + (durations.length >= 3 ? 0.5 : 0), 10)

    return {
      score: Math.round(score * 10) / 10,
      issues,
      issueCount: issues.length,
      assessment: score >= 7 ? 'Pacing structure is well-designed with intentional variation' :
        score >= 4 ? 'Pacing has room for improvement in variation and climax emphasis' :
        'Pacing needs significant restructuring for dynamic engagement'
    }
  }

  _analyzeCompositionCritique(creativeDirection) {
    if (!creativeDirection) return { score: 5, issues: [], assessment: 'No creative direction to analyze' }

    const issues = []
    const direction = JSON.stringify(creativeDirection).toLowerCase()

    if (!direction.includes('depth') && !direction.includes('layer') && !direction.includes('parallax')) {
      issues.push({ severity: 'major', aspect: 'missing-depth', message: 'No depth or layering mentioned in composition', suggestion: 'Add parallax depth or multi-layer composition for dimensional interest' })
    }
    if (!direction.includes('focal') && !direction.includes('center') && !direction.includes('anchor')) {
      issues.push({ severity: 'minor', aspect: 'unclear-focal-point', message: 'Unclear visual focal point or hierarchy', suggestion: 'Define a clear focal anchor to guide viewer attention' })
    }
    if (!direction.includes('balance') && !direction.includes('symmetry') && !direction.includes('asymmetry')) {
      issues.push({ severity: 'minor', aspect: 'unstated-composition-balance', message: 'Composition balance strategy not articulated', suggestion: 'Specify symmetrical or asymmetrical balance approach' })
    }

    const score = Math.min(5 + (issues.length === 0 ? 4 : (3 - issues.length) * 1.5), 10)

    return {
      score: Math.round(score * 10) / 10,
      issues,
      issueCount: issues.length,
      assessment: score >= 7 ? 'Compositional thinking is well-developed with clear spatial strategy' :
        score >= 4 ? 'Composition could benefit from more deliberate spatial planning' :
        'Composition needs fundamental depth and focal point consideration'
    }
  }

  _analyzeTransitionCritique(scenes) {
    if (!scenes || scenes.length <= 1) return { score: 7, issues: [], assessment: 'Single scene — no transitions to critique' }

    const issues = []
    const transitions = scenes.map(s => (s.transition || 'cut').toLowerCase())
    const uniqueTransitions = new Set(transitions)
    const hasVariety = uniqueTransitions.size > 1

    if (!hasVariety) {
      issues.push({ severity: 'major', aspect: 'uniform-transitions', message: `All scenes use "${transitions[0]}" transition exclusively`, suggestion: 'Vary transition types — fades for emotion, wipes for energy, morphs for fluidity' })
    }

    const emotionalScenes = scenes.filter(s => s.emotion)
    for (let i = 0; i < emotionalScenes.length - 1; i++) {
      const current = emotionalScenes[i]
      const next = emotionalScenes[i + 1]
      if (current.emotion !== next.emotion) {
        const transType = (current.transition || 'cut').toLowerCase()
        if (transType === 'cut' && /sad|tender|intimate|peaceful|calm/i.test(current.emotion + ' ' + next.emotion)) {
          issues.push({ severity: 'minor', aspect: 'hard-cut-on-emotion', message: `Hard cut between "${current.emotion}" and "${next.emotion}" — may feel abrupt`, suggestion: 'Use fade or dissolve for emotional scene transitions' })
        }
      }
    }

    const score = Math.min(5 + (hasVariety ? 2.5 : 0) + (issues.filter(i => i.severity === 'major').length === 0 ? 1.5 : 0) + (scenes.length >= 3 ? 0.5 : 0), 10)

    return {
      score: Math.round(score * 10) / 10,
      issues,
      issueCount: issues.length,
      transitionDensity: scenes.length > 1 ? (scenes.length - 1) / scenes.length : 0,
      uniqueTransitionCount: uniqueTransitions.size,
      assessment: score >= 7 ? 'Transition strategy is varied and contextually appropriate' :
        score >= 4 ? 'Transitions need more variety and emotional alignment' :
        'Transitions are monotonous and miss opportunities for narrative enhancement'
    }
  }

  _analyzeTimingCritique(scenes, motionPlan) {
    if (!scenes || scenes.length === 0) return { score: 5, issues: [], assessment: 'No scenes to analyze' }

    const issues = []
    const timings = scenes.map(s => ({
      duration: s.duration || 2,
      hasMovement: !!(s.camera || s.motion),
      emotion: s.emotion || 'neutral'
    }))

    for (let i = 0; i < timings.length; i++) {
      const t = timings[i]
      if (t.duration < 1 && t.hasMovement) {
        issues.push({ severity: 'minor', aspect: 'too-fast-with-motion', message: `Scene ${i + 1}: ${t.duration}s is very short for a scene with camera/motion movement`, suggestion: 'Extend to at least 1.5s for movement to register visually' })
      }
      if (t.duration > 5 && !t.hasMovement) {
        issues.push({ severity: 'minor', aspect: 'too-long-static', message: `Scene ${i + 1}: ${t.duration}s static scene may lose viewer attention`, suggestion: 'Add subtle motion or reduce duration to maintain engagement' })
      }
    }

    const allSameDuration = timings.every(t => Math.abs(t.duration - timings[0].duration) < 0.3)
    if (allSameDuration && timings.length > 2) {
      issues.push({ severity: 'major', aspect: 'robotic-timing', message: 'All scenes have nearly identical duration — feels mechanical', suggestion: 'Create timing hierarchy: longer for emotional beats, shorter for transitions' })
    }

    const score = Math.min(5 + (issues.length === 0 ? 3 : Math.max(3 - issues.length, 0) * 1.5) + (timings.length >= 3 ? 1 : 0), 10)

    return {
      score: Math.round(score * 10) / 10,
      issues,
      issueCount: issues.length,
      assessment: score >= 7 ? 'Scene timing is well-calibrated for visual comprehension and emotional impact' :
        score >= 4 ? 'Scene timing needs adjustment — some durations don\'t match content requirements' :
        'Scene timing has fundamental issues with duration appropriateness'
    }
  }

  _analyzeEmotionCritique(scenes) {
    if (!scenes || scenes.length < 2) return { score: 6, issues: [], assessment: 'Need multiple scenes for emotion critique' }

    const issues = []
    const emotions = scenes.map(s => s.emotion || 'neutral')
    const uniqueEmotions = new Set(emotions)

    if (uniqueEmotions.size <= 1) {
      issues.push({ severity: 'major', aspect: 'flat-emotional-arc', message: 'All scenes share the same emotional tone', suggestion: 'Create emotional journey: curiosity -> engagement -> peak -> resolution' })
    }

    if (uniqueEmotions.size === 2 && emotions.length > 3) {
      issues.push({ severity: 'minor', aspect: 'limited-emotional-range', message: 'Only 2 emotional states across multiple scenes — limited emotional depth', suggestion: 'Introduce more emotional colors (anticipation, tension, wonder, satisfaction)' })
    }

    const lastEmotion = emotions[emotions.length - 1]
    if (/tension|conflict|intense|crisis|dark/i.test(lastEmotion)) {
      issues.push({ severity: 'minor', aspect: 'ends-on-negative', message: 'Sequence ends on a negative/dark emotional note without resolution', suggestion: 'Add a resolution scene for emotional closure, unless intentional cliffhanger' })
    }

    const hasPacingMatch = scenes.some((s, i) => {
      const prev = scenes[i - 1]
      return prev && s.emotion !== prev.emotion && Math.abs((s.duration || 2) - (prev.duration || 2)) > 1
    })

    if (!hasPacingMatch) {
      issues.push({ severity: 'suggestion', aspect: 'emotion-pacing-mismatch', message: 'Emotion changes not reinforced by pacing changes', suggestion: 'When emotion shifts, adjust duration or motion energy to reinforce the change' })
    }

    const score = Math.min(5 + Math.min(uniqueEmotions.size * 1.2, 3) + (issues.filter(i => i.severity === 'major').length === 0 ? 2 : 0) - issues.length * 0.3, 10)

    return {
      score: Math.round(Math.max(score, 0) * 10) / 10,
      issues,
      issueCount: issues.length,
      uniqueEmotions: [...uniqueEmotions],
      assessment: score >= 7 ? 'Emotional journey is thoughtfully constructed with meaningful contrast and resolution' :
        score >= 4 ? 'Emotional range could be wider and more intentionally paced' :
        'Emotional arc is flat — scenes lack emotional differentiation and progression'
    }
  }

  _analyzeTypographyCritique(creativeDirection) {
    if (!creativeDirection || !creativeDirection.typography) return { score: 5, issues: [], assessment: 'No typography direction specified' }

    const issues = []
    const type = creativeDirection.typography.toLowerCase()
    const concept = (creativeDirection.concept || '').toLowerCase()

    if (/serif|elegant|classic|editorial/i.test(type) && /excit|energ|burst|dynamic|high.?energy/i.test(concept)) {
      issues.push({ severity: 'minor', aspect: 'type-concept-mismatch', message: 'Elegant serif typography may conflict with high-energy concept', suggestion: 'Consider a more dynamic typeface that matches the energetic concept' })
    }

    if (/display|heavy|bold|kinetic/i.test(type) && /premium|luxury|minimal|sophisticated/i.test(concept)) {
      issues.push({ severity: 'minor', aspect: 'type-premium-mismatch', message: 'Bold display typography may undermine premium/elegant brand feel', suggestion: 'Consider refined sans-serif or editorial serif for premium aesthetic' })
    }

    if (!creativeDirection.typographyHierarchy) {
      if (!/single|one|mono|uniform/i.test(type)) {
        issues.push({ severity: 'minor', aspect: 'missing-hierarchy', message: 'Typography hierarchy not defined', suggestion: 'Establish clear type hierarchy: headline > subhead > body > accent' })
      }
    }

    const score = Math.min(5 + (issues.length === 0 ? 4 : Math.max(3 - issues.length, 0) * 1.5), 10)

    return {
      score: Math.round(score * 10) / 10,
      issues,
      issueCount: issues.length,
      assessment: score >= 7 ? 'Typography choice aligns well with concept and brand identity' :
        score >= 4 ? 'Typography could be better aligned with creative concept' :
        'Typography needs reconsideration — current choice may conflict with intended tone'
    }
  }

  _analyzeMotionQuality(scenes) {
    if (!scenes || scenes.length === 0) return { score: 5, issues: [], assessment: 'No scenes to analyze' }

    const issues = []
    const motionDetails = scenes.filter(s => s.motion && s.motion.length > 3)
    const cameraDetails = scenes.filter(s => s.camera && s.camera.length > 3)
    const easingDetails = scenes.filter(s => s.easing && s.easing.length > 2)

    if (motionDetails.length < scenes.length * 0.5) {
      issues.push({ severity: 'major', aspect: 'minimal-motion-definition', message: 'Less than half of scenes have detailed motion descriptions', suggestion: 'Define specific motion for each scene: float, push, reveal, burst, pan, etc.' })
    }
    if (cameraDetails.length < scenes.length * 0.3) {
      issues.push({ severity: 'minor', aspect: 'minimal-camera-definition', message: 'Few scenes have camera movement specified', suggestion: 'Add camera language to scenes: push-in for focus, pull-out for context, orbit for examination' })
    }
    if (easingDetails.length < 2 && scenes.length > 2) {
      issues.push({ severity: 'suggestion', aspect: 'uniform-easing', message: 'Easing curves not specified for most scenes', suggestion: 'Define easing per scene: ease-out for entrances, ease-in-out for transitions, elastic for emphasis' })
    }

    const hasMotionVariety = new Set(scenes.map(s => s.motion)).size > 1
    if (!hasMotionVariety && scenes.length > 1) {
      issues.push({ severity: 'major', aspect: 'uniform-motion', message: 'All scenes use same motion pattern', suggestion: 'Mix motion types: reveals for discovery, floats for elegance, bursts for energy' })
    }

    const score = Math.min(5 + (motionDetails.length >= scenes.length * 0.5 ? 2 : 0) + (hasMotionVariety ? 1.5 : 0) + (cameraDetails.length >= 2 ? 1 : 0), 10)

    return {
      score: Math.round(score * 10) / 10,
      issues,
      issueCount: issues.length,
      motionDetailCoverage: Math.round(motionDetails.length / Math.max(scenes.length, 1) * 100) / 100,
      cameraDetailCoverage: Math.round(cameraDetails.length / Math.max(scenes.length, 1) * 100) / 100,
      assessment: score >= 7 ? 'Motion quality shows sophistication with variety and intentionality' :
        score >= 4 ? 'Motion quality needs more definition and variety across scenes' :
        'Motion quality lacks specificity and variety — define clear motion language for each scene'
    }
  }

  _analyzeNarrativeFlow(scenes) {
    if (!scenes || scenes.length < 2) return { score: 6, issues: [], assessment: 'Need multiple scenes for narrative analysis' }

    const issues = []
    const narrativeStructure = scenes.map((s, i) => {
      if (i === 0) return 'introduction'
      if (i === scenes.length - 1) return 'resolution'
      if (i < scenes.length / 2) return 'development'
      return 'climax-build'
    })

    const hasEmotionInIntro = scenes[0].emotion && scenes[0].emotion.length > 2
    const hasResolution = !/tension|conflict|crisis|intense|dark/i.test(scenes[scenes.length - 1]?.emotion || '') || scenes.length > 3
    const hasMidpointShift = scenes.some((s, i) => {
      if (i === 0 || i === scenes.length - 1) return false
      return s.emotion !== scenes[i - 1]?.emotion
    })

    if (!hasEmotionInIntro) {
      issues.push({ severity: 'minor', aspect: 'weak-intro-emotion', message: 'Opening scene lacks clear emotional hook', suggestion: 'Define emotional tone for the opening scene to establish audience connection' })
    }
    if (!hasResolution) {
      issues.push({ severity: 'minor', aspect: 'missing-resolution', message: 'Narrative ends without clear resolution or emotional landing', suggestion: 'Add a resolution scene that provides emotional closure or calls to action' })
    }
    if (!hasMidpointShift && scenes.length > 2) {
      issues.push({ severity: 'major', aspect: 'missing-narrative-shift', message: 'No emotional or narrative shift in middle scenes', suggestion: 'Introduce a turning point or emotional shift in the middle of the sequence' })
    }

    const score = Math.min(5 + (hasEmotionInIntro ? 1.5 : 0) + (hasResolution ? 1.5 : 0) + (hasMidpointShift ? 2 : 0) + (scenes.length >= 4 ? 0.5 : 0), 10)

    return {
      score: Math.round(score * 10) / 10,
      issues,
      issueCount: issues.length,
      narrativeStructure,
      narrativePhases: [...new Set(narrativeStructure)],
      assessment: score >= 7 ? 'Narrative flow is well-structured with clear emotional journey' :
        score >= 4 ? 'Narrative structure identifiable but could be strengthened' :
        'Narrative lacks clear structure — define introduction, development, climax, and resolution phases'
    }
  }

  _integrateAdvancedCritique(advancedUnderstanding) {
    if (!advancedUnderstanding) return null
    return {
      score: advancedUnderstanding.higherOrderIntelligence?.overallAdvancedScore || 5,
      level: advancedUnderstanding.higherOrderIntelligence?.level || 'unknown',
      weakestDimensions: advancedUnderstanding.higherOrderIntelligence?.improvementDimension ? [advancedUnderstanding.higherOrderIntelligence.improvementDimension] : [],
      recommendations: advancedUnderstanding.recommendations || []
    }
  }

  _analyzeTrendAlignment(trendAlignment) {
    if (!trendAlignment) return { score: 5, assessment: 'No trend alignment data available' }
    return {
      score: Math.round((trendAlignment.trendScore || 0.5) * 10),
      styleAffinities: trendAlignment.styleAffinities || [],
      emergingSignals: trendAlignment.emergingStyleSignals || [],
      assessment: (trendAlignment.trendScore || 0.5) > 0.7 ? 'Strong trend alignment — direction is current and relevant' :
        (trendAlignment.trendScore || 0.5) > 0.4 ? 'Moderate trend alignment — consider emerging style signals' :
        'Weak trend alignment — direction may feel dated or disconnected from current design language'
    }
  }

  _analyzePreviewScores(previewAnalysis) {
    if (!previewAnalysis) return { score: 5, assessment: 'No preview analysis data' }
    return {
      overallScore: previewAnalysis.overallScore || 5,
      weakestDimension: Object.entries(previewAnalysis).find(([k, v]) => typeof v === 'number' && v < 6)?.[0] || 'none',
      cinematicQuality: previewAnalysis.cinematicQuality || 'unknown',
      improvementsCount: previewAnalysis.improvements?.length || 0,
      assessment: (previewAnalysis.overallScore || 5) >= 7 ? 'Preview quality is strong with minor refinement opportunities' :
        (previewAnalysis.overallScore || 5) >= 4 ? 'Preview quality has notable improvement areas' :
        'Preview quality needs significant improvement'
    }
  }

  _generateOverallAssessment(critique) {
    const allScores = Object.values(critique).filter(v => typeof v === 'object' && v && v.score !== undefined).map(v => v.score)
    const avgScore = allScores.length > 0 ? allScores.reduce((a, b) => a + b, 0) / allScores.length : 5
    const allIssues = Object.values(critique).filter(v => typeof v === 'object' && v && v.issues).flatMap(v => v.issues)
    const majorIssues = allIssues.filter(i => i.severity === 'major').length
    const minorIssues = allIssues.filter(i => i.severity === 'minor').length

    const weakestDimension = Object.entries({
      'Pacing': critique.pacingCritique?.score || 10,
      'Composition': critique.compositionCritique?.score || 10,
      'Transitions': critique.transitionCritique?.score || 10,
      'Timing': critique.timingCritique?.score || 10,
      'Emotion': critique.emotionCritique?.score || 10,
      'Typography': critique.typographyCritique?.score || 10,
      'Motion Quality': critique.motionQualityCritique?.score || 10,
      'Narrative': critique.narrativeCritique?.score || 10
    }).sort((a, b) => a[1] - b[1])[0]

    const strongestDimension = Object.entries({
      'Pacing': critique.pacingCritique?.score || 0,
      'Composition': critique.compositionCritique?.score || 0,
      'Transitions': critique.transitionCritique?.score || 0,
      'Timing': critique.timingCritique?.score || 0,
      'Emotion': critique.emotionCritique?.score || 0,
      'Typography': critique.typographyCritique?.score || 0,
      'Motion Quality': critique.motionQualityCritique?.score || 0,
      'Narrative': critique.narrativeCritique?.score || 0
    }).sort((a, b) => b[1] - a[1])[0]

    let assessment = ''
    if (avgScore >= 8 && majorIssues === 0) {
      assessment = 'Excellent creative execution — minor refinements only. The direction demonstrates strong cinematic understanding with well-integrated motion design principles. As a creative director, I see this as production-ready with polish-level adjustments.'
    } else if (avgScore >= 6.5) {
      assessment = `Good creative foundation with ${majorIssues} major and ${minorIssues} minor improvement areas. The strongest dimension is ${strongestDimension?.[0] || 'overall composition'}, while ${weakestDimension?.[0] || 'some aspects'} need director-level attention. Focused refinements will elevate this from good to excellent.`
    } else if (avgScore >= 4.5) {
      assessment = `Adequate creative direction with ${majorIssues} major issues requiring attention. ${strongestDimension?.[0] || 'The core'} shows promise but ${weakestDimension?.[0] || 'multiple dimensions'} needs systematic refinement. My recommendation as creative director: prioritize addressing ${weakestDimension?.[0] || 'the weakest areas'} first, as these have the highest impact on overall quality.`
    } else {
      assessment = 'Creative direction needs fundamental re-evaluation. Multiple dimensions require significant improvement before proceeding to production. As a creative director, I recommend stepping back to establish a stronger creative foundation before investing further in execution.'
    }

    return {
      overallScore: Math.round(avgScore * 10) / 10,
      totalIssues: allIssues.length,
      majorIssues,
      minorIssues,
      suggestions: allIssues.filter(i => i.severity === 'suggestion').length,
      strongestDimension: strongestDimension?.[0] || 'unknown',
      weakestDimension: weakestDimension?.[0] || 'unknown',
      assessment,
      directorialNote: `As creative director, my assessment is based on ${allScores.length} quality dimensions. The ${strongestDimension?.[0] || 'overall approach'} is the strongest aspect; ${weakestDimension?.[0] || 'some elements'} offers the greatest opportunity for improvement.`,
      recommendation: avgScore >= 8 ? 'refine-minor' : avgScore >= 6.5 ? 'address-major-issues' : avgScore >= 4.5 ? 'systematic-improvement' : 'restructure'
    }
  }

  _prioritizeImprovements(critique) {
    const priorities = []

    for (const [key, value] of Object.entries(critique)) {
      if (typeof value === 'object' && value && value.issues) {
        for (const issue of value.issues) {
          priorities.push({
            dimension: key.replace('Critique', ''),
            severity: issue.severity,
            aspect: issue.aspect,
            message: issue.message,
            suggestion: issue.suggestion
          })
        }
      }
    }

    const severityOrder = { 'major': 0, 'minor': 1, 'suggestion': 2 }
    return priorities.sort((a, b) => (severityOrder[a.severity] || 99) - (severityOrder[b.severity] || 99)).slice(0, 8)
  }

  _generateSuggestedRefinements(critique, creativeDirection) {
    const refinements = []

    for (const improvement of critique.priorityImprovements) {
      if (improvement.severity === 'major' && improvement.suggestion) {
        refinements.push({
          target: improvement.dimension,
          action: improvement.suggestion,
          expectedImpact: 'high',
          appliesTo: improvement.aspect
        })
      }
    }

    for (const improvement of critique.priorityImprovements) {
      if (improvement.severity === 'minor' && improvement.suggestion && refinements.length < 5) {
        refinements.push({
          target: improvement.dimension,
          action: improvement.suggestion,
          expectedImpact: 'moderate',
          appliesTo: improvement.aspect
        })
      }
    }

    return refinements.slice(0, 5)
  }

  _evaluateAutoRefineReadiness(critique) {
    const overall = critique.overallAssessment
    if (!overall) return false
    return overall.overallScore >= 5 && overall.majorIssues <= 2 && this.autoRefineEnabled
  }

  _assessRefinementReadiness(critique) {
    const overall = critique.overallAssessment
    if (!overall) return { ready: false, stage: 'unknown' }

    if (overall.overallScore >= 8) return { ready: true, stage: 'polish', changes: 'minor-adjustments' }
    if (overall.overallScore >= 6.5) return { ready: true, stage: 'refinement', changes: 'targeted-improvements' }
    if (overall.overallScore >= 4.5) return { ready: false, stage: 'development', changes: 'systematic-changes' }
    return { ready: false, stage: 'restructure', changes: 'fundamental-revision' }
  }

  async _autoRefine(creativeDirection, critique) {
    if (!this.providerManager) return null
    if (!this.autoRefineEnabled) return null

    try {
      const systemPrompt = 'You are a cinematic creative refinement expert. Given a creative direction and its critique, produce a refined version that addresses the identified issues. Return ONLY valid JSON.'

      const userPrompt = `Refine this creative direction based on the critique:

Original Direction: ${JSON.stringify(creativeDirection)}

Key Issues to Address: ${critique.priorityImprovements.slice(0, 3).map(i => `- ${i.dimension}: ${i.message}`).join('\n')}

Produce a refined creative direction JSON that maintains the original intent while addressing these issues. Focus on pacing, composition, emotional arc, and motion quality.`

      const model = 'gpt-4o-mini'
      const result = await this.providerManager.generate('openai', model, [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ], { maxTokens: 2048, temperature: 0.3 })

      if (!result || !result.content) return null
      const cleaned = result.content.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim()
      return JSON.parse(cleaned)
    } catch {
      return null
    }
  }

  async cinematicCritique(scenes, creativeDirection) {
    const critiqueId = 'cinema_critique_' + Date.now()
    const issues = []
    const scores = []

    if (!scenes || scenes.length === 0) {
      return { critiqueId, score: 3, issues: [{ severity: 'major', message: 'No scenes provided for cinematic critique' }], assessment: 'Cannot evaluate cinematic quality without scenes' }
    }

    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i]
      if (!scene.camera && !scene.motion && !scene.movement) {
        issues.push({ severity: 'minor', scene: i, aspect: 'missing-camera-direction', message: `Scene ${i + 1} (${scene.title || 'untitled'}) lacks camera or motion direction` })
      }
      if (scene.duration && scene.duration < 0.5) {
        issues.push({ severity: 'suggestion', scene: i, aspect: 'too-short', message: `Scene ${i + 1} duration (${scene.duration}s) may be too short for visual comprehension` })
      }
      if (scene.camera && /push|zoom/i.test(scene.camera) && scene.duration && scene.duration < 1) {
        issues.push({ severity: 'suggestion', scene: i, aspect: 'camera-too-fast', message: `Scene ${i + 1}: push/zoom camera at ${scene.duration}s may feel rushed — consider extending to at least 1.5s` })
      }
      if (scene.emotion && scene.emotion.length > 0 && !scene.motion && !scene.movement && !scene.camera) {
        issues.push({ severity: 'suggestion', scene: i, aspect: 'emotion-without-motion', message: `Scene ${i + 1} has emotional intent (${scene.emotion}) but no motion direction to express it` })
      }
    }

    for (let i = 0; i < scenes.length - 1; i++) {
      const current = scenes[i]
      const next = scenes[i + 1]
      if (current.transition && next.transition && current.transition === next.transition) {
        if (i > 0 && scenes[i - 1].transition === current.transition) {
          issues.push({ severity: 'minor', aspect: 'repetitive-transitions', message: `Consecutive scenes (${i}, ${i + 1}, ${i + 2}) use the same transition type — consider varying for rhythmic interest` })
        }
      }
    }

    const scores_data = [
      { name: 'camera_language', score: scenes.filter(s => s.camera?.length > 3).length / Math.max(scenes.length, 1) * 10 },
      { name: 'emotional_clarity', score: scenes.filter(s => s.emotion?.length > 2).length / Math.max(scenes.length, 1) * 10 },
      { name: 'motion_diversity', score: Math.min(new Set(scenes.map(s => s.motion).filter(Boolean)).size * 2.5, 10) },
      { name: 'transition_intentionality', score: scenes.length > 1 ? Math.max(3, 10 - issues.filter(i => i.aspect === 'repetitive-transitions').length * 3) : 10 }
    ]
    for (const { name, score } of scores_data) {
      scores.push({ dimension: name, score: Math.round(score * 10) / 10 })
    }

    const avgScore = scores.reduce((s, d) => s + d.score, 0) / scores.length

    return {
      critiqueId,
      overallScore: Math.round(avgScore * 10) / 10,
      issues,
      issueCount: issues.length,
      dimensionalScores: scores,
      assessment: avgScore >= 7.5
        ? 'Cinematic quality is strong — scenes demonstrate intentional camera language and emotional clarity.'
        : avgScore >= 5
          ? 'Cinematic quality is developing — some scenes show directorial intent while others lack motion or emotional definition.'
          : 'Cinematic quality needs significant development — most scenes lack clear camera, motion, or emotional direction.',
      directorialNotes: issues.slice(0, 3).map(i => i.message),
      _analyzedAt: Date.now()
    }
  }

  toggleAutoRefine(enabled) {
    this.autoRefineEnabled = enabled
    return this.autoRefineEnabled
  }

  getRefinementHistory(count = 20) {
    return this.refinementHistory.slice(-count).map(c => ({
      critiqueId: c.critiqueId,
      overallScore: c.overallAssessment?.overallScore,
      totalIssues: c.overallAssessment?.totalIssues,
      majorIssues: c.overallAssessment?.majorIssues,
      canAutoRefine: c.canAutoRefine,
      _analyzedAt: c._analyzedAt
    }))
  }

  destroy() {
    this.refinementHistory = []
  }
}

module.exports = { CreativeSelfRefinementSystem }
