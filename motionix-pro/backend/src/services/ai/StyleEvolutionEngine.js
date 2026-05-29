class StyleEvolutionEngine {
  constructor() {
    this.styleMemory = new Map()
    this.generationHistory = []
    this.maxHistory = 500
    this.evolutionThreshold = 5
    this._initializeHeuristics()
  }

  _initializeHeuristics() {
    this.heuristics = {
      pacing: { base: 'moderate', adaptationRate: 0.1, min: 0.2, max: 0.9 },
      transitionDensity: { base: 0.5, adaptationRate: 0.15, min: 0.1, max: 0.9 },
      cameraVariety: { base: 0.5, adaptationRate: 0.12, min: 0.2, max: 0.95 },
      typographyEnergy: { base: 0.5, adaptationRate: 0.1, min: 0.1, max: 0.9 },
      motionComplexity: { base: 0.5, adaptationRate: 0.12, min: 0.15, max: 0.85 },
      depthLayering: { base: 0.5, adaptationRate: 0.1, min: 0.1, max: 0.9 },
      emotionalContrast: { base: 0.4, adaptationRate: 0.15, min: 0.1, max: 0.85 }
    }
    this.userPreferences = new Map()
    this._loadDefaultPreferences()
  }

  _loadDefaultPreferences() {
    this.preferenceDefaults = {
      preferredStyles: [],
      preferredPacing: null,
      preferredTransitions: [],
      preferredEnergy: 0.5,
      preferredComplexity: 0.5,
      avoidedStyles: [],
      frequentlyUsedTags: [],
      successfulPatterns: [],
      pacingHistory: [],
      energyHistory: []
    }
  }

  async recordGeneration(generationData, feedback) {
    const entry = {
      id: 'gen_' + Date.now(),
      timestamp: Date.now(),
      prompt: generationData.prompt || '',
      styleProfile: generationData.styleProfile || {},
      creativeDirection: generationData.creativeDirection || {},
      pacing: generationData.pacing || 'moderate',
      energy: generationData.energy || 0.5,
      complexity: generationData.complexity || 0.5,
      feedback: feedback || null,
      approved: feedback?.approved || false,
      score: feedback?.score || null,
      usedInProject: feedback?.usedInProject || false
    }

    this.generationHistory.push(entry)
    if (this.generationHistory.length > this.maxHistory) this.generationHistory.shift()

    if (feedback) {
      await this._learnFromFeedback(entry)
    }

    return entry
  }

  async _learnFromFeedback(entry) {
    const styleKey = this._extractStyleKey(entry.creativeDirection)
    const existingMemory = this.styleMemory.get(styleKey) || { generations: 0, approvals: 0, totalScore: 0, avgPacing: 'moderate', avgEnergy: 0.5, avgComplexity: 0.5, lastUsed: 0, transitions: [] }

    existingMemory.generations++
    existingMemory.lastUsed = Date.now()

    if (entry.feedback?.approved) {
      existingMemory.approvals++
      existingMemory.totalScore += (entry.feedback.score || 5)
      existingMemory.avgPacing = this._weightedAvg(existingMemory.avgPacing, entry.pacing, existingMemory.generations)
      existingMemory.avgEnergy = (existingMemory.avgEnergy * (existingMemory.generations - 1) + entry.energy) / existingMemory.generations
      existingMemory.avgComplexity = (existingMemory.avgComplexity * (existingMemory.generations - 1) + entry.complexity) / existingMemory.generations

      if (entry.creativeDirection.transitions) {
        existingMemory.transitions.push(...(Array.isArray(entry.creativeDirection.transitions) ? entry.creativeDirection.transitions : [entry.creativeDirection.transitions]))
      }
    }

    this.styleMemory.set(styleKey, existingMemory)

    if (existingMemory.approvals >= this.evolutionThreshold) {
      this._evolveHeuristics(styleKey, existingMemory)
    }
  }

  async getStyleRecommendation(styleProfile, context = {}) {
    const styleKey = this._extractStyleKey(styleProfile)
    const memory = this.styleMemory.get(styleKey)
    const globalHeuristics = this._computeGlobalHeuristics()

    if (!memory || memory.approvals < 2) {
      return {
        pacing: globalHeuristics.pacing,
        transitionDensity: globalHeuristics.transitionDensity,
        cameraVariety: globalHeuristics.cameraVariety,
        typographyEnergy: globalHeuristics.typographyEnergy,
        motionComplexity: globalHeuristics.motionComplexity,
        depthLayering: globalHeuristics.depthLayering,
        emotionalContrast: globalHeuristics.emotionalContrast,
        source: 'global-heuristics',
        confidence: 'moderate'
      }
    }

    const successRate = memory.approvals / memory.generations
    const recommendation = {
      pacing: memory.avgPacing || globalHeuristics.pacing,
      transitionDensity: this._evolveValue('transitionDensity', memory, globalHeuristics),
      cameraVariety: this._evolveValue('cameraVariety', memory, globalHeuristics),
      typographyEnergy: this._evolveValue('typographyEnergy', memory, globalHeuristics),
      motionComplexity: this._evolveValue('motionComplexity', memory, globalHeuristics),
      depthLayering: this._evolveValue('depthLayering', memory, globalHeuristics),
      emotionalContrast: this._evolveValue('emotionalContrast', memory, globalHeuristics),
      source: 'evolved-memory',
      confidence: successRate > 0.7 ? 'high' : successRate > 0.4 ? 'moderate' : 'low',
      successRate: Math.round(successRate * 100) / 100,
      generationCount: memory.generations,
      preferredTransitions: this._getPreferredTransitions(memory)
    }

    return recommendation
  }

  _computeGlobalHeuristics() {
    const result = {}
    for (const [key, heuristic] of Object.entries(this.heuristics)) {
      const recentApprovals = this.generationHistory.filter(g => g.approved && g.timestamp > Date.now() - 86400000 * 7)
      if (recentApprovals.length > 0) {
        const avgEnergy = recentApprovals.reduce((s, g) => s + (g.energy || 0.5), 0) / recentApprovals.length
        const avgComplexity = recentApprovals.reduce((s, g) => s + (g.complexity || 0.5), 0) / recentApprovals.length
        if (key === 'motionComplexity') result[key] = Math.max(heuristic.min, Math.min(heuristic.max, avgComplexity))
        else if (key === 'typographyEnergy') result[key] = Math.max(heuristic.min, Math.min(heuristic.max, avgEnergy))
        else result[key] = heuristic.base
      } else {
        result[key] = heuristic.base
      }
    }
    return result
  }

  _evolveValue(heuristicKey, memory, globalHeuristics) {
    const heuristic = this.heuristics[heuristicKey]
    if (!heuristic) return globalHeuristics[heuristicKey] || 0.5

    const memoryValue = memory.avgEnergy || memory.avgComplexity || 0.5
    const globalValue = globalHeuristics[heuristicKey] || heuristic.base
    const adapted = memoryValue * heuristic.adaptationRate + globalValue * (1 - heuristic.adaptationRate)
    return Math.max(heuristic.min, Math.min(heuristic.max, adapted))
  }

  _evolveHeuristics(styleKey, memory) {
    const successRate = memory.approvals / memory.generations
    if (successRate > 0.7) {
      const entry = this.generationHistory.find(g => {
        const key = this._extractStyleKey(g.creativeDirection)
        return key === styleKey && g.approved
      })
      if (entry) {
        const heuristicAdjustment = successRate * 0.05
        for (const [key, heuristic] of Object.entries(this.heuristics)) {
          if (key === 'pacing' && typeof entry.pacing === 'string') continue
          const currentVal = heuristic.base
          heuristic.base = Math.max(heuristic.min, Math.min(heuristic.max, currentVal + heuristicAdjustment))
        }
      }
    }
  }

  getEvolutionProfile() {
    const approvedEntries = this.generationHistory.filter(g => g.approved)

    return {
      totalGenerations: this.generationHistory.length,
      approvedCount: approvedEntries.length,
      styleMemorySize: this.styleMemory.size,
      overallSuccessRate: this.generationHistory.length > 0 ? Math.round(approvedEntries.length / this.generationHistory.length * 100) / 100 : 0,
      topPerformingStyles: [...this.styleMemory.entries()]
        .map(([key, mem]) => ({ style: key, successRate: mem.approvals / mem.generations, generations: mem.generations }))
        .sort((a, b) => b.successRate - a.successRate || b.generations - a.generations)
        .slice(0, 5),
      currentHeuristics: Object.fromEntries(
        Object.entries(this.heuristics).map(([k, v]) => [k, { base: v.base, min: v.min, max: v.max }])
      ),
      recentTrend: this._computeRecentTrend()
    }
  }

  _computeRecentTrend() {
    const recent = this.generationHistory.filter(g => g.timestamp > Date.now() - 86400000 * 30)
    if (recent.length < 3) return null

    const firstHalf = recent.slice(0, Math.floor(recent.length / 2))
    const secondHalf = recent.slice(Math.floor(recent.length / 2))

    const firstEnergy = firstHalf.reduce((s, g) => s + (g.energy || 0.5), 0) / firstHalf.length
    const secondEnergy = secondHalf.reduce((s, g) => s + (g.energy || 0.5), 0) / secondHalf.length
    const firstComplexity = firstHalf.reduce((s, g) => s + (g.complexity || 0.5), 0) / firstHalf.length
    const secondComplexity = secondHalf.reduce((s, g) => s + (g.complexity || 0.5), 0) / secondHalf.length

    return {
      energy: secondEnergy > firstEnergy ? 'increasing' : secondEnergy < firstEnergy ? 'decreasing' : 'stable',
      complexity: secondComplexity > firstComplexity ? 'increasing' : secondComplexity < firstComplexity ? 'decreasing' : 'stable',
      energyDelta: Math.round((secondEnergy - firstEnergy) * 100) / 100,
      complexityDelta: Math.round((secondComplexity - firstComplexity) * 100) / 100
    }
  }

  _extractStyleKey(styleProfile) {
    if (!styleProfile) return 'default'
    const primary = styleProfile.primary || styleProfile.style || ''
    const secondary = styleProfile.secondary || ''
    const mood = styleProfile.mood || ''
    return [primary, secondary, mood].filter(Boolean).join('::').toLowerCase().replace(/\s+/g, '-')
  }

  _getPreferredTransitions(memory) {
    if (!memory.transitions || memory.transitions.length === 0) return []
    const counts = {}
    for (const t of memory.transitions) {
      const key = typeof t === 'string' ? t : t.type || 'cut'
      counts[key] = (counts[key] || 0) + 1
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k)
  }

  _weightedAvg(current, newValue, count) {
    if (typeof current === 'string' && typeof newValue === 'string') {
      const order = ['fast', 'moderate', 'slow']
      const curIdx = order.indexOf(current)
      const newIdx = order.indexOf(newValue)
      if (curIdx === -1) return newValue
      if (newIdx === -1) return current
      const weighted = Math.round((curIdx * (count - 1) + newIdx) / count)
      return order[weighted] || 'moderate'
    }
    return newValue
  }

  getGenerationHistory(count = 50) {
    return this.generationHistory.slice(-count)
  }

  analyzeStyleProfile(styleProfile) {
    const styleKey = this._extractStyleKey(styleProfile)
    const memory = this.styleMemory.get(styleKey)
    if (!memory) return { known: false, generations: 0, successRate: 0 }
    return {
      known: true,
      generations: memory.generations,
      approvals: memory.approvals,
      successRate: Math.round(memory.approvals / memory.generations * 100) / 100,
      avgEnergy: Math.round(memory.avgEnergy * 100) / 100,
      avgComplexity: Math.round(memory.avgComplexity * 100) / 100,
      lastUsed: memory.lastUsed
    }
  }

  destroy() {
    this.styleMemory.clear()
    this.generationHistory = []
  }
}

module.exports = { StyleEvolutionEngine }
