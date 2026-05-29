class MultiReferenceFusionEngine {
  constructor() {
    this.fusionSessions = new Map()
    this.cache = new Map()
  }

  async fuse(references, context = {}) {
    if (!references || references.length === 0) return { fused: null, status: 'empty' }
    if (references.length === 1) return { fused: this._singleReferenceResult(references[0]), status: 'single' }
    const batch = references.slice(0, 10)

    const commonThemes = this._extractCommonThemes(batch)
    const styleSynthesis = this._synthesizeStyles(batch)
    const uniqueElements = this._identifyUniqueElements(batch)
    const conflicts = this._identifyConflicts(batch)
    const fusion = this._generateFusionDirection(commonThemes, styleSynthesis, uniqueElements, conflicts, context)
    const motionSynthesis = this._synthesizeMotion(batch)

    return {
      fused: fusion,
      analysis: {
        referenceCount: batch.length,
        commonThemes,
        dominantStyle: styleSynthesis.dominant,
        styleDistribution: styleSynthesis.distribution,
        uniqueElementCount: uniqueElements.length,
        conflictCount: conflicts.length,
        hasConflicts: conflicts.length > 0
      },
      motionSynthesis,
      styleSynthesis,
      uniqueElements,
      conflicts: conflicts.length > 0 ? conflicts : undefined,
      status: 'fused',
      confidence: this._calculateFusionConfidence(batch, commonThemes, conflicts)
    }
  }

  async fuseWithPriority(references, priorities, context = {}) {
    const sorted = [...references].sort((a, b) => {
      const pa = priorities[a.id || a.url] || 0
      const pb = priorities[b.id || b.url] || 0
      return pb - pa
    })
    return this.fuse(sorted, context)
  }

  _extractCommonThemes(references) {
    const themeFrequency = {}
    for (const ref of references) {
      const themes = this._extractRefThemes(ref)
      for (const theme of themes) {
        themeFrequency[theme] = (themeFrequency[theme] || 0) + 1
      }
    }
    const common = Object.entries(themeFrequency)
      .filter(([, count]) => count >= Math.max(2, references.length * 0.3))
      .sort(([, a], [, b]) => b - a)
      .map(([theme]) => theme)
    return {
      themes: common,
      frequencyDistribution: themeFrequency,
      dominantTheme: common[0] || null
    }
  }

  _synthesizeStyles(references) {
    const styleCounts = {}
    const dimensionScores = { complexity: [], formality: [], warmth: [], contrast: [] }
    for (const ref of references) {
      const style = ref.style || ref.metadata?.style || ref.classification?.category || 'unknown'
      styleCounts[style] = (styleCounts[style] || 0) + 1
      if (ref.styleAnalysis?.dimensions) {
        for (const [dim, score] of Object.entries(ref.styleAnalysis.dimensions)) {
          if (dimensionScores[dim]) dimensionScores[dim].push(score)
        }
      }
    }
    const sorted = Object.entries(styleCounts).sort(([, a], [, b]) => b - a)
    const avgDimensions = {}
    for (const [dim, scores] of Object.entries(dimensionScores)) {
      if (scores.length > 0) avgDimensions[dim] = scores.reduce((a, b) => a + b, 0) / scores.length
    }
    return {
      dominant: sorted[0]?.[0] || 'contemporary',
      distribution: styleCounts,
      topStyles: sorted.slice(0, 3).map(([style]) => style),
      averageDimensions: avgDimensions
    }
  }

  _identifyUniqueElements(references) {
    const allElements = []
    for (const ref of references) {
      const elements = this._extractRefElements(ref)
      allElements.push({ refId: ref.id || ref.url, elements })
    }
    const elementFrequency = {}
    for (const { elements } of allElements) {
      for (const el of elements) {
        elementFrequency[el] = (elementFrequency[el] || 0) + 1
      }
    }
    const unique = allElements
      .filter(({ refId, elements }) => elements.some(el => elementFrequency[el] === 1))
      .map(({ refId, elements }) => ({
        refId,
        uniqueElements: elements.filter(el => elementFrequency[el] === 1)
      }))
      .filter(item => item.uniqueElements.length > 0)
    return unique
  }

  _identifyConflicts(references) {
    const conflicts = []
    for (let i = 0; i < references.length; i++) {
      for (let j = i + 1; j < references.length; j++) {
        const a = references[i]
        const b = references[j]
        const aType = a.type || a.classification?.type || 'unknown'
        const bType = b.type || b.classification?.type || 'unknown'
        if (aType !== bType) {
          conflicts.push({
            between: [a.id || a.url, b.id || b.url],
            type: 'media-type-mismatch',
            description: 'Different reference types: ' + aType + ' vs ' + bType,
            severity: 'low'
          })
        }
        const aStyle = a.style || a.metadata?.style || ''
        const bStyle = b.style || b.metadata?.style || ''
        if (aStyle && bStyle && aStyle !== bStyle) {
          conflicts.push({
            between: [a.id || a.url, b.id || b.url],
            type: 'style-conflict',
            description: 'Style mismatch: ' + aStyle + ' vs ' + bStyle,
            severity: 'medium'
          })
        }
      }
    }
    return conflicts
  }

  _generateFusionDirection(commonThemes, styleSynthesis, uniqueElements, conflicts, context) {
    const dominantStyle = styleSynthesis.dominant
    const themeText = commonThemes.themes.length > 0
      ? commonThemes.themes.slice(0, 3).join(', ')
      : 'diverse creative elements'
    return {
      direction: 'Fused direction combining ' + dominantStyle + ' aesthetic with ' + themeText + ' themes',
      visualStrategy: {
        primaryStyle: dominantStyle,
        secondaryInfluences: styleSynthesis.topStyles.filter(s => s !== dominantStyle),
        styleFusion: this._generateFusionStrategy(styleSynthesis.topStyles),
        uniqueIncorporation: uniqueElements.length > 0 ? 'Incorporate unique elements from ' + uniqueElements.length + ' references' : 'Maintain cohesive visual language'
      },
      recommendations: this._generateFusionRecommendations(commonThemes, styleSynthesis, conflicts),
      fusionScore: this._calculateFusionScore(styleSynthesis, commonThemes, conflicts)
    }
  }

  _synthesizeMotion(references) {
    const motionRefs = references.filter(r => r.type === 'motion' || r.motion || r.motionType)
    if (motionRefs.length === 0) {
      return { hasMotion: false, synthesis: null }
    }
    const pacings = motionRefs.map(r => r.motion?.pacing || r.motionType || 'moderate')
    const transitions = [...new Set(motionRefs.flatMap(r => r.motion?.transitions || r.transitions || []))]
    return {
      hasMotion: true,
      synthesis: {
        dominantPacing: this._mostFrequent(pacings),
        transitions,
        motionRefCount: motionRefs.length,
        motionLanguage: this._mostFrequent(pacings) + '-fusion'
      }
    }
  }

  _extractRefThemes(ref) {
    const themes = []
    const title = (ref.title || ref.caption || '').toLowerCase()
    const tags = ref.tags || []
    const allText = title + ' ' + tags.join(' ')
    if (/minimal|clean|simple|modern/i.test(allText)) themes.push('minimal')
    if (/luxury|premium|elegant|high.?end/i.test(allText)) themes.push('luxury')
    if (/futuristic|tech|digital|neon/i.test(allText)) themes.push('futuristic')
    if (/organic|natural|fluid|biophilic/i.test(allText)) themes.push('organic')
    if (/dark|moody|dramatic|noir/i.test(allText)) themes.push('dark')
    if (/vintage|retro|classic|nostalgic/i.test(allText)) themes.push('vintage')
    if (/playful|fun|colorful|whimsical/i.test(allText)) themes.push('playful')
    if (/corporate|business|professional/i.test(allText)) themes.push('corporate')
    if (themes.length === 0) themes.push('contemporary')
    return themes
  }

  _extractRefElements(ref) {
    const elements = []
    const meta = ref.metadata || {}
    if (meta.style) elements.push('style:' + meta.style)
    if (meta.colorPalette) elements.push('color:' + meta.colorPalette)
    if (meta.composition) elements.push('composition:' + meta.composition)
    if (meta.motionType) elements.push('motion:' + meta.motionType)
    if (ref.style) elements.push('style:' + ref.style)
    if (ref.type) elements.push('type:' + ref.type)
    if (ref.source) elements.push('source:' + ref.source)
    if (elements.length === 0) elements.push('reference-element')
    return elements
  }

  _generateFusionStrategy(styles) {
    if (styles.length <= 1) return 'single-style-execution'
    if (styles.length === 2) return 'primary-secondary-fusion'
    return 'multi-style-harmonization'
  }

  _generateFusionRecommendations(commonThemes, styleSynthesis, conflicts) {
    const recs = []
    if (commonThemes.themes.length > 0) {
      recs.push('Build around common themes: ' + commonThemes.themes.slice(0, 3).join(', '))
    }
    recs.push('Lead with ' + styleSynthesis.dominant + ' aesthetic')
    if (styleSynthesis.topStyles.length > 1) {
      recs.push('Incorporate secondary influences from ' + styleSynthesis.topStyles.slice(1).join(' and '))
    }
    if (conflicts.length > 0) {
      recs.push('Resolve ' + conflicts.length + ' style conflicts through careful blending')
      for (const conflict of conflicts.slice(0, 2)) {
        if (conflict.severity === 'medium') recs.push('Address style conflict: unify divergent directions')
      }
    }
    recs.push('Create cohesive visual language through consistent color and composition')
    return recs
  }

  _calculateFusionScore(styleSynthesis, commonThemes, conflicts) {
    let score = 0.5
    if (styleSynthesis.topStyles.length >= 2) score += 0.15
    if (commonThemes.themes.length >= 2) score += 0.15
    if (commonThemes.dominantTheme) score += 0.1
    score -= conflicts.length * 0.05
    return Math.max(Math.min(score, 1.0), 0.1)
  }

  _calculateFusionConfidence(references, commonThemes, conflicts) {
    let confidence = 0.5
    confidence += Math.min(references.length * 0.05, 0.2)
    if (commonThemes.themes.length >= 2) confidence += 0.15
    confidence -= conflicts.length * 0.08
    return Math.max(Math.min(confidence, 0.95), 0.2)
  }

  _singleReferenceResult(ref) {
    return {
      direction: 'Single reference direction based on ' + (ref.style || ref.type || 'reference'),
      visualStrategy: { primaryStyle: ref.style || 'contemporary', secondaryInfluences: [], styleFusion: 'single-reference' },
      recommendations: ['Use as primary creative direction reference'],
      fusionScore: 0.5
    }
  }

  _mostFrequent(arr) {
    if (!arr || arr.length === 0) return 'moderate'
    const freq = {}
    arr.forEach(v => { freq[v] = (freq[v] || 0) + 1 })
    return Object.entries(freq).sort(([, a], [, b]) => b - a)[0][0]
  }

  getFusion(sessionId) {
    return this.fusionSessions.get(sessionId) || null
  }

  destroy() {
    this.fusionSessions.clear()
    this.cache.clear()
  }
}

module.exports = { MultiReferenceFusionEngine }
