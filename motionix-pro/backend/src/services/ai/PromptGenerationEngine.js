class PromptGenerationEngine {
  constructor() {
    this.generationSessions = new Map()
    this.promptTemplates = new Map()
    this.defaultConfig = {
      maxPromptLength: 4000,
      includeSystemPrompt: true,
      includeInstructions: true,
      temperature: 0.7
    }
  }

  initialize() {
    this._registerDefaultTemplates()
  }

  async generate(taskType, params, config = {}) {
    const cfg = { ...this.defaultConfig, ...config }
    const template = this.promptTemplates.get(taskType)
    if (template) {
      return this._applyTemplate(template, params, cfg)
    }
    return this._generateGeneric(taskType, params, cfg)
  }

  async generateSystemPrompt(taskType, context = {}) {
    const base = this._getSystemRole(taskType)
    const expertise = this._getExpertise(taskType)
    const constraints = this._formatConstraints(context)
    return [base, expertise, constraints].filter(Boolean).join('\n')
  }

  async generateUserPrompt(taskType, params) {
    const sections = []
    sections.push(this._formatSection('Task', this._getTaskDescription(taskType, params)))
    if (params.description) sections.push(this._formatSection('Description', params.description))
    if (params.references && params.references.length > 0) {
      sections.push(this._formatSection('References', params.references.map((r, i) => `[Ref ${i + 1}] ${r.title || r.caption || r.url || ''}`).join('\n')))
    }
    if (params.styleProfile) sections.push(this._formatSection('Style Direction', this._formatStyleProfile(params.styleProfile)))
    if (params.constraints && params.constraints.length > 0) {
      sections.push(this._formatSection('Constraints', params.constraints.join('\n')))
    }
    if (params.outputFormat) sections.push(this._formatSection('Output Format', params.outputFormat))
    return sections.join('\n\n')
  }

  async generateStructured(taskType, params, config = {}) {
    const systemPrompt = await this.generateSystemPrompt(taskType, config)
    const userPrompt = await this.generateUserPrompt(taskType, params)
    const fullPrompt = config.includeSystemPrompt !== false
      ? `${systemPrompt}\n\n${userPrompt}`
      : userPrompt
    return {
      system: systemPrompt,
      user: userPrompt,
      full: fullPrompt,
      tokenEstimate: Math.ceil(fullPrompt.length / 4),
      taskType,
      metadata: { generatedAt: Date.now() }
    }
  }

  _registerDefaultTemplates() {
    this.registerTemplate('style-analysis', {
      system: 'You are a professional visual style analyst. Analyze design styles with precision and provide structured analysis.',
      structure: [
        { key: 'style-overview', prompt: 'Provide a brief overview of the dominant visual style.' },
        { key: 'color-palette', prompt: 'Analyze the color strategy and palette choices.' },
        { key: 'typography', prompt: 'Describe typography choices and hierarchy.' },
        { key: 'composition', prompt: 'Analyze the composition and layout approach.' },
        { key: 'motion-language', prompt: 'Describe the motion language and animation patterns.' },
        { key: 'creative-direction', prompt: 'Suggest creative direction and style recommendations.' }
      ]
    })
    this.registerTemplate('creative-brief', {
      system: 'You are a creative director generating comprehensive creative briefs.',
      structure: [
        { key: 'project-overview', prompt: 'Define the project scope and objectives.' },
        { key: 'creative-vision', prompt: 'Describe the creative vision and artistic direction.' },
        { key: 'visual-direction', prompt: 'Outline the visual direction including color, typography, and composition.' },
        { key: 'motion-direction', prompt: 'Describe the motion language and animation approach.' },
        { key: 'technical-requirements', prompt: 'List technical requirements and constraints.' },
        { key: 'success-criteria', prompt: 'Define success criteria and quality benchmarks.' }
      ]
    })
    this.registerTemplate('concept-expansion', {
      system: 'You are a visual concept developer. Expand creative concepts into detailed visual directions.',
      structure: [
        { key: 'core-concept', prompt: 'State the core creative concept.' },
        { key: 'visual-development', prompt: 'Develop the visual language and aesthetic direction.' },
        { key: 'motion-development', prompt: 'Develop the motion language and animation approach.' },
        { key: 'variations', prompt: 'Provide 2-3 creative variations on the concept.' },
        { key: 'implementation', prompt: 'Suggest implementation approaches and technical considerations.' }
      ]
    })
    this.registerTemplate('motion-planning', {
      system: 'You are a motion design specialist. Plan detailed animation and motion graphics approaches.',
      structure: [
        { key: 'motion-overview', prompt: 'Provide an overview of the motion approach.' },
        { key: 'pacing-rhythm', prompt: 'Define the pacing, rhythm, and timing structure.' },
        { key: 'easing-strategy', prompt: 'Describe the easing strategy and motion curves.' },
        { key: 'transition-plan', prompt: 'Plan transitions between scenes or states.' },
        { key: 'layering-depth', prompt: 'Describe layering, depth, and parallax approach.' },
        { key: 'technical-notes', prompt: 'Add technical notes on implementation.' }
      ]
    })
    this.registerTemplate('reference-fusion', {
      system: 'You are a creative reference fusion specialist. Synthesize multiple references into coherent creative direction.',
      structure: [
        { key: 'common-threads', prompt: 'Identify common themes and patterns across references.' },
        { key: 'unique-elements', prompt: 'Highlight unique or standout elements from each reference.' },
        { key: 'fusion-direction', prompt: 'Propose a fused creative direction combining the best elements.' },
        { key: 'visual-synthesis', prompt: 'Describe the synthesized visual language.' },
        { key: 'motion-synthesis', prompt: 'Describe the synthesized motion approach.' }
      ]
    })
  }

  registerTemplate(name, template) {
    this.promptTemplates.set(name, template)
  }

  _applyTemplate(template, params, config) {
    const sections = template.structure.map(s => {
      const promptText = this._interpolate(s.prompt, params)
      return `### ${this._formatKey(s.key)}\n${promptText}`
    })
    const systemPrompt = config.includeSystemPrompt !== false ? template.system : ''
    const body = sections.join('\n\n')
    const fullPrompt = systemPrompt ? `${systemPrompt}\n\n${body}` : body
    return {
      system: template.system,
      sections: template.structure.map(s => s.key),
      body,
      full: fullPrompt,
      tokenEstimate: Math.ceil(fullPrompt.length / 4),
      taskType: params.taskType || 'custom'
    }
  }

  _generateGeneric(taskType, params, config) {
    return {
      system: this._getSystemRole(taskType),
      body: params.description || params.prompt || '',
      full: params.prompt || params.description || '',
      tokenEstimate: Math.ceil((params.prompt || params.description || '').length / 4),
      taskType,
      generic: true
    }
  }

  _getSystemRole(taskType) {
    const roles = {
      'style-analysis': 'You are a professional visual style analyst.',
      'creative-brief': 'You are a senior creative director.',
      'concept-expansion': 'You are a visual concept developer.',
      'motion-planning': 'You are a motion design specialist.',
      'reference-fusion': 'You are a creative reference fusion specialist.',
      'creative-direction': 'You are a strategic creative director.',
      'prompt-optimization': 'You are a prompt engineering specialist.',
      'default': 'You are a creative AI assistant for motion design.'
    }
    return roles[taskType] || roles['default']
  }

  _getExpertise(taskType) {
    const expertise = {
      'style-analysis': 'Expert in design history, visual trends, and aesthetic analysis.',
      'creative-brief': 'Expert in translating creative requirements into actionable briefs.',
      'concept-expansion': 'Expert in creative ideation and visual development.',
      'motion-planning': 'Expert in animation principles, timing, and motion design.',
      'reference-fusion': 'Expert in synthesizing creative references and inspiration.',
      'creative-direction': 'Expert in creative strategy and artistic direction.'
    }
    return expertise[taskType] || ''
  }

  _getTaskDescription(taskType, params) {
    const descriptions = {
      'style-analysis': `Analyze the visual style of the following content and provide a structured analysis.\n${params.description || ''}`,
      'creative-brief': `Generate a comprehensive creative brief based on the following project requirements.\n${params.description || ''}`,
      'concept-expansion': `Expand the following creative concept into a detailed visual direction.\n${params.description || ''}`,
      'motion-planning': `Plan the motion design approach for the following project.\n${params.description || ''}`,
      'reference-fusion': `Synthesize the following references into a coherent creative direction.\n${params.description || ''}`
    }
    return descriptions[taskType] || params.description || ''
  }

  _formatSection(title, content) {
    return `## ${title}\n${content}`
  }

  _formatStyleProfile(profile) {
    const parts = []
    if (profile.primary) parts.push(`Primary Style: ${profile.primary}`)
    if (profile.visualKeywords) parts.push(`Visual Keywords: ${profile.visualKeywords.join(', ')}`)
    if (profile.motionKeywords) parts.push(`Motion Keywords: ${profile.motionKeywords.join(', ')}`)
    if (profile.colorMood) parts.push(`Color Mood: ${profile.colorMood}`)
    if (profile.compositionStyle) parts.push(`Composition: ${profile.compositionStyle}`)
    return parts.join('\n')
  }

  _formatConstraints(context) {
    if (!context || Object.keys(context).length === 0) return ''
    const parts = []
    if (context.brandGuidelines) parts.push('Follow brand guidelines strictly')
    if (context.targetAudience) parts.push(`Target audience: ${context.targetAudience}`)
    if (context.platform) parts.push(`Platform: ${context.platform}`)
    if (context.industry) parts.push(`Industry: ${context.industry}`)
    return parts.length > 0 ? `**Constraints:**\n${parts.join('\n')}` : ''
  }

  _formatKey(key) {
    return key.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
  }

  _interpolate(template, params) {
    let result = template
    for (const [key, value] of Object.entries(params)) {
      const regex = new RegExp(`\\{${key}\\}`, 'g')
      if (typeof value === 'string') result = result.replace(regex, value)
    }
    return result
  }

  getTemplates() {
    const result = {}
    for (const [name, template] of this.promptTemplates) {
      result[name] = { system: template.system, sections: template.structure.map(s => s.key) }
    }
    return result
  }

  destroy() {
    this.generationSessions.clear()
    this.promptTemplates.clear()
  }
}

module.exports = { PromptGenerationEngine }
