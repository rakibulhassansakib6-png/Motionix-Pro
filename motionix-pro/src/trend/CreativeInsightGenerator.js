const TrendAggregationEngine = require('./TrendAggregationEngine');
const StyleEvolutionTracker = require('./StyleEvolutionTracker');
const EmergingStyleDetector = require('./EmergingStyleDetector');
const DesignPatternMiner = require('./DesignPatternMiner');

class CreativeInsightGenerator {
  constructor(opts = {}) {
    this.trends = new TrendAggregationEngine(opts);
    this.styleEvo = new StyleEvolutionTracker(opts);
    this.emerging = new EmergingStyleDetector(opts);
    this.patterns = new DesignPatternMiner(opts);
    this.insights = [];
    this.maxInsights = opts.maxInsights || 100;
  }

  async initialize() {
    await this.trends.initialize();
    await this.styleEvo.initialize();
  }

  generate(opts = {}) {
    this.insights = [];
    const topTrends = this.trends.getTopTags(10, { sortBy: 'velocity' });
    const risingStyles = this.styleEvo.getRisingStyles(5);
    const emergingStyles = this.emerging.detect(5);
    const patterns = this.patterns.getTopPatterns(10);
    const declining = this.styleEvo.getDecliningStyles(5);
    if (topTrends.length > 0) this.insights.push({ type: 'trend_leader', severity: 'high', message: `Top trending: ${topTrends.slice(0, 3).map(t => t.tag).join(', ')}`, data: topTrends.slice(0, 3) });
    if (emergingStyles.length > 0) this.insights.push({ type: 'emerging_style', severity: 'high', message: `Emerging styles detected: ${emergingStyles.slice(0, 3).join(', ')}`, data: emergingStyles });
    if (risingStyles.length > 0) this.insights.push({ type: 'rising_style', severity: 'medium', message: `Rising styles: ${risingStyles.slice(0, 3).map(s => s.style).join(', ')}`, data: risingStyles });
    if (declining.length > 0) this.insights.push({ type: 'declining_style', severity: 'low', message: `Declining styles: ${declining.slice(0, 3).map(s => s.style).join(', ')}`, data: declining });
    if (patterns.length > 0) this.insights.push({ type: 'design_pattern', severity: 'medium', message: `Recurring patterns: ${patterns.slice(0, 3).map(p => p.tags.join('+')).join(', ')}`, data: patterns });
    if (opts.includeVelocity && topTrends.length > 1) {
      const risingVel = topTrends.filter(t => t.velocity?.direction === 'rising');
      if (risingVel.length > 0) this.insights.push({ type: 'velocity_shift', severity: 'low', message: `${risingVel.length} tags showing rising velocity`, data: risingVel });
    }
    this.insights.sort((a, b) => { const order = { high: 0, medium: 1, low: 2 }; return order[a.severity] - order[b.severity]; });
    if (this.insights.length > this.maxInsights) this.insights = this.insights.slice(0, this.maxInsights);
    return this.insights;
  }

  getInsights() {
    return this.insights;
  }

  generateReport() {
    const insights = this.generate();
    return {
      generatedAt: Date.now(),
      totalInsights: insights.length,
      summary: insights.filter(i => i.severity === 'high').map(i => i.message),
      details: insights
    };
  }

  getState() {
    return { insights: this.insights.length, maxInsights: this.maxInsights };
  }

  async destroy() {
    await this.trends.destroy();
    await this.styleEvo.destroy();
    this.insights = [];
  }
}

module.exports = CreativeInsightGenerator;
