export class FinalCreativeAssemblyEngine {
  constructor(plugin) { this.plugin = plugin }
  async initialize() { return this }

  assemble(plan, brief, consistencyIssues, params) {
    if (!plan) return this._emptyPackage(params)
    return {
      type: 'creative_package',
      version: '2.0',
      timestamp: Date.now(),
      planSource: plan._stage || 'direct',
      quality: {
        wasRefined: !!plan._refined,
        wasRepaired: !!plan._repaired,
        refinementPasses: plan._refinementPass || 0,
        isFallback: !!plan._fallback,
        isOptimized: !!plan._optimized
      },
      creativeBrief: this._extractBrief(brief),
      direction: {
        pacing: plan.direction?.pacing || plan.narrative?.acts ? { intensity: plan.narrative.acts.reduce((s, a) => Math.max(s, a.intensity || 0), 0) } : { intensity: 0.5 },
        camera: plan.direction?.camera || { language: 'standard' },
        color: plan.direction?.color || { grade: 'neutral' },
        motion: plan.direction?.motion || { style: 'standard' },
        transitions: plan.transitionMap?.defaultType || 'crossfade'
      },
      narrative: plan.narrative || { acts: [] },
      scenes: (plan.scenes || []).map(s => ({
        order: s.actIndex != null ? s.actIndex : 0,
        purpose: s.purpose || 'scene',
        duration: s.duration || 2,
        motion: s.motion || 'default',
        layerFocus: s.layerFocus || 'full',
        intensity: s.intensity || 0.5
      })),
      transitionMap: this._extractTransitions(plan),
      visualHierarchy: plan.visualHierarchy || { zones: this._defaultZones() },
      styleLanguage: plan.styleLanguage || this._defaultStyle(),
      risk: plan.risk || { overallRisk: 0.1 },
      preview: plan.previewPlan || { strategy: 'full_preview' },
      consistencyIssues: consistencyIssues || [],
      constraints: params?.constraints || {},
      executionHints: {
        requiresPreviews: plan._stage === 'idea',
        safeMode: !!plan._fallback,
        maxLayers: params.layerCount || 10,
        targetDuration: (plan.scenes || []).reduce((s, sc) => s + (sc.duration || 1), 0)
      }
    }
  }

  _extractBrief(brief) {
    if (!brief) return null
    return {
      genre: brief.summary?.genre || brief.analysis?.genre,
      goals: brief.summary?.goals || brief.analysis?.goals,
      tone: brief.summary?.tone || brief.analysis?.tone,
      complexity: brief.summary?.complexity || brief.analysis?.complexity,
      totalDuration: brief.summary?.totalDuration || brief.narrative?.totalDuration
    }
  }

  _extractTransitions(plan) {
    if (plan.transitionMap) return plan.transitionMap
    const scenes = plan.scenes || []
    return {
      transitions: scenes.slice(0, -1).map(() => ({ type: 'crossfade', duration: 0.5, easing: 'ease_in_out' })),
      count: Math.max(0, scenes.length - 1),
      defaultType: 'crossfade'
    }
  }

  _defaultZones() {
    return {
      hero: { x: 0.5, y: 0.35, width: 0.4, height: 0.4, priority: 1 },
      actionSafe: { x: 0.5, y: 0.5, width: 0.8, height: 0.8, priority: 2 }
    }
  }

  _defaultStyle() {
    return { visual: { contrast: 'balanced' }, motion: { style: 'standard' }, color: { primary: '#1a1a1a', accent: '#ffffff' } }
  }

  _emptyPackage(params) {
    return {
      type: 'creative_package',
      version: '2.0',
      timestamp: Date.now(),
      planSource: 'empty',
      quality: { wasRefined: false, wasRepaired: false, refinementPasses: 0, isFallback: true, isOptimized: false },
      creativeBrief: null,
      direction: { pacing: { intensity: 0.3 }, camera: {}, color: {}, motion: {}, transitions: 'crossfade' },
      narrative: { acts: [] },
      scenes: [],
      transitionMap: { transitions: [], count: 0, defaultType: 'crossfade' },
      visualHierarchy: { zones: this._defaultZones() },
      styleLanguage: this._defaultStyle(),
      risk: { overallRisk: 0.5, risks: [{ type: 'empty_plan', severity: 'high', message: 'No plan content available' }] },
      consistencyIssues: [],
      constraints: params?.constraints || {},
      executionHints: { safeMode: true }
    }
  }

  destroy() {}
}