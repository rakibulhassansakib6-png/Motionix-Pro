class PromptContextAssembler {
  constructor() {
    this.contextSources = new Map()
    this.defaultConfig = {
      maxSourceTokens: 2000,
      maxHistoryTokens: 4000,
      maxReferenceTokens: 3000,
      systemPromptTokens: 500,
      maxTotalTokens: 12000
    }
  }

  async assemble(params) {
    const { taskType, prompt, references, styleProfile, conversationHistory, systemPrompt, config } = params
    const cfg = { ...this.defaultConfig, ...config }
    const assembled = {
      system: '',
      context: [],
      references: [],
      instructions: '',
      userPrompt: '',
      totalTokens: 0
    }

    if (systemPrompt) {
      assembled.system = systemPrompt
      assembled.totalTokens += this._estimateTokens(systemPrompt)
    } else {
      assembled.system = this._getDefaultSystemPrompt(taskType)
      assembled.totalTokens += this._estimateTokens(assembled.system)
    }

    if (conversationHistory && conversationHistory.length > 0) {
      const history = this._trimHistory(conversationHistory, cfg.maxHistoryTokens)
      assembled.context = history
      assembled.totalTokens += history.reduce((sum, h) => sum + (h.tokens || this._estimateTokens(h.content)), 0)
    }

    if (references && references.length > 0) {
      const refs = this._processReferences(references, cfg.maxReferenceTokens)
      assembled.references = refs
      assembled.totalTokens += refs.reduce((sum, r) => sum + (r.tokens || this._estimateTokens(r.description || '')), 0)
    }

    const instructionParts = []
    instructionParts.push(this._getTaskInstruction(taskType))
    if (styleProfile) {
      instructionParts.push(this._getStyleInstruction(styleProfile))
    }
    assembled.instructions = instructionParts.join('\n')
    assembled.totalTokens += this._estimateTokens(assembled.instructions)

    assembled.userPrompt = prompt || ''
    assembled.totalTokens += this._estimateTokens(assembled.userPrompt)

    return assembled
  }

  async assembleStreaming(params) {
    const assembled = await this.assemble(params)
    return {
      system: assembled.system,
      instructions: assembled.instructions,
      userPrompt: assembled.userPrompt,
      totalTokens: assembled.totalTokens,
      messages: this._buildMessages(assembled)
    }
  }

  _buildMessages(assembled) {
    const messages = []
    if (assembled.system) {
      messages.push({ role: 'system', content: assembled.system })
    }
    for (const ctx of assembled.context) {
      messages.push({ role: ctx.role, content: ctx.content })
    }
    if (assembled.references.length > 0) {
      const refContent = assembled.references.map(r => r.description).join('\n')
      messages.push({ role: 'system', content: `Reference context:\n${refContent}` })
    }
    const combinedPrompt = [assembled.instructions, assembled.userPrompt].filter(Boolean).join('\n\n')
    messages.push({ role: 'user', content: combinedPrompt })
    return messages
  }

  _getDefaultSystemPrompt(taskType) {
    const prompts = {
      'creative-reasoning': 'You are a creative director specializing in motion design and visual storytelling. Analyze creatively and provide innovative solutions.',
      'style-analysis': 'You are a visual style analyst. Identify and describe design styles, trends, and visual languages with precision.',
      'prompt-generation': 'You are a prompt engineering specialist. Generate clear, structured prompts for creative AI workflows.',
      'concept-expansion': 'You are a visual concept developer. Expand creative concepts into detailed visual directions.',
      'motion-analysis': 'You are a motion design analyst. Analyze and describe animation patterns, motion languages, and kinetic design.',
      'brief-generation': 'You are a creative brief specialist. Generate comprehensive creative briefs from project requirements.',
      'reference-fusion': 'You are a reference fusion expert. Synthesize multiple references into coherent creative direction.',
      'creative-direction': 'You are a creative director. Provide strategic creative direction and artistic guidance.',
      'default': 'You are an AI creative assistant for motion design and visual effects.'
    }
    return prompts[taskType] || prompts['default']
  }

  _getTaskInstruction(taskType) {
    const instructions = {
      'creative-reasoning': 'Analyze the following creative request and provide detailed creative reasoning. Consider visual style, motion language, composition, and narrative impact.',
      'style-analysis': 'Analyze the visual style described below. Identify design patterns, color strategies, typography choices, and overall aesthetic direction.',
      'prompt-generation': 'Generate optimized prompts for the following creative task. Structure prompts for clarity, specificity, and creative quality.',
      'concept-expansion': 'Expand the following concept into a detailed visual direction. Include color palette, composition, typography, and motion considerations.',
      'motion-analysis': 'Analyze the motion patterns described. Identify timing, easing, sequencing, and animation language characteristics.',
      'brief-generation': 'Generate a comprehensive creative brief based on the following project requirements.',
      'reference-fusion': 'Synthesize the following references into a coherent creative direction. Identify common themes, unique elements, and creative opportunities.',
      'creative-direction': 'Provide strategic creative direction. Consider audience, brand, platform, and artistic goals.',
      'default': 'Process the following creative request with attention to visual and motion design quality.'
    }
    return instructions[taskType] || instructions['default']
  }

  _getStyleInstruction(styleProfile) {
    const parts = []
    if (styleProfile.visualKeywords && styleProfile.visualKeywords.length > 0) {
      parts.push(`Visual direction: ${styleProfile.visualKeywords.join(', ')}`)
    }
    if (styleProfile.motionKeywords && styleProfile.motionKeywords.length > 0) {
      parts.push(`Motion language: ${styleProfile.motionKeywords.join(', ')}`)
    }
    if (styleProfile.colorMood) parts.push(`Color mood: ${styleProfile.colorMood}`)
    if (styleProfile.compositionStyle) parts.push(`Composition: ${styleProfile.compositionStyle}`)
    if (styleProfile.industry) parts.push(`Industry context: ${styleProfile.industry}`)
    return parts.length > 0 ? `Style context:\n${parts.join('\n')}` : ''
  }

  _trimHistory(history, maxTokens) {
    let total = 0
    const trimmed = []
    for (let i = history.length - 1; i >= 0; i--) {
      const entry = history[i]
      const tokens = entry.tokens || this._estimateTokens(entry.content)
      if (total + tokens > maxTokens) break
      trimmed.unshift(entry)
      total += tokens
    }
    return trimmed
  }

  _processReferences(references, maxTokens) {
    let total = 0
    const processed = []
    for (const ref of references) {
      const description = ref.description || ref.caption || ref.title || ''
      const tokens = this._estimateTokens(description)
      if (total + tokens > maxTokens) break
      processed.push({
        id: ref.id,
        type: ref.type || 'unknown',
        source: ref.source || 'unknown',
        description: description.slice(0, 500),
        tokens
      })
      total += tokens
    }
    return processed
  }

  _estimateTokens(text) {
    if (!text) return 0
    return Math.ceil(text.length / 4)
  }

  getAssembledSize(assembled) {
    return {
      systemTokens: this._estimateTokens(assembled.system),
      contextTokens: assembled.context.reduce((s, h) => s + (h.tokens || this._estimateTokens(h.content)), 0),
      referenceTokens: assembled.references.reduce((s, r) => s + (r.tokens || 0), 0),
      instructionTokens: this._estimateTokens(assembled.instructions),
      userTokens: this._estimateTokens(assembled.userPrompt),
      totalTokens: assembled.totalTokens
    }
  }

  destroy() {
    this.contextSources.clear()
  }
}

module.exports = { PromptContextAssembler }
