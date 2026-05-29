const SOURCE_TYPES = {
  AI: 'ai',
  HEURISTIC: 'heuristic',
  TEMPLATE: 'template',
  HYBRID: 'hybrid',
  DEGRADED: 'degraded',
  UNKNOWN: 'unknown'
}

const HEURISTIC_METHODS = {
  KEYWORD_MATCHING: 'keyword-matching',
  STATIC_MAP: 'static-map',
  TEMPLATE: 'template',
  RULE_BASED: 'rule-based',
  RANDOM_SCORING: 'random-scoring',
  MOCK_DATA: 'mock-data',
  STATIC_DATASET: 'static-dataset',
  PATTERN_MATCHING: 'pattern-matching'
}

function aiProvenance(provider, model, latency, usage, validated = false) {
  return {
    _sourceType: SOURCE_TYPES.AI,
    _provenance: {
      _sourceType: SOURCE_TYPES.AI,
      _provider: provider || null,
      _model: model || null,
      _latency: latency || null,
      _usage: usage || null,
      _validated: validated
    },
    _nonAIBased: false,
    _templateBased: false,
    _degraded: false,
    _reason: null
  }
}

function heuristicProvenance(method, details = {}) {
  return {
    _sourceType: SOURCE_TYPES.HEURISTIC,
    _provenance: {
      _sourceType: SOURCE_TYPES.HEURISTIC,
      _heuristicMethod: method,
      _nonAIBased: true,
      _templateBased: false,
      _degraded: false,
      _reason: null,
      ...details
    },
    _nonAIBased: true,
    _templateBased: false,
    _degraded: false,
    _reason: 'Rule-based heuristic output — NOT AI generated',
    _heuristicMethod: method,
    _heuristicNote: 'This output was produced by a deterministic rule-based/heuristic system, not by an AI model. Do not attribute AI reasoning to these results.'
  }
}

function templateProvenance(templateName, reason = 'Template-based fallback output') {
  return {
    _sourceType: SOURCE_TYPES.TEMPLATE,
    _provenance: {
      _sourceType: SOURCE_TYPES.TEMPLATE,
      _templateName: templateName || null,
      _nonAIBased: true,
      _templateBased: true,
      _degraded: true,
      _reason: reason
    },
    _nonAIBased: true,
    _templateBased: true,
    _degraded: true,
    _reason: reason
  }
}

function hybridProvenance(aiPortion, heuristicPortion) {
  return {
    _sourceType: SOURCE_TYPES.HYBRID,
    _provenance: {
      _sourceType: SOURCE_TYPES.HYBRID,
      _aiPortion: aiPortion ? {
        _provider: aiPortion._provider || null,
        _model: aiPortion._model || null,
        _latency: aiPortion._latency || null,
        _usage: aiPortion._usage || null
      } : null,
      _heuristicPortion: heuristicPortion ? {
        _heuristicMethod: heuristicPortion._heuristicMethod || null,
        _reason: heuristicPortion._reason || null
      } : null,
      _nonAIBased: false,
      _templateBased: !aiPortion,
      _degraded: !aiPortion,
      _reason: !aiPortion ? 'AI generation failed, heuristic portion active' : 'AI-generated with heuristic components'
    },
    _nonAIBased: false,
    _templateBased: !aiPortion,
    _degraded: !aiPortion,
    _reason: !aiPortion ? 'Hybrid: AI generation failed, heuristic fallback active' : 'Hybrid: AI-generated with heuristic components'
  }
}

function degradedProvenance(reason, sourceType = SOURCE_TYPES.DEGRADED) {
  return {
    _sourceType: sourceType,
    _provenance: {
      _sourceType: sourceType,
      _nonAIBased: true,
      _templateBased: true,
      _degraded: true,
      _reason: reason
    },
    _nonAIBased: true,
    _templateBased: true,
    _degraded: true,
    _reason: reason
  }
}

function classifySourceType(result) {
  if (result._nonAIBased) {
    if (result._templateBased || result._source === 'template-fallback') return SOURCE_TYPES.TEMPLATE
    if (result._heuristicMethod) return SOURCE_TYPES.HEURISTIC
    return SOURCE_TYPES.HEURISTIC
  }
  if (result._degraded && result._source !== 'ai') return SOURCE_TYPES.DEGRADED
  if (result._sourceType === 'hybrid' || (result._provenance?._aiPortion && result._provenance?._heuristicPortion)) return SOURCE_TYPES.HYBRID
  if (result._source === 'ai' || result._provenance?._source === 'ai') return SOURCE_TYPES.AI
  return SOURCE_TYPES.UNKNOWN
}

function annotateWithProvenance(result, provenanceFn, ...args) {
  const p = provenanceFn(...args)
  return { ...result, ...p }
}

module.exports = {
  SOURCE_TYPES,
  HEURISTIC_METHODS,
  aiProvenance,
  heuristicProvenance,
  templateProvenance,
  hybridProvenance,
  degradedProvenance,
  classifySourceType,
  annotateWithProvenance
}
