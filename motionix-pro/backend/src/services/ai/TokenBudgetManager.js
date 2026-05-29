class TokenBudgetManager {
  constructor() {
    this.budgets = new Map()
    this.defaultConfig = {
      totalBudget: 100000,
      perRequestBudget: 8000,
      perSessionBudget: 50000,
      refreshInterval: 3600000,
      emergencyReserve: 5000,
      maxRollover: 10000
    }
    this.spendHistory = []
    this.maxHistoryEntries = 1000
  }

  createBudget(budgetId, config = {}) {
    const cfg = { ...this.defaultConfig, ...config }
    this.budgets.set(budgetId, {
      id: budgetId,
      config: cfg,
      totalSpent: 0,
      sessionSpent: 0,
      requestCount: 0,
      resetAt: Date.now() + cfg.refreshInterval,
      emergencyReserve: cfg.emergencyReserve,
      isEmergencyMode: false,
      peakUsage: 0
    })
    return budgetId
  }

  allocate(budgetId, requestTokens = 0) {
    const budget = this._getBudget(budgetId)
    const available = this._getAvailable(budget)
    if (requestTokens > 0 && requestTokens > available) {
      if (available >= budget.emergencyReserve) {
        budget.isEmergencyMode = true
        return { allowed: true, tokens: Math.min(requestTokens, available), emergency: true }
      }
      return { allowed: false, tokens: 0, reason: 'budget-exhausted' }
    }
    const maxPerRequest = budget.config.perRequestBudget
    const allowed = requestTokens > 0 ? Math.min(requestTokens, maxPerRequest, available) : Math.min(maxPerRequest, available)
    return { allowed: true, tokens: allowed, emergency: false }
  }

  recordSpend(budgetId, tokens, metadata = {}) {
    const budget = this._getBudget(budgetId)
    budget.totalSpent += tokens
    budget.sessionSpent += tokens
    budget.requestCount++
    if (budget.totalSpent > budget.peakUsage) budget.peakUsage = budget.totalSpent
    this.spendHistory.push({ budgetId, tokens, timestamp: Date.now(), metadata })
    if (this.spendHistory.length > this.maxHistoryEntries) {
      this.spendHistory.shift()
    }
    if (budget.sessionSpent >= budget.config.perSessionBudget * 0.9) {
      budget.isEmergencyMode = true
    }
    return { totalSpent: budget.totalSpent, sessionSpent: budget.sessionSpent, remaining: this._getAvailable(budget) }
  }

  checkAvailability(budgetId, requiredTokens) {
    const budget = this._getBudget(budgetId)
    const available = this._getAvailable(budget)
    if (requiredTokens > available) {
      return { available: false, deficit: requiredTokens - available, available }
    }
    if (requiredTokens > budget.config.perRequestBudget) {
      return { available: false, deficit: requiredTokens - budget.config.perRequestBudget, available: budget.config.perRequestBudget, reason: 'per-request-limit' }
    }
    return { available: true, deficit: 0, available }
  }

  resetBudget(budgetId) {
    const budget = this._getBudget(budgetId)
    const rollover = Math.min(budget.totalSpent * 0.1, budget.config.maxRollover)
    budget.totalSpent = Math.max(0, budget.totalSpent - rollover)
    budget.sessionSpent = 0
    budget.requestCount = 0
    budget.resetAt = Date.now() + budget.config.refreshInterval
    budget.isEmergencyMode = false
  }

  resetAllBudgets() {
    for (const [id] of this.budgets) {
      this.resetBudget(id)
    }
  }

  getBudgetStatus(budgetId) {
    const budget = this._getBudget(budgetId)
    const available = this._getAvailable(budget)
    const usagePercent = budget.config.totalBudget > 0 ? (budget.totalSpent / budget.config.totalBudget) * 100 : 0
    return {
      id: budget.id,
      totalBudget: budget.config.totalBudget,
      totalSpent: budget.totalSpent,
      sessionSpent: budget.sessionSpent,
      available,
      usagePercent: Math.round(usagePercent * 100) / 100,
      requestCount: budget.requestCount,
      isEmergencyMode: budget.isEmergencyMode,
      hasEmergencyReserve: available >= budget.emergencyReserve,
      peakUsage: budget.peakUsage,
      resetsIn: Math.max(0, budget.resetAt - Date.now())
    }
  }

  getSpendHistory(budgetId, limit = 50) {
    return this.spendHistory
      .filter(h => h.budgetId === budgetId)
      .slice(-limit)
      .map(h => ({ tokens: h.tokens, timestamp: h.timestamp, metadata: h.metadata }))
  }

  mergeBudgets(sourceId, targetId) {
    const source = this._getBudget(sourceId)
    const target = this._getBudget(targetId)
    target.totalSpent += source.totalSpent
    target.config.totalBudget += source.config.totalBudget
    target.config.perSessionBudget += source.config.perSessionBudget
    target.emergencyReserve += source.emergencyReserve
    this.budgets.delete(sourceId)
    return this.getBudgetStatus(targetId)
  }

  setPerRequestLimit(budgetId, limit) {
    const budget = this._getBudget(budgetId)
    budget.config.perRequestBudget = limit
  }

  addToBudget(budgetId, tokens) {
    const budget = this._getBudget(budgetId)
    budget.config.totalBudget += tokens
    return budget.config.totalBudget
  }

  _getBudget(budgetId) {
    const budget = this.budgets.get(budgetId)
    if (!budget) throw new Error('Budget not found: ' + budgetId)
    if (Date.now() >= budget.resetAt) this.resetBudget(budgetId)
    return budget
  }

  _getAvailable(budget) {
    return Math.max(0, budget.config.totalBudget - budget.totalSpent)
  }

  getGlobalStats() {
    let totalBudget = 0
    let totalSpent = 0
    let totalRequests = 0
    for (const [, budget] of this.budgets) {
      totalBudget += budget.config.totalBudget
      totalSpent += budget.totalSpent
      totalRequests += budget.requestCount
    }
    return {
      activeBudgets: this.budgets.size,
      totalBudget,
      totalSpent,
      totalRequests,
      overallUsagePercent: totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 10000) / 100 : 0,
      historyEntries: this.spendHistory.length
    }
  }

  destroy() {
    this.budgets.clear()
    this.spendHistory = []
  }
}

module.exports = { TokenBudgetManager }
