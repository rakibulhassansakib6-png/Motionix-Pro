class CreativeCollaboratorService {
  constructor(providerManager) {
    this.providerManager = providerManager
    this._providerManagerUnused = true
    this.collaborationHistory = []
    this.maxHistory = 100
    this.proactiveMode = true
  }

  async analyzeAndSuggest(creativeState, context = {}) {
    const { prompt, creativeDirection, scenes, motionPlan, previewAnalysis } = creativeState
    const sessionId = 'collab_' + Date.now()

    const suggestions = await this._generateProactiveSuggestions(creativeState, context)
    const cinematicWeaknesses = this._detectCinematicWeaknesses(creativeState)
    const stylisticUpgrades = this._recommendStylisticUpgrades(creativeState)
    const alternatePacing = this._proposeAlternatePacing(creativeState)
    const narrativeBalance = this._assessNarrativeBalance(creativeState)
    const creativeAssistance = this._offerCreativeAssistance(creativeState, context)

    const result = {
      sessionId,
      suggestions: this._prioritizeSuggestions(suggestions),
      detectedWeaknesses: cinematicWeaknesses,
      stylisticUpgrades,
      alternatePacing,
      narrativeImbalance: narrativeBalance,
      creativeAssistance,
      proactiveMode: this.proactiveMode,
      insightCount: suggestions.length + cinematicWeaknesses.length + stylisticUpgrades.length,
      generatedAt: Date.now()
    }

    this.collaborationHistory.push(result)
    if (this.collaborationHistory.length > this.maxHistory) this.collaborationHistory.shift()
    return result
  }

  async _generateProactiveSuggestions(creativeState, context) {
    const suggestions = []
    const { scenes, creativeDirection, motionPlan, previewAnalysis } = creativeState

    if (scenes && scenes.length > 0) {
      if (scenes.length < 3) {
        suggestions.push({ type: 'structure', priority: 'high', message: 'Consider adding more scenes to build a complete narrative arc (hook → development → climax → resolution)', action: 'add_scenes', impact: 'narrative_completeness' })
      }

      const durations = scenes.map(s => s.duration || 2)
      const allSimilar = durations.every((d, i, arr) => Math.abs(d - arr[0]) < 0.5)
      if (allSimilar && scenes.length > 2) {
        suggestions.push({ type: 'pacing', priority: 'medium', message: 'Scene durations are very similar — intentional variation would create more dynamic rhythm', action: 'vary_durations', impact: 'rhythmic_engagement' })
      }

      const hasOpeningHook = scenes[0] && /anticipat|curios|wonder|mystery|striking|dramatic|bold/i.test(scenes[0].emotion || '')
      if (!hasOpeningHook) {
        suggestions.push({ type: 'engagement', priority: 'medium', message: 'Opening scene lacks an emotional/visual hook to immediately engage viewers', action: 'strengthen_opening', impact: 'initial_engagement' })
      }

      const lastScene = scenes[scenes.length - 1]
      const hasResolution = lastScene && /resolv|satisf|calm|peace|complet|call|action/i.test(lastScene.emotion || '')
      if (!hasResolution && scenes.length >= 3) {
        suggestions.push({ type: 'structure', priority: 'medium', message: 'Sequence lacks a clear resolution or call-to-action in the final scene', action: 'add_resolution', impact: 'viewer_satisfaction' })
      }

      if (scenes.length >= 3) {
        const midpoint = Math.floor(scenes.length / 2)
        const hasEmotionShift = scenes[midpoint].emotion !== scenes[0].emotion
        if (!hasEmotionShift) {
          suggestions.push({ type: 'narrative', priority: 'medium', message: 'No emotional midpoint shift detected — narratives benefit from a turning point in the middle', action: 'add_midpoint_shift', impact: 'narrative_depth' })
        }
      }
    }

    if (creativeDirection && creativeDirection.style) {
      suggestions.push({ type: 'style', priority: 'low', message: `Style "${creativeDirection.style}" selected — consider testing audience response to alternative directions for comparison`, action: 'a/b_test', impact: 'direction_confidence' })
    }

    if (motionPlan && motionPlan.complexity > 0.7) {
      suggestions.push({ type: 'execution', priority: 'low', message: 'Motion complexity is high — ensure production timeline accounts for increased render and iteration time', action: 'plan_complexity', impact: 'production_feasibility' })
    }

    if (previewAnalysis && previewAnalysis.improvements && previewAnalysis.improvements.length > 0) {
      suggestions.push({ type: 'refinement', priority: 'high', message: `Preview analysis suggests ${previewAnalysis.improvements[0]}`, action: 'address_improvements', impact: 'quality' })
    }

    return suggestions
  }

  _detectCinematicWeaknesses(creativeState) {
    const weaknesses = []
    const { scenes, creativeDirection, motionPlan } = creativeState

    if (!scenes || scenes.length === 0) {
      weaknesses.push({ dimension: 'scene_structure', severity: 'critical', message: 'No scenes defined — cannot evaluate cinematic structure', suggestion: 'Define at least 3 scenes with clear narrative purpose' })
      return weaknesses
    }

    if (scenes.length < 3) {
      weaknesses.push({ dimension: 'narrative_depth', severity: 'major', message: 'Only 2 or fewer scenes — insufficient for meaningful narrative arc', suggestion: 'Expand to 4+ scenes covering introduction, development, climax, and resolution' })
    }

    const sceneDetailScore = scenes.filter(s => s.motion || s.camera || s.emotion).length / scenes.length
    if (sceneDetailScore < 0.7) {
      weaknesses.push({ dimension: 'scene_detail', severity: 'major', message: `${Math.round((1 - sceneDetailScore) * 100)}% of scenes lack motion, camera, or emotion details`, suggestion: 'Complete scene details: define motion language, camera movement, and emotional beat for each scene' })
    }

    const hasMotionVariety = new Set(scenes.map(s => s.motion)).size > 1
    if (!hasMotionVariety && scenes.length > 1) {
      weaknesses.push({ dimension: 'motion_variety', severity: 'major', message: 'All scenes share identical motion pattern', suggestion: 'Vary motion types: reveal for discovery, float for elegance, burst for energy, drift for transition' })
    }

    const hasCameraVariety = new Set(scenes.map(s => s.camera)).size > 1
    if (!hasCameraVariety && scenes.length > 1) {
      weaknesses.push({ dimension: 'camera_variety', severity: 'medium', message: 'Limited camera language across scenes', suggestion: 'Use different camera techniques: push-in for focus, pull-out for context, orbit for examination' })
    }

    const hasEmotionVariety = new Set(scenes.map(s => s.emotion)).size > 1
    if (!hasEmotionVariety && scenes.length > 2) {
      weaknesses.push({ dimension: 'emotional_range', severity: 'medium', message: 'Single emotional tone across all scenes', suggestion: 'Create emotional journey: curiosity → engagement → peak → satisfaction' })
    }

    const hasTransitions = scenes.some(s => s.transition)
    if (!hasTransitions && scenes.length > 1) {
      weaknesses.push({ dimension: 'transition_definition', severity: 'medium', message: 'No transition types specified between scenes', suggestion: 'Define transitions: fades for emotion, wipes for energy, morphs for fluid continuity' })
    }

    const hasEasing = scenes.some(s => s.easing) || (motionPlan && motionPlan.easing)
    if (!hasEasing) {
      weaknesses.push({ dimension: 'easing_curves', severity: 'low', message: 'Easing curves not specified for motion', suggestion: 'Define easing per scene: ease-out for smooth entrances, ease-in-out for natural motion' })
    }

    return weaknesses
  }

  _recommendStylisticUpgrades(creativeState) {
    const upgrades = []
    const { creativeDirection, scenes } = creativeState

    if (!creativeDirection) return upgrades

    const style = (creativeDirection.style || '').toLowerCase()
    const direction = (creativeDirection.direction || '').toLowerCase()

    if (/minimal|clean|simple|modern/i.test(style)) {
      upgrades.push({ from: 'Clean Minimal', to: 'Premium Minimal with Depth', upgrade: 'Add subtle parallax depth and refined micro-motion to elevate minimal aesthetic', complexity: 'low', impact: 'high' })
      upgrades.push({ from: 'Standard Sans Typography', to: 'Variable Font with Motion', upgrade: 'Use variable font axis animation for typographic sophistication without breaking minimal aesthetic', complexity: 'medium', impact: 'medium' })
    }

    if (/cinematic|epic|dramatic|storytelling/i.test(style)) {
      upgrades.push({ from: 'Basic Camera Movement', to: 'Psychological Camera Language', upgrade: 'Apply camera psychology — push-ins for importance, pull-outs for context, orbits for examination', complexity: 'medium', impact: 'high' })
      upgrades.push({ from: 'Standard Pacing', to: 'Tension-Release Architecture', upgrade: 'Design intentional tension peaks followed by release moments for emotional catharsis', complexity: 'medium', impact: 'high' })
    }

    if (/tech|futuristic|digital|innovative/i.test(style)) {
      upgrades.push({ from: 'Standard Glitch Effects', to: 'Refined Precision Glitch', upgrade: 'Use controlled glitch as intentional transition language rather than texture overlay', complexity: 'medium', impact: 'medium' })
      upgrades.push({ from: 'Flat Tech Aesthetic', to: 'Depth-Composited Tech', upgrade: 'Layer elements in z-space with parallax for dimensional tech environments', complexity: 'medium', impact: 'high' })
    }

    if (/bold|vibrant|energetic|playful/i.test(style)) {
      upgrades.push({ from: 'Color-Only Energy', to: 'Motion-Synced Energy', upgrade: 'Sync color transitions with motion beats for multi-sensory energy delivery', complexity: 'medium', impact: 'high' })
      upgrades.push({ from: 'Fast Cutting Only', to: 'Rhythmic Pacing Architecture', upgrade: 'Structure fast cuts around musical or narrative rhythm rather than uniform speed', complexity: 'medium', impact: 'high' })
    }

    if (/luxury|premium|elegant|sophisticated/i.test(style)) {
      upgrades.push({ from: 'Static Elegance', to: 'Living Elegance', upgrade: 'Add imperceptible micro-motion (0.5-1s gentle drifts) to create living premium feel while maintaining composure', complexity: 'low', impact: 'high' })
      upgrades.push({ from: 'Standard Transitions', to: 'Elegant Reveal Language', upgrade: 'Use masked reveals and light-leak transitions instead of cuts for premium flow', complexity: 'medium', impact: 'high' })
    }

    return upgrades.slice(0, 3)
  }

  _proposeAlternatePacing(creativeState) {
    const { scenes } = creativeState
    if (!scenes || scenes.length < 2) return null

    const currentDurations = scenes.map(s => s.duration || 2)
    const avgDuration = currentDurations.reduce((a, b) => a + b, 0) / currentDurations.length

    const alternatives = []

    if (avgDuration > 2.5) {
      alternatives.push({
        name: 'Tighter Pacing',
        description: 'Reduce scene durations by 30-40% for more dynamic energy',
        proposedDurations: currentDurations.map(d => Math.max(1, Math.round(d * 0.65 * 10) / 10)),
        impact: 'Higher energy, more dynamic, suited for short-form content',
        tradeoff: 'Reduced emotional breathing room, may feel rushed for complex narratives'
      })
    }

    if (avgDuration < 2.5) {
      alternatives.push({
        name: 'Expanded Pacing',
        description: 'Extend key emotional scenes by 40-60% for greater impact',
        proposedDurations: currentDurations.map((d, i) => {
          const isEmotional = /anticipat|wonder|tension|satisf|resolv|calm|dramatic/i.test(scenes[i].emotion || '')
          return isEmotional ? Math.round(d * 1.5 * 10) / 10 : d
        }),
        impact: 'More emotional resonance, premium feel, better narrative landing',
        tradeoff: 'Longer total duration, may lose attention in fast-paced contexts'
      })
    }

    alternatives.push({
      name: 'Contrast-Driven Pacing',
      description: 'Alternate short high-energy scenes with longer emotional moments',
      proposedDurations: scenes.map((s, i) => {
        const isEven = i % 2 === 0
        const isEmotional = /anticipat|wonder|tension|satisf|resolv|calm/i.test(s.emotion || '')
        const isEnergetic = /fast|rapid|kinetic|burst|explosive/i.test(s.motion || '')
        if (isEmotional) return Math.round(avgDuration * 1.5 * 10) / 10
        if (isEnergetic) return Math.round(avgDuration * 0.6 * 10) / 10
        return isEven ? Math.round(avgDuration * 1.3 * 10) / 10 : Math.round(avgDuration * 0.7 * 10) / 10
      }),
      impact: 'Dynamic rhythm with natural tension-release cycles',
      tradeoff: 'More complex to execute, requires careful scene ordering'
    })

    return {
      currentAvgDuration: Math.round(avgDuration * 10) / 10,
      alternatives
    }
  }

  _assessNarrativeBalance(creativeState) {
    const { scenes } = creativeState
    if (!scenes || scenes.length < 2) return null

    const issues = []

    const emotions = scenes.map(s => s.emotion || 'neutral')
    const uniqueEmotions = new Set(emotions)
    if (uniqueEmotions.size <= 1 && scenes.length > 2) {
      issues.push({ aspect: 'emotional_range', severity: 'imbalanced', message: 'Single emotion throughout — no emotional contrast or journey' })
    }

    const emotionalIntensities = scenes.map(s => s.emotionalIntensity || 0.5)
    const hasBuildUp = emotionalIntensities.some((e, i) => i > 0 && e > emotionalIntensities[i - 1])
    const hasRelease = emotionalIntensities.some((e, i) => i > 0 && e < emotionalIntensities[i - 1])

    if (!hasBuildUp) issues.push({ aspect: 'tension_curve', severity: 'imbalanced', message: 'No tension build detected — emotional intensity does not increase across scenes' })
    if (!hasRelease) issues.push({ aspect: 'tension_relief', severity: 'imbalanced', message: 'No tension release detected — emotional intensity does not decrease, may cause fatigue' })

    const motionEnergies = scenes.map(s => {
      const m = (s.motion || '').toLowerCase()
      if (/fast|rapid|kinetic|burst|explosive/i.test(m)) return 0.85
      if (/slow|gentle|float|drift|glide|subtle|static/i.test(m)) return 0.25
      return 0.5
    })

    const highEnergyCount = motionEnergies.filter(e => e > 0.6).length
    const lowEnergyCount = motionEnergies.filter(e => e < 0.35).length

    if (highEnergyCount > scenes.length * 0.7) {
      issues.push({ aspect: 'energy_balance', severity: 'imbalanced', message: `${highEnergyCount}/${scenes.length} scenes are high-energy — risk of viewer exhaustion` })
    }
    if (lowEnergyCount > scenes.length * 0.6) {
      issues.push({ aspect: 'energy_balance', severity: 'imbalanced', message: `${lowEnergyCount}/${scenes.length} scenes are low-energy — may feel monotonous` })
    }

    return {
      isBalanced: issues.length === 0,
      issues,
      balance: issues.length === 0 ? 'well-balanced' : issues.filter(i => i.severity === 'imbalanced').length > 2 ? 'significantly-imbalanced' : 'moderately-imbalanced'
    }
  }

  _offerCreativeAssistance(creativeState, context) {
    const assistance = []
    const { prompt, creativeDirection } = creativeState

    if (!creativeDirection || !creativeDirection.style) {
      assistance.push({
        area: 'direction_clarity',
        question: 'What primary emotional response should the audience feel?',
        options: ['awe and inspiration', 'excitement and energy', 'trust and sophistication', 'curiosity and wonder']
      })
      assistance.push({
        area: 'style_selection',
        question: 'Which best describes the desired visual language?',
        options: ['Premium minimal — clean, spacious, refined', 'Bold energetic — vibrant, dynamic, playful', 'Cinematic atmospheric — emotional, deep, narrative', 'Tech futuristic — precise, digital, innovative']
      })
    }

    if (creativeState.previewAnalysis && creativeState.previewAnalysis.overallScore < 6) {
      assistance.push({
        area: 'quality_improvement',
        question: 'Would you like me to automatically refine the direction based on the preview analysis?',
        options: ['Yes, auto-refine with suggestions applied', 'Show me the proposed changes first', 'No, I will adjust manually']
      })
    }

    return assistance
  }

  _prioritizeSuggestions(suggestions) {
    const priorityOrder = { 'high': 0, 'medium': 1, 'low': 2 }
    return suggestions.sort((a, b) => (priorityOrder[a.priority] || 99) - (priorityOrder[b.priority] || 99))
  }

  toggleProactiveMode(enabled) {
    this.proactiveMode = enabled
    return this.proactiveMode
  }

  getCollaborationHistory(count = 20) {
    return this.collaborationHistory.slice(-count).map(c => ({
      sessionId: c.sessionId,
      insightCount: c.insightCount,
      proactiveMode: c.proactiveMode,
      generatedAt: c.generatedAt
    }))
  }

  destroy() {
    this.collaborationHistory = []
  }
}

module.exports = { CreativeCollaboratorService }
