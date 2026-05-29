class ReferenceExplanationEngine {
  constructor() {
    this.explanations = new Map()
    this.cache = new Map()
    this.maxExplanations = 50
  }

  async explain(references, context = {}) {
    if (!references || references.length === 0) {
      return { explanations: [], summary: null, status: 'empty' }
    }
    const batch = Array.isArray(references) ? references : [references]
    const explanations = []
    for (const ref of batch) {
      const cached = this._checkCache(ref)
      if (cached) {
        explanations.push(cached)
        continue
      }
      const explanation = this._generateExplanation(ref, context)
      this._cacheResult(ref, explanation)
      explanations.push(explanation)
    }
    return {
      explanations,
      summary: this._generateSummary(explanations),
      count: explanations.length,
      status: 'completed'
    }
  }

  async explainComparison(references, context = {}) {
    const result = await this.explain(references, context)
    if (result.explanations.length < 2) return { ...result, comparison: null }
    return {
      ...result,
      comparison: this._generateComparison(result.explanations)
    }
  }

  _generateExplanation(ref, context) {
    const id = ref.id || ref.url || `ref_${Date.now()}`
    const title = ref.title || ref.caption || 'Reference'
    const source = ref.source || 'Unknown'
    const type = ref.type || ref.classification?.type || 'design'

    return {
      id,
      title,
      source,
      type,
      relevance: this._explainRelevance(ref, context),
      visualElements: this._explainVisualElements(ref, context),
      whySelected: this._explainWhySelected(ref, context),
      whatToLearn: this._explainWhatToLearn(ref, context),
      howToAdapt: this._explainHowToAdapt(ref, context),
      motionInsights: type === 'motion' ? this._explainMotionInsights(ref, context) : null,
      confidence: 0.7,
      explainedAt: Date.now()
    }
  }

  _explainRelevance(ref, context) {
    const prompt = (context.prompt || '').toLowerCase()
    const title = (ref.title || ref.caption || '').toLowerCase()
    const reasons = []
    if (prompt && title) {
      const promptWords = prompt.split(/\s+/).filter(w => w.length > 4)
      const matchedWords = promptWords.filter(w => title.includes(w))
      if (matchedWords.length > 0) {
        reasons.push(`Shares ${matchedWords.length} key terms with project context`)
      }
    }
    if (ref.source && context.preferredSources?.includes(ref.source)) {
      reasons.push(`From preferred source: ${ref.source}`)
    }
    const style = ref.style || ref.metadata?.style || ''
    if (style && context.preferredStyle && style === context.preferredStyle) {
      reasons.push(`Matches preferred style direction: ${style}`)
    }
    if (ref.type === 'motion' && context.focusMotion) {
      reasons.push('Motion reference aligned with project focus')
    }
    if (reasons.length === 0) reasons.push('Visual reference with relevant design elements')
    return { reasons, score: reasons.length > 1 ? 0.8 : 0.5 }
  }

  _explainVisualElements(ref, context) {
    const elements = []
    const style = ref.style || ref.metadata?.style || ''
    if (style) elements.push({ element: 'style', value: style, significance: 'Defines overall visual direction' })
    const colors = ref.colors || ref.metadata?.colorPalette || []
    if (colors.length > 0) elements.push({ element: 'color', value: colors.join(', '), significance: 'Informs color strategy' })
    const composition = ref.composition || ref.metadata?.composition || ''
    if (composition) elements.push({ element: 'composition', value: composition, significance: 'Guides layout approach' })
    const typography = ref.typography || ref.metadata?.typography || ''
    if (typography) elements.push({ element: 'typography', value: typography, significance: 'Typography direction' })
    if (elements.length === 0) elements.push({ element: 'aesthetic', value: 'Modern design', significance: 'Contemporary visual language' })
    return elements
  }

  _explainWhySelected(ref, context) {
    const title = (ref.title || ref.caption || '').toLowerCase()
    const reasons = []
    const uniquenessFactors = []
    if (ref.type === 'motion') {
      reasons.push('Demonstrates motion language relevant to project')
      uniquenessFactors.push('Motion quality and timing')
    }
    if (ref.source === 'Premium' || ref.source === 'Award') {
      reasons.push('High-quality reference from recognized source')
      uniquenessFactors.push('Production quality')
    }
    if (context.prompt) {
      const promptLower = context.prompt.toLowerCase()
      if (title && title.includes(promptLower.slice(0, 20))) {
        reasons.push('Direct thematic alignment with project brief')
      }
    }
    if (reasons.length === 0) reasons.push('Visual inspiration with relevant aesthetic qualities')
    if (uniquenessFactors.length === 0) uniquenessFactors.push('Visual composition and design quality')
    return { reasons, whatMakesItUnique: uniquenessFactors }
  }

  _explainWhatToLearn(ref, context) {
    const lessons = []
    const style = ref.style || ref.metadata?.style || ''
    if (style) lessons.push(`Study the ${style} aesthetic and its application`)
    if (ref.type === 'motion') {
      lessons.push('Analyze timing, easing, and transition patterns')
      lessons.push('Study the motion hierarchy and sequencing')
    } else {
      lessons.push('Examine composition, hierarchy, and visual balance')
      lessons.push('Note color relationships and contrast strategies')
    }
    if (ref.metadata?.motionType) lessons.push(`Motion type: ${ref.metadata.motionType} - study pacing and rhythm`)
    return { lessons, keyTakeaway: `Mastery of ${style || 'contemporary'} design language and its creative application` }
  }

  _explainHowToAdapt(ref, context) {
    const adaptations = []
    if (ref.type === 'motion') {
      adaptations.push('Adapt timing to match project pacing requirements')
      adaptations.push('Modify transition types to fit brand guidelines')
    } else {
      adaptations.push('Translate static composition into motion-friendly layout')
      adaptations.push('Adapt color palette to brand identity')
    }
    adaptations.push('Scale complexity to match project scope')
    adaptations.push('Incorporate brand-specific elements while preserving reference essence')
    return { adaptations, adaptationStrategy: 'Preserve core creative direction while adapting to project-specific constraints' }
  }

  _explainMotionInsights(ref, context) {
    const motion = ref.motion || {}
    return {
      motionType: motion.motionType || 'Standard',
      pacing: motion.pacing || 'Moderate',
      keyframes: ['Entrance', 'Main', 'Exit'],
      transitions: ['Scene change', 'Element entrance'],
      complexity: motion.complexity || 'Moderate',
      timingNotes: 'Adapt timing to project pacing requirements'
    }
  }

  _generateSummary(explanations) {
    if (explanations.length === 0) return null
    const sources = [...new Set(explanations.map(e => e.source))]
    const types = [...new Set(explanations.map(e => e.type))]
    const avgRelevance = explanations.reduce((s, e) => s + (e.relevance?.score || 0.5), 0) / explanations.length
    const topLessons = explanations.slice(0, 3).flatMap(e => e.whatToLearn?.lessons || []).slice(0, 5)
    return {
      referenceCount: explanations.length,
      sources,
      types,
      averageRelevance: Math.round(avgRelevance * 100) / 100,
      topLessons: [...new Set(topLessons)],
      learningPriorities: [
        'Study composition and hierarchy patterns',
        'Analyze color strategies and contrast',
        'Understand motion language and timing'
      ]
    }
  }

  _generateComparison(explanations) {
    if (explanations.length < 2) return null
    const comparisons = []
    for (let i = 0; i < explanations.length; i++) {
      for (let j = i + 1; j < explanations.length; j++) {
        const a = explanations[i]
        const b = explanations[j]
        comparisons.push({
          references: [a.title, b.title],
          similarities: this._findSimilarities(a, b),
          differences: this._findDifferences(a, b),
          complementaryValue: this._assessComplementary(a, b)
        })
      }
    }
    return {
      comparisons,
      overallSynthesis: this._synthesizeComparison(explanations)
    }
  }

  _findSimilarities(a, b) {
    const sims = []
    if (a.type === b.type) sims.push(`Both are ${a.type} references`)
    if (a.source === b.source) sims.push(`Both from ${a.source}`)
    const aReasons = a.relevance?.reasons || []
    const bReasons = b.relevance?.reasons || []
    const sharedReasons = aReasons.filter(r => bReasons.includes(r))
    if (sharedReasons.length > 0) sims.push(...sharedReasons)
    if (sims.length === 0) sims.push('Complementary design approaches')
    return sims
  }

  _findDifferences(a, b) {
    const diffs = []
    if (a.type !== b.type) diffs.push(`Different media: ${a.type} vs ${b.type}`)
    if (a.source !== b.source) diffs.push(`Different sources: ${a.source} vs ${b.source}`)
    const aElements = a.visualElements?.map(e => e.value) || []
    const bElements = b.visualElements?.map(e => e.value) || []
    const uniqueA = aElements.filter(e => !bElements.includes(e))
    const uniqueB = bElements.filter(e => !aElements.includes(e))
    if (uniqueA.length > 0) diffs.push(`Unique to first: ${uniqueA.join(', ')}`)
    if (uniqueB.length > 0) diffs.push(`Unique to second: ${uniqueB.join(', ')}`)
    return diffs
  }

  _assessComplementary(a, b) {
    if (a.type !== b.type) return 'High - different media types provide varied perspectives'
    if (a.source !== b.source) return 'Medium - different sources offer diverse approaches to similar medium'
    return 'Moderate - same type and source, but different creative approaches'
  }

  _synthesizeComparison(explanations) {
    return 'These references together provide a comprehensive creative direction combining visual inspiration with motion understanding'
  }

  _checkCache(ref) {
    const key = ref.id || ref.url
    if (!key) return null
    const cached = this.cache.get(key)
    if (cached && Date.now() - cached.timestamp < 300000) return cached.data
    return null
  }

  _cacheResult(ref, data) {
    const key = ref.id || ref.url
    if (!key) return
    if (this.cache.size >= this.maxExplanations) {
      const first = this.cache.keys().next().value
      this.cache.delete(first)
    }
    this.cache.set(key, { data, timestamp: Date.now() })
  }

  destroy() {
    this.explanations.clear()
    this.cache.clear()
  }
}

module.exports = { ReferenceExplanationEngine }
