const EventEmitter = require('events')
const config = require('../config')
const { ContextMemoryCompression } = require('../services/ContextMemoryCompression')

const SCHEMAS = {
  design_research: {
    required: ['composition', 'color', 'typography', 'designLanguage'],
    properties: {
      composition: { type: 'object', required: ['layout', 'framing'] },
      color: { type: 'object', required: ['primary', 'accent', 'mood'] },
      typography: { type: 'object', required: ['hierarchy', 'style'] },
      designLanguage: { type: 'string' },
      reasoning: { type: 'array' }
    }
  },
  motion_planning: {
    required: ['pacing', 'easing', 'timing'],
    properties: {
      pacing: { type: 'string' },
      easing: { type: 'object', required: ['style'] },
      timing: { type: 'object', required: ['sceneDuration', 'elementStagger'] },
      camera: { type: 'object' },
      transitions: { type: 'array' },
      reasoning: { type: 'array' }
    }
  },
  preview_generation: {
    required: ['design', 'motion', 'status'],
    properties: {
      design: { type: 'object', required: ['approved', 'score'] },
      motion: { type: 'object', required: ['approved', 'score'] },
      status: { type: 'string' },
      reasoning: { type: 'array' }
    }
  },
  timeline_build: {
    required: ['status'],
    properties: {
      compositionId: { type: 'string' },
      layers: { type: 'number' },
      keyframes: { type: 'number' },
      effects: { type: 'number' },
      locked: { type: 'boolean' },
      safetyChecked: { type: 'boolean' },
      status: { type: 'string' },
      estimatedDuration: { type: 'number' },
      reasoning: { type: 'array' }
    }
  }
}

class Orchestrator extends EventEmitter {
  constructor(providerManager) {
    super()
    this.providerManager = providerManager
    this.tasks = new Map()
    this.pipelines = new Map()
    this.activePipelines = 0
    this.maxConcurrent = config.performance.maxConcurrentTasks
    this.memoryCompressor = new ContextMemoryCompression()
    this.previewCache = null
    this.executionHistory = new Map()
    this.maxExecutionHistory = 200
    this.duplicateWindow = 5000
  }

  _isDuplicate(pipelineType, params) {
    const key = `${pipelineType}_${JSON.stringify(params)}`
    const existing = this.executionHistory.get(key)
    if (existing && (Date.now() - existing.timestamp) < this.duplicateWindow) {
      return existing
    }
    return null
  }

  _markDuplicate(pipelineType, params, pipelineId) {
    const key = `${pipelineType}_${JSON.stringify(params)}`
    this.executionHistory.set(key, { pipelineId, timestamp: Date.now() })
    if (this.executionHistory.size > this.maxExecutionHistory) {
      const oldest = this.executionHistory.keys().next().value
      this.executionHistory.delete(oldest)
    }
  }

  _validateExecutionParams(params) {
    if (!params) throw new Error('Execution params required')
    if (typeof params !== 'object') throw new Error('Execution params must be an object')
    if (params.prompt && typeof params.prompt !== 'string') throw new Error('Prompt must be a string')
    if (params.scenes && (!Array.isArray(params.scenes) || params.scenes.length === 0)) {
      throw new Error('Scenes must be a non-empty array when provided')
    }
    return true
  }

  _validateStructuredOutput(stageName, data) {
    const schema = SCHEMAS[stageName]
    if (!schema) return { valid: true, errors: [], _warning: `No schema defined for stage: ${stageName}` }

    const errors = []
    const debugInfo = { stage: stageName, receivedFields: Object.keys(data), schemaRequired: schema.required }

    for (const field of schema.required) {
      if (data[field] === undefined || data[field] === null) {
        errors.push(`Missing required field: ${field}`)
      }
    }

    for (const [field, rules] of Object.entries(schema.properties)) {
      if (data[field] === undefined || data[field] === null) continue
      if (rules.type === 'object' && rules.required) {
        for (const subField of rules.required) {
          if (data[field][subField] === undefined || data[field][subField] === null) {
            errors.push(`Missing required sub-field: ${field}.${subField}`)
          }
        }
      }
      if (rules.type === 'array' && !Array.isArray(data[field])) {
        errors.push(`Expected array for: ${field}, got ${typeof data[field]}`)
      }
      if (rules.type === 'number' && typeof data[field] !== 'number') {
        errors.push(`Expected number for: ${field}, got ${typeof data[field]} (${JSON.stringify(data[field]).slice(0, 80)})`)
      }
      if (rules.type === 'boolean' && typeof data[field] !== 'boolean') {
        errors.push(`Expected boolean for: ${field}, got ${typeof data[field]}`)
      }
      if (rules.type === 'string' && typeof data[field] !== 'string') {
        errors.push(`Expected string for: ${field}, got ${typeof data[field]}`)
      }
    }

    return { valid: errors.length === 0, errors, _debug: debugInfo }
  }

  async runPipeline(pipelineType, params) {
    if (this.activePipelines >= this.maxConcurrent) {
      throw new Error('Max concurrent pipelines reached')
    }

    this._validateExecutionParams(params)

    const duplicate = this._isDuplicate(pipelineType, params)
    if (duplicate) {
      this.emit('pipeline:duplicate-blocked', {
        type: pipelineType,
        existingId: duplicate.pipelineId,
        message: 'Duplicate execution prevented'
      })
      throw new Error('Duplicate execution prevented — identical pipeline already running')
    }

    const pipelineId = `${pipelineType}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
    const memorySessionId = `mem_${pipelineId}`
    this.memoryCompressor.createSession(memorySessionId, {
      model: params.settings?.model || 'gpt-4o'
    })
    const pipeline = {
      id: pipelineId,
      type: pipelineType,
      status: 'pending',
      stages: [],
      params,
      startTime: Date.now(),
      memorySessionId,
      validated: true
    }
    this.pipelines.set(pipelineId, pipeline)
    this.activePipelines++
    this._markDuplicate(pipelineType, params, pipelineId)

    try {
      pipeline.status = 'running'
      this.emit('pipeline:start', { pipelineId, type: pipelineType })

      const results = await this._executeStages(pipeline)

      pipeline.status = results._errors ? 'degraded' : 'completed'
      pipeline.endTime = Date.now()
      pipeline.results = results
      pipeline.errors = results._errors
      this.emit('pipeline:complete', { pipelineId, results })
      return { pipelineId, results, status: pipeline.status, errors: results._errors || [] }
    } catch (error) {
      pipeline.status = 'failed'
      pipeline.error = error.message
      this.emit('pipeline:error', { pipelineId, error: error.message })
      throw error
    } finally {
      this._cleanupPipeline(pipelineId)
    }
  }

  _cleanupPipeline(pipelineId) {
    this.activePipelines = Math.max(0, this.activePipelines - 1)
    const pipeline = this.pipelines.get(pipelineId)
    if (pipeline && pipeline.memorySessionId) {
      try { this.memoryCompressor.closeSession(pipeline.memorySessionId) } catch {}
    }
    if (this.pipelines.size > 100) {
      const cutoff = Date.now() - 300000
      for (const [id, p] of this.pipelines) {
        if (p.status !== 'running' && (p.endTime || p.startTime) < cutoff) {
          this.pipelines.delete(id)
        }
      }
    }
  }

  async _executeStages(pipeline) {
    const stageMap = {
      design_research: this._designResearch.bind(this),
      motion_planning: this._motionPlanning.bind(this),
      reference_collection: this._referenceCollection.bind(this),
      preview_generation: this._previewGeneration.bind(this),
      timeline_build: this._timelineBuild.bind(this),
      preview_sync: this._previewSync.bind(this),
      ae_execution: this._aeExecution.bind(this)
    }

    const stages = pipeline.type === 'timeline_build'
      ? ['timeline_build']
      : pipeline.type === 'preview_sync'
        ? ['preview_sync']
        : pipeline.type === 'ae_execution'
          ? ['ae_execution']
          : ['reference_collection', 'design_research', 'motion_planning', 'preview_generation', 'timeline_build']

    const results = {}
    const errors = []
    const critical = config.orchestration.criticalStages
    const maxRetry = config.orchestration.stageRetryMax
    const retryDelay = config.orchestration.stageRetryDelay
    const pipelineTimeout = config.orchestration.pipelineTimeout
    const graceful = config.orchestration.gracefulDegradation

    for (const stageName of stages) {
      if (Date.now() - pipeline.startTime > pipelineTimeout) {
        errors.push({ stage: stageName, error: 'Pipeline timeout exceeded' })
        break
      }

      const stageFn = stageMap[stageName]
      if (!stageFn) continue

      const stage = { name: stageName, status: 'running', startTime: Date.now() }
      pipeline.stages.push(stage)

      let lastError = null
      for (let attempt = 0; attempt <= maxRetry; attempt++) {
        try {
          if (attempt > 0) {
            await new Promise(r => setTimeout(r, retryDelay * attempt))
          }
          results[stageName] = await stageFn(pipeline.params, results, pipeline.memorySessionId)
          stage.status = 'completed'
          stage.endTime = Date.now()
          stage.attempts = attempt + 1
          lastError = null
          break
        } catch (error) {
          lastError = error.message
          stage.attempts = attempt + 1
        }
      }

      if (lastError) {
        stage.status = 'failed'
        stage.error = lastError
        errors.push({ stage: stageName, error: lastError, attempts: stage.attempts })

        if (critical.includes(stageName) || !graceful) {
          throw new Error(`Critical stage ${stageName} failed: ${lastError}`)
        }

        results[stageName] = this._defaultStageResult(stageName)
        stage.status = 'degraded'
      }
    }

    if (errors.length > 0) {
      results._errors = errors
      results._degraded = errors.filter(e => !critical.includes(e.stage)).length > 0
    }

    if (results.design_research && results.motion_planning) {
      results._referenceFidelity = this._evaluateReferenceFidelity(pipeline.params, results)
    }

    return results
  }

  _defaultStageResult(stageName) {
    const provenance = { _sourceType: 'template', _source: 'template-fallback', _degraded: true, _templateBased: true, _nonAIBased: true, _reason: 'Stage failed, using template default' }
    const baseFields = { _sourceType: 'template', _source: 'template-fallback', _degraded: true, _templateBased: true, _nonAIBased: true, _fallbackReason: 'Stage failed, using template default', _provenance: provenance }
    const defaults = {
      reference_collection: { candidatesTotal: 0, searchCompleted: false, synthesis: { confidenceScore: 0 }, ...baseFields },
      design_research: { composition: { layout: 'default' }, color: { primary: '#000000' }, typography: { style: 'default' }, ...baseFields },
      motion_planning: { pacing: 'default', easing: { style: 'default' }, timing: { sceneDuration: 2 }, transitions: [], ...baseFields },
      preview_generation: { design: { approved: false, score: 0 }, motion: { approved: false, score: 0 }, status: 'degraded', ...baseFields },
      timeline_build: { compositionId: null, status: 'degraded', ...baseFields },
      preview_sync: { synced: false, error: 'stage_failed', ...baseFields },
      ae_execution: { executed: false, error: 'stage_failed', status: 'degraded', ...baseFields }
    }
    return defaults[stageName] || { ...baseFields, _error: 'Unknown stage: ' + stageName }
  }

  async _generateWithProvider(stageName, prompt, params, memorySessionId) {
    const provider = params.settings?.provider || config.ai.defaultProvider
    const model = params.settings?.model || config.ai.defaultModel

    if (!this.providerManager) {
      return { _sourceType: 'degraded', _source: 'no-provider-manager', _degraded: true, _nonAIBased: true, _templateBased: true, _stage: stageName, _reason: 'No provider manager available' }
    }

    const providerList = this.providerManager.getAvailableProviders()
    const providerInfo = providerList.find(p => p.name === provider)

    if (!providerInfo || !providerInfo.connected) {
      return { _sourceType: 'degraded', _source: 'provider-unavailable', _degraded: true, _nonAIBased: true, _templateBased: true, _stage: stageName, _reason: `${provider} not connected` }
    }

    if (memorySessionId) {
      await this.memoryCompressor.addEntry(memorySessionId, 'user', prompt, { stage: stageName })
    }

    try {
      const result = await this.providerManager.generate(provider, model, prompt, {
        maxTokens: 4096,
        temperature: 0.7,
        stream: false
      })

      if (!result || !result.content) {
        return { _sourceType: 'degraded', _source: 'provider-empty-response', _degraded: true, _nonAIBased: true, _templateBased: true, _stage: stageName, _reason: 'Provider returned empty response' }
      }

      if (memorySessionId) {
        const responseText = typeof result.content === 'string' ? result.content.slice(0, 500) : JSON.stringify(result.content).slice(0, 500)
        await this.memoryCompressor.addEntry(memorySessionId, 'assistant', responseText, { stage: stageName })
      }

      try {
        const cleaned = result.content.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim()
        const parsed = JSON.parse(cleaned)

        const validation = this._validateStructuredOutput(stageName, parsed)
        if (!validation.valid) {
          return {
            _sourceType: 'degraded',
            _source: 'ai-validation-failed',
            _degraded: true,
            _nonAIBased: true,
            _templateBased: true,
            _stage: stageName,
            _provider: provider,
            _model: model,
            _validationErrors: validation.errors,
            _rawContent: result.content,
            _reason: `Schema validation failed: ${validation.errors.join('; ')}`
          }
        }

        return { ...parsed, _sourceType: 'ai', _source: 'ai', _provider: provider, _model: model, _latency: result.latency, _usage: result.usage, _validated: true, _nonAIBased: false, _templateBased: false, _degraded: false }
      } catch (parseError) {
        return { _rawContent: result.content, _sourceType: 'degraded', _source: 'ai-unparsed', _degraded: true, _nonAIBased: true, _templateBased: true, _stage: stageName, _provider: provider, _model: model, _latency: result.latency, _reason: `JSON parse failed: ${parseError.message}` }
      }
    } catch (error) {
      return { _sourceType: 'degraded', _source: 'provider-error', _degraded: true, _nonAIBased: true, _templateBased: true, _stage: stageName, _error: error.message }
    }
  }

  async _designResearch(params, previousResults, memorySessionId) {
    this.emit('stage:design_research', { params })

    const prompt = `You are a cinematic design research analyst for Motionix Pro. Given the following creative request, provide a structured design research analysis.

Creative request: ${params.prompt || 'No specific prompt provided'}

Respond with ONLY valid JSON (no markdown, no code fences) in this exact schema:
{
  "composition": { "layout": "string - layout style (e.g., balanced, asymmetric, grid, dynamic, centered)", "framing": "string - framing description (e.g., cinematic, close-up, wide, dutch angle)" },
  "color": { "primary": "string - hex color for primary palette", "accent": "string - hex color for accent", "mood": "string - color mood description (e.g., dark-premium, vibrant-energetic, muted-professional)" },
  "typography": { "hierarchy": ["string - typography levels (e.g., heading, subheading, body, caption)"], "style": "string - typography style (e.g., modern-premium, elegant-serif, tech-sans)" },
  "designLanguage": "string - overall design language description (e.g., modern-premium, futuristic-tech, minimal-clean, bold-editorial)",
  "referenceAnalysis": "string - how the design connects to reference material, or null if no references",
  "reasoning": ["string - array of 2-4 reasoning steps explaining your analysis"]
}

Your response MUST be valid JSON only. Every field is required. Be specific and avoid generic defaults. Base your analysis on the creative request content, theme, and style indicators.`

    if (memorySessionId) {
      await this.memoryCompressor.addEntry(memorySessionId, 'user', `Design research for: ${params.prompt}`, { stage: 'design_research' })
    }

    const aiResult = await this._generateWithProvider('design_research', prompt, params, memorySessionId)

    if (!aiResult._degraded && aiResult._source === 'ai') {
      return {
        composition: aiResult.composition,
        color: aiResult.color,
        typography: aiResult.typography,
        designLanguage: aiResult.designLanguage,
        referenceAnalysis: aiResult.referenceAnalysis || null,
        reasoning: aiResult.reasoning || [],
        _sourceType: 'ai',
        _nonAIBased: false,
        _templateBased: false,
        _degraded: false,
        _reason: 'AI-generated design research',
        _provenance: {
          _sourceType: 'ai',
          _source: aiResult._source,
          _provider: aiResult._provider,
          _model: aiResult._model,
          _latency: aiResult._latency,
          _usage: aiResult._usage,
          _validated: aiResult._validated || false
        }
      }
    }

    return {
      _sourceType: 'hybrid',
      _nonAIBased: aiResult._source?.includes('provider') || aiResult._source === 'template-fallback',
      _templateBased: !aiResult._source || aiResult._source === 'template-fallback',
      _degraded: true,
      _reason: 'Hybrid: AI generation attempted but failed, returning degraded/heuristic result',
      _provenance: {
        _sourceType: aiResult._sourceType || 'hybrid',
        _source: aiResult._source || 'template-fallback',
        _degraded: true,
        _reason: aiResult._reason || aiResult._error || 'AI generation failed',
        _provider: aiResult._provider || null,
        _model: aiResult._model || null,
        _validationErrors: aiResult._validationErrors || null
      },
      _templateFallback: true,
      _fallbackReason: aiResult._reason || aiResult._error || 'Provider unavailable'
    }
  }

  async _motionPlanning(params, previousResults, memorySessionId) {
    this.emit('stage:motion_planning', { params })
    const design = previousResults.design_research || {}

    const designContext = design._provenance?._source === 'ai'
      ? `Design research completed: ${JSON.stringify({ composition: design.composition, color: design.color, designLanguage: design.designLanguage })}`
      : 'Design research: using default cinematic parameters'

    const prompt = `You are a motion planning expert for Motionix Pro. Given the creative request and design research, create a detailed motion plan.

Creative request: ${params.prompt || 'No specific prompt provided'}
${designContext}

Respond with ONLY valid JSON (no markdown, no code fences) in this exact schema:
{
  "pacing": "string - pacing style (e.g., cinematic, dynamic, balanced, slow-premium, fast-energetic)",
  "easing": { "style": "string - easing style (e.g., smooth-premium, elastic-bounce, sharp-snappy, organic-float)", "overshoot": 0.0 },
  "timing": { "sceneDuration": 0.0, "elementStagger": 0.0 },
  "camera": { "enabled": true, "style": "string - camera style (e.g., smooth-pan, dolly-in, orbit, push, tracking)", "depth": 0.0 },
  "transitions": [{ "type": "string - transition type (e.g., cinematic-cut, fade, slide, morph, zoom)", "duration": 0.0 }],
  "reasoning": ["string - array of 2-4 reasoning steps explaining your motion choices"]
}

Your response MUST be valid JSON only. Every field is required. Make specific motion choices based on the creative request and design context. Avoid generic defaults.`

    if (memorySessionId) {
      await this.memoryCompressor.addEntry(memorySessionId, 'user', 'Planning motion based on design research', { stage: 'motion_planning' })
    }

    const aiResult = await this._generateWithProvider('motion_planning', prompt, params, memorySessionId)

    if (!aiResult._degraded && aiResult._source === 'ai') {
      return {
        pacing: aiResult.pacing,
        easing: aiResult.easing,
        timing: aiResult.timing,
        camera: aiResult.camera || { enabled: false },
        transitions: aiResult.transitions || [],
        reasoning: aiResult.reasoning || [],
        _sourceType: 'ai',
        _nonAIBased: false,
        _templateBased: false,
        _degraded: false,
        _reason: 'AI-generated motion planning',
        _provenance: {
          _sourceType: 'ai',
          _source: aiResult._source,
          _provider: aiResult._provider,
          _model: aiResult._model,
          _latency: aiResult._latency,
          _usage: aiResult._usage,
          _validated: aiResult._validated || false
        }
      }
    }

    return {
      _sourceType: 'hybrid',
      _nonAIBased: aiResult._source?.includes('provider') || aiResult._source === 'template-fallback',
      _templateBased: !aiResult._source || aiResult._source === 'template-fallback',
      _degraded: true,
      _reason: 'Hybrid: AI motion planning attempted but failed, returning degraded/heuristic result',
      _provenance: {
        _sourceType: aiResult._sourceType || 'hybrid',
        _source: aiResult._source || 'template-fallback',
        _degraded: true,
        _reason: aiResult._reason || aiResult._error || 'AI generation failed',
        _provider: aiResult._provider || null,
        _model: aiResult._model || null,
        _validationErrors: aiResult._validationErrors || null
      },
      _templateFallback: true,
      _fallbackReason: aiResult._reason || aiResult._error || 'Provider unavailable'
    }
  }

  async _referenceCollection(params, previousResults) {
    this.emit('stage:reference_collection', { params })
    const { ReferenceIntelligence } = require('../services/ReferenceIntelligence')
    const ri = new ReferenceIntelligence()
    const result = await ri.analyze(params)
    ri.destroy()
    return result
  }

  _evaluateReferenceFidelity(params, results) {
    const references = params.references || []
    const evaluation = {
      overallFidelity: 0,
      assessment: '',
      _sourceType: 'heuristic',
      _source: 'heuristic',
      _heuristicMethod: 'keyword-matching',
      _heuristicNote: 'This evaluation uses keyword matching against reference text — NOT AI semantic analysis',
      _heuristicKeywords: ['typography','font','typeface','pace','rhythm','speed','tempo','cinematic','film','movie','dramatic','theatrical','camera','push','pan','dolly','track','orbit','composition','layout','frame','grid','rule of thirds','transition','cut','fade','dissolve','wipe','morph'],
      _referenceCount: references.length,
      _nonAIBased: true,
      _templateBased: false,
      _degraded: false,
      _reason: 'Rule-based keyword-matching heuristic — NOT AI generated'
    }

    if (!references || references.length === 0) {
      evaluation.assessment = 'No references provided for fidelity evaluation'
      evaluation._noReferences = true
      evaluation._confidence = 0
      return evaluation
    }

    const refText = references.map(r => (typeof r === 'string' ? r : JSON.stringify(r)).toLowerCase()).join(' ')
    const motionResult = results.motion_planning || {}
    const designResult = results.design_research || {}
    let matchCount = 0
    let totalChecks = 0

    const checkKeyword = (keywords, field, weight) => {
      totalChecks++
      if (keywords.some(k => refText.includes(k))) {
        matchCount++
        return weight
      }
      return 0
    }

    const scores = []
    scores.push(checkKeyword(['typography', 'font', 'typeface'], 'typography', 0.7))
    scores.push(checkKeyword(['pace', 'rhythm', 'speed', 'tempo'], 'pacing', 0.7))
    scores.push(checkKeyword(['cinematic', 'film', 'movie', 'dramatic', 'theatrical'], 'cinematic_tone', 0.75))
    scores.push(checkKeyword(['camera', 'push', 'pan', 'dolly', 'track', 'orbit'], 'camera', 0.7))
    scores.push(checkKeyword(['composition', 'layout', 'frame', 'grid', 'rule of thirds'], 'composition', 0.65))
    scores.push(checkKeyword(['transition', 'cut', 'fade', 'dissolve', 'wipe', 'morph'], 'transition', 0.65))

    if (designResult.composition?.layout && designResult.composition.layout !== 'default') {
      scores.push(0.55)
      matchCount++
    }
    if (motionResult.transitions && motionResult.transitions.length > 0) {
      scores.push(0.6)
      matchCount++
    }

    const nonZeroScores = scores.filter(s => s > 0)
    evaluation.overallFidelity = nonZeroScores.length > 0
      ? Math.round(nonZeroScores.reduce((a, b) => a + b, 0) / nonZeroScores.length * 100) / 100
      : 0

    evaluation._keywordChecks = totalChecks
    evaluation._matchedChecks = matchCount
    evaluation._confidence = totalChecks > 0 ? Math.round((matchCount / totalChecks) * 100) / 100 : 0

    if (evaluation.overallFidelity >= 0.7) {
      evaluation.assessment = 'Strong reference fidelity — generated output closely reflects the provided references across multiple dimensions.'
    } else if (evaluation.overallFidelity >= 0.4) {
      evaluation.assessment = 'Moderate reference fidelity — some reference dimensions are reflected while others need closer alignment.'
    } else {
      evaluation.assessment = 'Low reference fidelity — generated output does not closely follow the provided references. Consider refining prompts to better capture reference characteristics.'
    }

    return evaluation
  }

  async _previewGeneration(params, previousResults) {
    this.emit('stage:preview_generation', { params })
    const design = previousResults.design_research || {}
    const motion = previousResults.motion_planning || {}

    const prompt = `You are a preview generation analyst for Motionix Pro. Evaluate the following design research and motion planning results for quality and coherence.

Design research: ${JSON.stringify(design)}
Motion plan: ${JSON.stringify(motion)}
Creative prompt: ${params.prompt || 'No specific prompt provided'}

Respond with ONLY valid JSON (no markdown, no code fences) in this exact schema:
{
  "design": { "approved": true, "score": 0.0, "frames": [], "notes": "string - detailed design quality analysis" },
  "motion": { "approved": true, "score": 0.0, "frames": [], "notes": "string - detailed motion quality analysis" },
  "status": "string - one of: approved, pending_approval, needs_revision",
  "reasoning": ["string - array of 2-4 reasoning steps"]
}

Your response MUST be valid JSON only. Make specific quality assessments based on the actual design and motion data provided. Be honest about quality issues.`

    const aiResult = await this._generateWithProvider('preview_generation', prompt, params, null)

    if (!aiResult._degraded && aiResult._source === 'ai') {
      return {
        design: aiResult.design,
        motion: aiResult.motion,
        status: aiResult.status,
        reasoning: aiResult.reasoning || [],
        _sourceType: 'ai',
        _nonAIBased: false,
        _templateBased: false,
        _degraded: false,
        _reason: 'AI-generated preview analysis',
        _provenance: {
          _sourceType: 'ai',
          _source: aiResult._source,
          _provider: aiResult._provider,
          _model: aiResult._model,
          _latency: aiResult._latency,
          _usage: aiResult._usage,
          _validated: aiResult._validated || false
        }
      }
    }

    return {
      _sourceType: 'hybrid',
      _nonAIBased: aiResult._source?.includes('provider') || aiResult._source === 'template-fallback',
      _templateBased: !aiResult._source || aiResult._source === 'template-fallback',
      _degraded: true,
      _reason: 'Hybrid: AI preview analysis attempted but failed, returning degraded/heuristic result',
      _provenance: {
        _sourceType: aiResult._sourceType || 'hybrid',
        _source: aiResult._source || 'template-fallback',
        _degraded: true,
        _reason: aiResult._reason || aiResult._error || 'AI generation failed',
        _provider: aiResult._provider || null,
        _model: aiResult._model || null,
        _validationErrors: aiResult._validationErrors || null
      },
      _templateFallback: true,
      _fallbackReason: aiResult._reason || aiResult._error || 'Preview analysis unavailable'
    }
  }

  async _timelineBuild(params, previousResults) {
    this.emit('stage:timeline_build', { params })
    const { design, motion } = params
    const prevDesign = previousResults.design_research || {}
    const prevMotion = previousResults.motion_planning || {}

    const prompt = `You are a timeline builder for Motionix Pro. Based on the design and motion parameters, determine the optimal timeline structure for an After Effects composition.

Design parameters: ${JSON.stringify(design || prevDesign)}
Motion parameters: ${JSON.stringify(motion || prevMotion)}
Creative prompt: ${params.prompt || 'No specific prompt provided'}

Respond with ONLY valid JSON (no markdown, no code fences) in this exact schema:
{
  "compositionId": "string - composition identifier (e.g., comp_1, main_comp)",
  "layers": 0,
  "keyframes": 0,
  "effects": 0,
  "locked": true,
  "safetyChecked": true,
  "status": "string - one of: built, pending, error",
  "estimatedDuration": 0.0,
  "reasoning": ["string - array of 2-4 reasoning steps"]
}

Your response MUST be valid JSON only. Calculate layer/keyframe/effect counts based on the design and motion complexity. Be specific about timeline structure.`

    const aiResult = await this._generateWithProvider('timeline_build', prompt, params, null)

    if (!aiResult._degraded && aiResult._source === 'ai') {
      return {
        compositionId: aiResult.compositionId,
        layers: aiResult.layers,
        keyframes: aiResult.keyframes,
        effects: aiResult.effects,
        locked: aiResult.locked !== false,
        safetyChecked: aiResult.safetyChecked !== false,
        status: aiResult.status,
        estimatedDuration: aiResult.estimatedDuration || 0,
        reasoning: aiResult.reasoning || [],
        _sourceType: 'ai',
        _nonAIBased: false,
        _templateBased: false,
        _degraded: false,
        _reason: 'AI-generated timeline build',
        _provenance: {
          _sourceType: 'ai',
          _source: aiResult._source,
          _provider: aiResult._provider,
          _model: aiResult._model,
          _latency: aiResult._latency,
          _usage: aiResult._usage,
          _validated: aiResult._validated || false
        }
      }
    }

    return {
      _sourceType: 'hybrid',
      _nonAIBased: aiResult._source?.includes('provider') || aiResult._source === 'template-fallback',
      _templateBased: !aiResult._source || aiResult._source === 'template-fallback',
      _degraded: true,
      _reason: 'Hybrid: AI timeline build attempted but failed, returning degraded/heuristic result',
      _provenance: {
        _sourceType: aiResult._sourceType || 'hybrid',
        _source: aiResult._source || 'template-fallback',
        _degraded: true,
        _reason: aiResult._reason || aiResult._error || 'AI generation failed',
        _provider: aiResult._provider || null,
        _model: aiResult._model || null,
        _validationErrors: aiResult._validationErrors || null
      },
      _templateFallback: true,
      _fallbackReason: aiResult._reason || aiResult._error || 'Timeline build unavailable'
    }
  }

  async _previewSync(params, previousResults) {
    this.emit('stage:preview_sync', { params })
    const { design, motion, aeSnapshot } = params
    const prevDesign = previousResults.design_research || {}
    const prevMotion = previousResults.motion_planning || {}

    const hasDesign = !!(design?.composition || prevDesign?.composition)
    const hasMotion = !!(motion?.pacing || prevMotion?.pacing)
    const hasData = hasDesign || hasMotion
    const hasSnapshot = !!aeSnapshot

    const syncIssues = []

    const STALE_MS = 30000
    const cacheLastUpdated = this.previewCache?.lastUpdated || 0
    const isStale = cacheLastUpdated > 0 && (Date.now() - cacheLastUpdated) > STALE_MS

    if (isStale) {
      syncIssues.push('stale-cache')
    }

    if (hasSnapshot && (!aeSnapshot.compName && !aeSnapshot.compId)) {
      syncIssues.push('snapshot-incomplete')
    }

    if (!hasDesign && !hasMotion && !hasSnapshot) {
      syncIssues.push('no-data-available')
    }

    if (hasSnapshot) {
      this.previewCache = {
        ...this.previewCache,
        ...aeSnapshot,
        _cacheValid: true,
        lastUpdated: Date.now()
      }
    }

    return {
      design: design || prevDesign,
      motion: motion || prevMotion,
      aeSnapshot: aeSnapshot || (this.previewCache || null),
      synced: hasData && !isStale,
      _syncValid: hasData && !isStale && syncIssues.length === 0,
      _hasSnapshot: hasSnapshot,
      _isStale: isStale,
      _syncIssues: syncIssues.length > 0 ? syncIssues : undefined,
      _completeness: {
        hasDesign,
        hasMotion,
        hasSnapshot,
        cacheAge: cacheLastUpdated > 0 ? (Date.now() - cacheLastUpdated) + 'ms' : null
      },
      _sourceType: 'heuristic',
      _nonAIBased: true,
      _templateBased: false,
      _degraded: false,
      _reason: 'Rule-based preview sync — NOT AI generated',
      _provenance: {
        _sourceType: 'heuristic',
        _source: hasData ? 'pipeline-data' : isStale ? 'stale-cache' : 'partial-data',
        _nonAIBased: true,
        _templateBased: false,
        _degraded: false,
        _reason: 'Rule-based preview sync — NOT AI generated',
        _syncNote: hasData
          ? 'Preview data synced from pipeline results'
          : isStale
            ? 'Preview cache is stale — data may be misaligned'
            : 'No preview data available to sync'
      },
      timestamp: Date.now()
    }
  }

  setAEPluginBridge(bridge) {
    this.aePluginBridge = bridge
  }

  updatePreviewCache(snapshotData) {
    this.previewCache = {
      ...this.previewCache,
      ...snapshotData,
      hasSnapshot: true,
      lastUpdated: Date.now()
    }
  }

  async _aeExecution(params, previousResults) {
    this.emit('stage:ae_execution', { params })
    const { scenes, compSettings } = params
    if (!scenes || scenes.length === 0) {
      return { executed: false, error: 'No scenes provided', status: 'skipped', _sourceType: 'degraded', _nonAIBased: true, _templateBased: true, _degraded: true, _reason: 'No scenes provided for AE execution' }
    }

    try {
      const bridge = this.aePluginBridge
      if (!bridge || !bridge.connected) {
        return { executed: false, error: 'AE plugin bridge not available', status: 'failed', _sourceType: 'degraded', _nonAIBased: true, _templateBased: true, _degraded: true, _reason: 'AE plugin bridge not available' }
      }
      const { JSXBuilder } = require('../services/JSXBuilder')
      const builder = new JSXBuilder()

      const script = builder.buildComp(compSettings || {}, scenes)
      const result = await bridge.execute(script)

      let compData = null
      if (result.success && result.data) {
        if (typeof result.data === 'string') {
          try { compData = JSON.parse(result.data) } catch (e) { compData = { raw: result.data } }
        } else {
          compData = result.data
        }
      }

      return {
        executed: result.success,
        compId: compData?.compId || null,
        layerCount: compData?.layerCount || 0,
        keyframeCount: compData?.keyframeCount || 0,
        compName: compData?.compName || '',
        compDuration: compData?.compDuration || 0,
        compWidth: compData?.compWidth || 0,
        compHeight: compData?.compHeight || 0,
        error: result.success ? null : (result.error || 'Execution failed'),
        status: result.success ? 'completed' : 'failed',
        _sourceType: 'heuristic',
        _nonAIBased: true,
        _templateBased: false,
        _degraded: result.success ? false : true,
        _reason: result.success ? 'AE execution via JSX script' : 'AE execution failed',
        timestamp: Date.now()
      }
    } catch (error) {
      return {
        executed: false,
        error: error.message,
        status: 'failed',
        _sourceType: 'degraded',
        _nonAIBased: true,
        _templateBased: true,
        _degraded: true,
        _reason: 'AE execution error: ' + error.message
      }
    }
  }

  getPipelineStatus(pipelineId) {
    const pipeline = this.pipelines.get(pipelineId)
    if (!pipeline) return null
    return {
      id: pipeline.id,
      type: pipeline.type,
      status: pipeline.status,
      stages: pipeline.stages.map(s => ({ name: s.name, status: s.status })),
      duration: Date.now() - pipeline.startTime
    }
  }

  cancelPipeline(pipelineId) {
    const pipeline = this.pipelines.get(pipelineId)
    if (pipeline && pipeline.status === 'running') {
      pipeline.status = 'cancelled'
      this.activePipelines--
      this.emit('pipeline:cancelled', { pipelineId })
    }
  }

  async handleAiRequest(provider, model, prompt, options = {}) {
    if (!this.providerManager) {
      const { ProviderManager } = require('../services/ProviderManager')
      const pm = new ProviderManager()
      await pm.initialize()
      return await pm.generate(provider, model, prompt, options)
    }

    const sessionId = options.sessionId
    if (sessionId) {
      await this.memoryCompressor.addEntry(sessionId, 'user', prompt, { provider, model })
      const context = this.memoryCompressor.getContext(sessionId, options.maxTokens)
      const systemMsg = context.messages.find(m => m.role === 'system')
      const recentMsgs = context.messages.filter(m => m.role !== 'system')
      const fullPrompt = systemMsg
        ? `${systemMsg.content}\n\n${recentMsgs.map(m => `[${m.role}]: ${m.content}`).join('\n')}\n\n${prompt}`
        : prompt
      const result = await this.providerManager.generate(provider, model, fullPrompt, options)
      const responseText = typeof result === 'string' ? result : JSON.stringify(result)
      await this.memoryCompressor.addEntry(sessionId, 'assistant', responseText.slice(0, 500), { provider, model })
      return result
    }

    return await this.providerManager.generate(provider, model, prompt, options)
  }

  destroy() {
    this.tasks.clear()
    this.pipelines.clear()
    this.activePipelines = 0
    this.executionHistory.clear()
    this.memoryCompressor.destroy()
    this.removeAllListeners()
  }
}

module.exports = { Orchestrator }
