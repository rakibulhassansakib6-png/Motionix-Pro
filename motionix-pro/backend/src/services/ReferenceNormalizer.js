class ReferenceNormalizer {
  normalize(rawData, engineName) {
    switch (engineName) {
      case 'visualReferenceAnalysisEngine':
        return this._fromVisualAnalyzer(rawData)
      case 'cinematicReferenceAnalyzer':
        return this._fromCinematicAnalyzer(rawData)
      case 'multiReferenceFusionEngine':
        return this._fromFusionEngine(rawData)
      case 'referenceExplanationEngine':
        return this._fromExplanationEngine(rawData)
      case 'styleAnalysisEngine':
        return this._fromStyleEngine(rawData)
      default:
        return {
          sourceEngine: engineName,
          sourceType: 'unknown',
          normalized: false,
          result: rawData,
          raw: rawData
        }
    }
  }

  _fromVisualAnalyzer(data) {
    return {
      sourceEngine: 'visualReferenceAnalysisEngine',
      sourceType: data && (data._sourceType || data.sourceType) || 'heuristic',
      references: data ? [{
        sourceId: data.id || data.sourceId || null,
        analysis: {
          style: data.style || null,
          composition: data.composition || null,
          colors: data.colors || data.colorPalette || null,
          motion: data.motion || null
        }
      }] : [],
      result: data,
      raw: data
    }
  }

  _fromCinematicAnalyzer(data) {
    const results = data && data.results || []
    return {
      sourceEngine: 'cinematicReferenceAnalyzer',
      sourceType: data && (data._sourceType || data.sourceType) || 'heuristic',
      references: results.map(item => ({
        sourceId: item.id || item.sourceId || null,
        analysis: {
          style: item.style || null,
          cinematicPotential: item.cinematicPotential || null,
          pacing: item.pacing || null
        }
      })),
      summary: data && data.summary || null,
      result: data,
      raw: data
    }
  }

  _fromFusionEngine(data) {
    return {
      sourceEngine: 'multiReferenceFusionEngine',
      sourceType: data && (data._sourceType || data.sourceType) || 'heuristic',
      fusedConcept: data,
      result: data,
      raw: data
    }
  }

  _fromExplanationEngine(data) {
    return {
      sourceEngine: 'referenceExplanationEngine',
      sourceType: data && (data._sourceType || data.sourceType) || 'heuristic',
      explanation: data,
      result: data,
      raw: data
    }
  }

  _fromStyleEngine(data) {
    return {
      sourceEngine: 'styleAnalysisEngine',
      sourceType: data && (data._sourceType || data.sourceType) || 'heuristic',
      styleProfile: data,
      result: data,
      raw: data
    }
  }
}

module.exports = { ReferenceNormalizer }
