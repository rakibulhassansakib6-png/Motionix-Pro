export class PreviewPipeline {
  constructor(plugin) {
    this.plugin = plugin
    this.stages = new Map()
    this.currentStage = null
  }

  async initialize() {
    this._registerStages()
  }

  _registerStages() {
    this.stages.set('design', {
      name: 'Design Preview',
      generate: (ctx) => this._generateDesignPreview(ctx),
      validate: (preview) => this._validateDesign(preview),
      weight: 'lightweight'
    })
    this.stages.set('motion', {
      name: 'Motion Preview',
      generate: (ctx) => this._generateMotionPreview(ctx),
      validate: (preview) => this._validateMotion(preview),
      weight: 'medium'
    })
    this.stages.set('final', {
      name: 'Final Timeline Build',
      generate: (ctx) => this._buildFinalTimeline(ctx),
      validate: (preview) => this._validateFinal(preview),
      weight: 'heavy'
    })
  }

  async generate(params) {
    const { design, motion } = params
    const results = {
      stages: [],
      approved: false,
      feedback: []
    }

    for (const [stageName, stage] of this.stages) {
      if (stage.weight === 'heavy' && !results.approved) break
      this.currentStage = stageName
      const preview = await stage.generate({ design, motion, results })
      preview.score = stage.validate(preview)
      preview.approved = preview.score >= 0.7
      results.stages.push({ name: stageName, ...preview })
      if (stageName === 'design' && preview.approved) {
        results.approved = true
        const safety = await this.validateSafety(design, motion)
        results.safetyValidation = safety
      }
    }
    return results
  }

  async _generateDesignPreview(ctx) {
    const { design } = ctx
    const ae = this.plugin.ae
    return {
      type: 'static-storyboard',
      frames: await ae.renderPreview({ design, quality: 'thumbnail' }),
      composition: design.composition,
      color: design.color,
      typography: design.typography,
      resolution: '720p',
      duration: 0
    }
  }

  async _generateMotionPreview(ctx) {
    const { design, motion } = ctx
    const ae = this.plugin.ae
    const preview = await ae.renderAnimation({
      design,
      motion: this.plugin.getSystem('motion').generatePreviewMotion(motion),
      quality: 'proxy',
      fps: 15
    })
    return {
      type: 'motion-preview',
      frames: preview.frames,
      timing: motion.timing,
      pacing: motion.pacing,
      resolution: 'proxy',
      duration: motion.timing?.sceneDuration || 4
    }
  }

  async _buildFinalTimeline(ctx) {
    return {
      type: 'final-build',
      status: 'pending-approval',
      requiresUserApproval: true
    }
  }

  _validateDesign(preview) {
    let score = 0
    if (preview.composition?.visualBalance > 0.7) score += 0.3
    if (preview.typography?.readability > 0.7) score += 0.3
    if (preview.color?.harmony) score += 0.2
    if (preview.frames?.length > 0) score += 0.2
    return score
  }

  _validateMotion(preview) {
    let score = 0
    if (preview.timing?.sceneDuration > 0) score += 0.3
    if (preview.pacing?.energy) score += 0.3
    if (preview.frames?.length > 0) score += 0.4
    return score
  }

  _validateFinal(preview) {
    return preview.status === 'pending-approval' ? 0.9 : 0
  }

  async validateSafety(design, motion) {
    const validator = this.plugin.getSystem('safety')
    if (!validator) return { passed: true, checks: [], message: 'No safety validator' }
    return await validator.validateAll(design, motion)
  }

  async approve(stageName) {
    const stage = this.stages.get(stageName)
    if (!stage) throw new Error(`Unknown stage: ${stageName}`)
    return { stage: stageName, approved: true, nextStage: this._getNextStage(stageName) }
  }

  _getNextStage(current) {
    const stages = Array.from(this.stages.keys())
    const index = stages.indexOf(current)
    return index < stages.length - 1 ? stages[index + 1] : null
  }

  async regenerate(stageName, feedback) {
    const stage = this.stages.get(stageName)
    if (!stage) throw new Error(`Unknown stage: ${stageName}`)
    this.plugin.host.dispatchToFrontend('REGENERATE_STAGE', { stage: stageName, feedback })
    return { stage: stageName, regenerated: true, feedback }
  }

  destroy() {
    this.stages.clear()
    this.currentStage = null
  }
}