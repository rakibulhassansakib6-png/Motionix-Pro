const { ReferenceNormalizer } = require('./ReferenceNormalizer')

class ReferencePlatformBridge {
  constructor(aiCreativeOrchestrator, normalizer) {
    if (!aiCreativeOrchestrator) {
      throw new Error('ReferencePlatformBridge requires aiCreativeOrchestrator')
    }
    this.orchestrator = aiCreativeOrchestrator
    this.normalizer = normalizer || new ReferenceNormalizer()
  }

  async analyze(task, params) {
    switch (task) {
      case 'analyze-visual':
        return this._exec('visualReferenceAnalysisEngine', e => e.analyze(params.reference, params.options || {}))
      case 'analyze-batch':
        return this._exec('cinematicReferenceAnalyzer', e => e.analyzeBatch(params.references, params.options || {}))
      case 'fuse':
        return this._exec('multiReferenceFusionEngine', e => e.fuse(params.references, params.context || {}))
      case 'explain':
        return this._exec('referenceExplanationEngine', e => e.explain(params.references, params.context || {}))
      case 'analyze-style':
        return this._exec('styleAnalysisEngine', e => e.analyze(params.data, params.context || {}))
      default:
        throw new Error(`Unknown reference task "${task}". Valid: analyze-visual, analyze-batch, fuse, explain, analyze-style`)
    }
  }

  async _exec(engineName, fn) {
    const engine = this.orchestrator.getComponent(engineName)
    if (!engine) throw new Error(`Engine "${engineName}" not found in orchestrator`)
    const raw = await fn(engine)
    return this.normalizer.normalize(raw, engineName)
  }
}

module.exports = { ReferencePlatformBridge }
