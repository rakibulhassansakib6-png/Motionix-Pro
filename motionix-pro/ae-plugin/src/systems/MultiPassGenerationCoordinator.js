export class MultiPassGenerationCoordinator {
  constructor(plugin) { this.plugin = plugin }
  async initialize() { return this }

  async execute(params, brief, context) {
    const maxPasses = context.maxPasses || 3
    const plans = []
    const passes = []

    for (let pass = 0; pass < maxPasses; pass++) {
      const stageResult = this._runStage(pass, params, brief, context)
      plans.push(stageResult.plan)
      passes.push({ pass, stage: stageResult.stage, planSummary: stageResult.summary })
    }

    return { plans, passes, totalPlans: plans.length }
  }

  _runStage(pass, params, brief, context) {
    const stages = ['idea', 'structure', 'motion', 'polish']
    const stage = stages[Math.min(pass, stages.length - 1)]
    const plan = this._generateStagePlan(stage, pass, params, brief)
    return { stage, plan, summary: { stage, pass, scenes: plan.scenes?.length || 0, hasTransitionMap: !!plan.transitionMap } }
  }

  _generateStagePlan(stage, pass, params, brief) {
    const plan = {
      _generated: true,
      _stage: stage,
      _pass: pass,
      direction: brief?.direction ? { ...brief.direction } : {},
      narrative: brief?.narrative ? this._adaptNarrative(brief.narrative, stage) : { acts: [] },
      scenes: brief?.scenes ? this._adaptScenes(brief.scenes, stage) : [],
      transitionMap: brief?.transitionMap ? { ...brief.transitionMap } : { transitions: [] },
      visualHierarchy: brief?.visualHierarchy ? JSON.parse(JSON.stringify(brief.visualHierarchy)) : {},
      styleLanguage: brief?.styleLanguage ? JSON.parse(JSON.stringify(brief.styleLanguage)) : {},
      metadata: { stage, pass, timestamp: Date.now() }
    }
    return plan
  }

  _adaptNarrative(narrative, stage) {
    const adapted = JSON.parse(JSON.stringify(narrative))
    if (stage === 'idea') {
      adapted.acts = (adapted.acts || []).slice(0, 3)
    }
    if (stage === 'polish' && adapted.acts) {
      for (const act of adapted.acts) {
        if (act.intensity != null) act.intensity = Math.min(1, act.intensity * 1.05)
      }
    }
    return adapted
  }

  _adaptScenes(scenes, stage) {
    if (!scenes || stage === 'idea') return (scenes || []).slice(0, 2)
    if (stage === 'polish') return scenes.map(s => ({ ...s, _polished: true }))
    return scenes
  }

  destroy() {}
}