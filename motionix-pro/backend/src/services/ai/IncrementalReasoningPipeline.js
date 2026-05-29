const EventEmitter = require('events')

class IncrementalReasoningPipeline extends EventEmitter {
  constructor() {
    super()
    this.pipelines = new Map()
  }

  createPipeline(pipelineId, config = {}) {
    const pipeline = {
      id: pipelineId,
      config: {
        maxSteps: config.maxSteps || 10,
        checkpointInterval: config.checkpointInterval || 3,
        parallelBranches: config.parallelBranches || false,
        ...config
      },
      steps: [],
      checkpoints: [],
      context: new Map(),
      status: 'created',
      createdAt: Date.now(),
      currentStep: 0,
      branches: new Map()
    }
    this.pipelines.set(pipelineId, pipeline)
    this.emit('pipeline:created', { pipelineId })
    return pipelineId
  }

  async executeStep(pipelineId, stepInput) {
    const pipeline = this._getPipeline(pipelineId)
    if (pipeline.status === 'completed' || pipeline.status === 'failed') {
      throw new Error('Pipeline already ' + pipeline.status)
    }
    pipeline.status = 'running'
    const stepNumber = pipeline.currentStep + 1
    const step = {
      id: 'step_' + pipelineId + '_' + stepNumber,
      number: stepNumber,
      input: stepInput,
      status: 'processing',
      startedAt: Date.now()
    }
    pipeline.steps.push(step)
    pipeline.currentStep = stepNumber
    this.emit('step:start', { pipelineId, step: stepNumber })
    try {
      const result = await this._processStep(pipeline, step)
      step.status = 'completed'
      step.result = result
      step.completedAt = Date.now()
      step.duration = step.completedAt - step.startedAt
      pipeline.context.set('last_result_' + stepNumber, result)
      this.emit('step:complete', { pipelineId, step: stepNumber, result })
      if (stepNumber % pipeline.config.checkpointInterval === 0) {
        this._createCheckpoint(pipeline)
      }
      if (stepInput.isFinal) {
        pipeline.status = 'completed'
        pipeline.completedAt = Date.now()
        this.emit('pipeline:complete', { pipelineId, steps: pipeline.steps.length })
      }
      return { stepNumber, result, isFinal: stepInput.isFinal || false }
    } catch (error) {
      step.status = 'failed'
      step.error = error.message
      pipeline.status = 'failed'
      this.emit('step:error', { pipelineId, step: stepNumber, error: error.message })
      throw error
    }
  }

  async executeBranch(pipelineId, branchName, steps) {
    const pipeline = this._getPipeline(pipelineId)
    if (!pipeline.config.parallelBranches) {
      throw new Error('Parallel branches not enabled for this pipeline')
    }
    const branch = {
      name: branchName,
      steps: [],
      status: 'running',
      results: []
    }
    pipeline.branches.set(branchName, branch)
    this.emit('branch:start', { pipelineId, branchName })
    for (let i = 0; i < steps.length; i++) {
      try {
        const result = await this._processStep(pipeline, { input: steps[i], number: i + 1 })
        branch.steps.push({ input: steps[i], result, status: 'completed' })
        branch.results.push(result)
      } catch (error) {
        branch.steps.push({ input: steps[i], error: error.message, status: 'failed' })
        branch.status = 'degraded'
      }
    }
    branch.status = branch.status === 'degraded' ? 'degraded' : 'completed'
    this.emit('branch:complete', { pipelineId, branchName, results: branch.results })
    return branch.results
  }

  async continuePipeline(pipelineId, stepInput) {
    return this.executeStep(pipelineId, stepInput)
  }

  getPipelineState(pipelineId) {
    const pipeline = this._getPipeline(pipelineId)
    return {
      id: pipeline.id,
      status: pipeline.status,
      currentStep: pipeline.currentStep,
      totalSteps: pipeline.steps.length,
      checkpoints: pipeline.checkpoints.length,
      hasBranches: pipeline.branches.size > 0,
      branchCount: pipeline.branches.size,
      duration: Date.now() - pipeline.createdAt,
      createdAt: pipeline.createdAt,
      lastStepResult: pipeline.context.get('last_result_' + pipeline.currentStep) || null
    }
  }

  getStepHistory(pipelineId) {
    const pipeline = this._getPipeline(pipelineId)
    return pipeline.steps.map(s => ({
      id: s.id,
      number: s.number,
      status: s.status,
      duration: s.duration || null,
      hasResult: !!s.result,
      hasError: !!s.error
    }))
  }

  getBranchResults(pipelineId, branchName) {
    const pipeline = this._getPipeline(pipelineId)
    const branch = pipeline.branches.get(branchName)
    if (!branch) return null
    return {
      name: branch.name,
      status: branch.status,
      steps: branch.steps.length,
      results: branch.results
    }
  }

  restoreFromCheckpoint(pipelineId, checkpointIndex) {
    const pipeline = this._getPipeline(pipelineId)
    if (checkpointIndex < 0 || checkpointIndex >= pipeline.checkpoints.length) {
      throw new Error('Invalid checkpoint index')
    }
    const checkpoint = pipeline.checkpoints[checkpointIndex]
    pipeline.steps = pipeline.steps.slice(0, checkpoint.stepCount)
    pipeline.currentStep = checkpoint.stepCount
    pipeline.context = new Map(Object.entries(checkpoint.context))
    pipeline.status = 'running'
    this.emit('pipeline:restored', { pipelineId, checkpoint: checkpointIndex, step: checkpoint.stepCount })
    return { restoredToStep: checkpoint.stepCount, contextSize: pipeline.context.size }
  }

  resumePipeline(pipelineId) {
    const pipeline = this._getPipeline(pipelineId)
    if (pipeline.status === 'failed') {
      pipeline.status = 'running'
      this.emit('pipeline:resumed', { pipelineId })
      return true
    }
    return false
  }

  async _processStep(pipeline, step) {
    const input = step.input || {}
    return {
      processed: true,
      input,
      timestamp: Date.now(),
      stepNumber: step.number,
      contextSize: pipeline.context.size
    }
  }

  _createCheckpoint(pipeline) {
    const checkpoint = {
      timestamp: Date.now(),
      stepCount: pipeline.currentStep,
      context: Object.fromEntries(pipeline.context)
    }
    pipeline.checkpoints.push(checkpoint)
    this.emit('checkpoint:created', { pipelineId: pipeline.id, step: pipeline.currentStep })
  }

  _getPipeline(pipelineId) {
    const pipeline = this.pipelines.get(pipelineId)
    if (!pipeline) throw new Error('Pipeline not found: ' + pipelineId)
    return pipeline
  }

  destroy() {
    this.pipelines.clear()
    this.removeAllListeners()
  }
}

module.exports = { IncrementalReasoningPipeline }
