const fs = require('fs')
const path = require('path')

const DEFAULT_MEMORY_PATH = path.join(process.cwd(), 'data', 'creative-memory.json')

class CreativeMemorySystem {
  constructor(memoryPath = DEFAULT_MEMORY_PATH) {
    this.memoryPath = memoryPath
    this.memory = {
      user: {
        preferredPacing: null,
        favoriteStyles: [],
        typographyPreferences: [],
        transitionLanguage: null,
        cinematicTone: null,
        motionDensity: null,
        preferredBrands: []
      },
      sessions: [],
      styleHistory: [],
      feedback: [],
      patterns: {
        recurringStyles: {},
        pacingPreferences: {},
        transitionPreferences: {}
      },
      version: 1,
      lastUpdated: null
    }
    this._load()
  }

  _load() {
    try {
      if (fs.existsSync(this.memoryPath)) {
        const data = fs.readFileSync(this.memoryPath, 'utf-8')
        this.memory = { ...this.memory, ...JSON.parse(data) }
      }
    } catch {}
  }

  _save() {
    try {
      const dir = path.dirname(this.memoryPath)
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
      this.memory.lastUpdated = Date.now()
      fs.writeFileSync(this.memoryPath, JSON.stringify(this.memory, null, 2))
    } catch {}
  }

  recordSession(sessionData) {
    const session = {
      id: 'session_' + Date.now(),
      timestamp: Date.now(),
      prompt: sessionData.prompt || '',
      styleUsed: sessionData.style || null,
      pacingUsed: sessionData.pacing || null,
      scenesGenerated: sessionData.sceneCount || 0,
      referencesUsed: (sessionData.references || []).length,
      providerUsed: sessionData.provider || null,
      success: sessionData.success !== false,
      duration: sessionData.duration || 0
    }
    this.memory.sessions.push(session)
    if (this.memory.sessions.length > 200) {
      this.memory.sessions = this.memory.sessions.slice(-200)
    }
    this._updatePatterns(session)
    this._save()
    return session.id
  }

  recordStyleFeedback(feedback) {
    const entry = {
      id: 'fb_' + Date.now(),
      timestamp: Date.now(),
      style: feedback.style || null,
      rating: feedback.rating || 0,
      comment: feedback.comment || '',
      context: feedback.context || {}
    }
    this.memory.feedback.push(entry)
    if (this.memory.feedback.length > 100) {
      this.memory.feedback = this.memory.feedback.slice(-100)
    }
    this._save()
    return entry.id
  }

  recordStyleUse(styleData) {
    this.memory.styleHistory.push({
      style: styleData.style,
      pacing: styleData.pacing,
      typography: styleData.typography,
      timestamp: Date.now()
    })
    if (this.memory.styleHistory.length > 100) {
      this.memory.styleHistory = this.memory.styleHistory.slice(-100)
    }
    this._updateStyleHistory(styleData)
    this._save()
  }

  updatePreference(key, value) {
    const validKeys = [
      'preferredPacing', 'favoriteStyles', 'typographyPreferences',
      'transitionLanguage', 'cinematicTone', 'motionDensity', 'preferredBrands'
    ]
    if (validKeys.includes(key)) {
      this.memory.user[key] = value
      this._save()
      return true
    }
    return false
  }

  _updatePatterns(session) {
    const patterns = this.memory.patterns
    if (session.styleUsed) {
      patterns.recurringStyles[session.styleUsed] = (patterns.recurringStyles[session.styleUsed] || 0) + 1
    }
    if (session.pacingUsed) {
      patterns.pacingPreferences[session.pacingUsed] = (patterns.pacingPreferences[session.pacingUsed] || 0) + 1
    }
  }

  _updateStyleHistory(styleData) {
    const patterns = this.memory.patterns
    if (styleData.style) {
      patterns.recurringStyles[styleData.style] = (patterns.recurringStyles[styleData.style] || 0) + 1
    }
    if (styleData.pacing) {
      patterns.pacingPreferences[styleData.pacing] = (patterns.pacingPreferences[styleData.pacing] || 0) + 1
    }
    if (styleData.typography) {
      this.memory.user.typographyPreferences.push(styleData.typography)
      if (this.memory.user.typographyPreferences.length > 20) {
        this.memory.user.typographyPreferences = this.memory.user.typographyPreferences.slice(-20)
      }
    }
  }

  getProfile() {
    const user = this.memory.user
    const patterns = this.memory.patterns

    const topStyle = Object.entries(patterns.recurringStyles)
      .sort((a, b) => b[1] - a[1])[0]?.[0] || null
    const topPacing = Object.entries(patterns.pacingPreferences)
      .sort((a, b) => b[1] - a[1])[0]?.[0] || null

    return {
      user: {
        preferredPacing: user.preferredPacing || topPacing,
        favoriteStyles: user.favoriteStyles.length > 0 ? user.favoriteStyles : (topStyle ? [topStyle] : []),
        typographyPreferences: [...new Set(user.typographyPreferences)].slice(-5),
        transitionLanguage: user.transitionLanguage,
        cinematicTone: user.cinematicTone,
        motionDensity: user.motionDensity
      },
      patterns: {
        topStyle,
        topPacing,
        styleFrequency: patterns.recurringStyles,
        pacingFrequency: patterns.pacingPreferences
      },
      stats: {
        totalSessions: this.memory.sessions.length,
        totalFeedback: this.memory.feedback.length,
        totalStyleRecords: this.memory.styleHistory.length,
        lastActive: this.memory.lastUpdated
      }
    }
  }

  getPersonalizedContext(prompt) {
    const profile = this.getProfile()
    const context = {}

    if (profile.user.preferredPacing) {
      context.suggestedPacing = profile.user.preferredPacing
    }
    if (profile.user.favoriteStyles.length > 0) {
      context.suggestedStyles = profile.user.favoriteStyles.slice(0, 3)
    }
    if (profile.user.cinematicTone) {
      context.suggestedTone = profile.user.cinematicTone
    }
    if (profile.user.transitionLanguage) {
      context.suggestedTransitions = profile.user.transitionLanguage
    }

    const recentStyles = this.memory.styleHistory.slice(-5).map(s => s.style).filter(Boolean)
    if (recentStyles.length > 0) {
      context.recentStyles = [...new Set(recentStyles)]
    }

    return Object.keys(context).length > 0 ? context : null
  }

  reset() {
    this.memory = {
      user: {
        preferredPacing: null,
        favoriteStyles: [],
        typographyPreferences: [],
        transitionLanguage: null,
        cinematicTone: null,
        motionDensity: null,
        preferredBrands: []
      },
      sessions: [],
      styleHistory: [],
      feedback: [],
      patterns: {
        recurringStyles: {},
        pacingPreferences: {},
        transitionPreferences: {}
      },
      version: 1,
      lastUpdated: null
    }
    this._save()
  }

  destroy() {}
}

module.exports = { CreativeMemorySystem }
