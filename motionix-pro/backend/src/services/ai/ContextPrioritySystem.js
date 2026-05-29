class ContextPrioritySystem {
  constructor() {
    this.priorityProfiles = new Map()
    this.defaultProfile = {
      high: { weight: 1.0, maxTokens: 4000, tags: ['constraint', 'requirement', 'must', 'critical', 'brand', 'goal'] },
      medium: { weight: 0.6, maxTokens: 2000, tags: ['reference', 'style', 'context', 'example', 'note'] },
      low: { weight: 0.3, maxTokens: 1000, tags: ['background', 'detail', 'option', 'alternative', 'extra'] }
    }
  }

  createProfile(profileId, tiers) {
    const profile = {
      id: profileId,
      tiers: tiers || { ...this.defaultProfile },
      created: Date.now()
    }
    this.priorityProfiles.set(profileId, profile)
    return profileId
  }

  prioritize(content, profileId, maxTokens) {
    if (typeof content === 'string') {
      return this._prioritizeText(content, profileId, maxTokens)
    }
    if (Array.isArray(content)) {
      return this._prioritizeEntries(content, profileId, maxTokens)
    }
    if (content.messages) {
      return this._prioritizeMessages(content.messages, profileId, maxTokens)
    }
    return { prioritized: [], totalAssigned: 0, totalTokens: 0 }
  }

  _prioritizeText(text, profileId, maxTokens) {
    const profile = this._getProfile(profileId)
    const lines = text.split('\n').filter(l => l.trim())
    const scored = lines.map(line => ({
      content: line,
      score: this._scoreContent(line, profile),
      tier: this._assignTier(line, profile),
      tokens: Math.ceil(line.length / 4)
    }))
    return this._selectByPriority(scored, maxTokens || 8000)
  }

  _prioritizeEntries(entries, profileId, maxTokens) {
    const profile = this._getProfile(profileId)
    const scored = entries.map(entry => {
      const content = entry.content || entry.text || ''
      return {
        ...entry,
        score: this._scoreContent(content, profile, entry),
        tier: this._assignTier(content, profile, entry),
        tokens: entry.tokens || Math.ceil(content.length / 4),
        content
      }
    })
    return this._selectByPriority(scored, maxTokens || 8000)
  }

  _prioritizeMessages(messages, profileId, maxTokens) {
    const profile = this._getProfile(profileId)
    const scored = messages.map(msg => {
      const content = msg.content || ''
      let score = this._scoreContent(content, profile, msg)
      if (msg.role === 'system') score += 0.3
      if (msg.role === 'user' && msg.timestamp && Date.now() - msg.timestamp < 60000) score += 0.2
      return {
        ...msg,
        score: Math.min(score, 1.0),
        tier: score >= 0.7 ? 'high' : score >= 0.4 ? 'medium' : 'low',
        tokens: msg.tokens || Math.ceil(content.length / 4),
        content
      }
    })
    return this._selectByPriority(scored, maxTokens || 8000)
  }

  _scoreContent(content, profile, metadata) {
    if (!content) return 0
    const lower = content.toLowerCase()
    let score = 0.3
    const highTags = profile.tiers.high.tags
    const mediumTags = profile.tiers.medium.tags
    for (const tag of highTags) {
      if (lower.includes(tag)) score += 0.15
    }
    for (const tag of mediumTags) {
      if (lower.includes(tag)) score += 0.08
    }
    if (metadata) {
      if (metadata.priority) score += metadata.priority * 0.3
      if (metadata.weight) score += metadata.weight * 0.2
    }
    return Math.min(score, 1.0)
  }

  _assignTier(content, profile, metadata) {
    if (metadata && metadata.tier) return metadata.tier
    const score = this._scoreContent(content, profile, metadata)
    if (score >= 0.7) return 'high'
    if (score >= 0.4) return 'medium'
    return 'low'
  }

  _selectByPriority(scored, maxTokens) {
    const sorted = scored.sort((a, b) => b.score - a.score)
    const selected = []
    let totalTokens = 0
    let highCount = 0
    let mediumCount = 0
    let lowCount = 0
    for (const item of sorted) {
      if (totalTokens + item.tokens > maxTokens) {
        if (item.tier === 'high') {
          const budget = maxTokens - totalTokens
          if (budget > 0) {
            item.content = item.content.slice(0, budget * 4)
            item.tokens = budget
            selected.push(item)
            totalTokens += budget
            highCount++
          }
        }
        break
      }
      selected.push(item)
      totalTokens += item.tokens
      if (item.tier === 'high') highCount++
      else if (item.tier === 'medium') mediumCount++
      else lowCount++
    }
    return {
      prioritized: selected,
      totalAssigned: selected.length,
      totalTokens,
      composition: { high: highCount, medium: mediumCount, low: lowCount },
      usagePercent: maxTokens > 0 ? (totalTokens / maxTokens) * 100 : 0
    }
  }

  getProfile(profileId) {
    return this.priorityProfiles.get(profileId) || null
  }

  getDefaultProfile() {
    return { ...this.defaultProfile }
  }

  _getProfile(profileId) {
    return this.priorityProfiles.get(profileId) || { id: 'default', tiers: { ...this.defaultProfile } }
  }

  destroy() {
    this.priorityProfiles.clear()
  }
}

module.exports = { ContextPrioritySystem }
