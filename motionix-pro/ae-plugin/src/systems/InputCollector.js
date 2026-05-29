export class InputCollector {
  constructor(plugin) {
    this.plugin = plugin
    this.inputs = {
      prompt: '',
      references: [],
      images: [],
      urls: [],
      styles: {},
      permissions: {},
      cinematic: {},
      advanced: {}
    }
  }

  async initialize() {
    this.ae = this.plugin.ae
  }

  async collect(params) {
    this.inputs = { ...this.inputs, ...params }
    await this._validateInputs()
    await this._analyzeIntent()
    return this.inputs
  }

  async validate(design) {
    const issues = []
    if (!this.inputs.prompt && this.inputs.references.length === 0) {
      issues.push('No prompt or references provided')
    }
    if (design?.confidence < 0.3) {
      issues.push('Low confidence in design direction, consider adding more references')
    }
    if (issues.length > 0) {
      await this.plugin.host.dispatchToFrontend('VALIDATION_ISSUES', { issues })
    }
    return issues
  }

  async _validateInputs() {
    const { references, images } = this.inputs
    const validRefs = references.filter(r => r.type && r.url)
    const validImages = images.filter(i => ['png', 'jpg', 'webp', 'svg'].includes(i.format?.toLowerCase()))
    this.inputs.references = validRefs
    this.inputs.images = validImages
  }

  async _analyzeIntent() {
    const { prompt } = this.inputs
    const intent = {
      isExactRecreation: /exact|same|recreate|match/i.test(prompt),
      isInspiredVariation: /inspired|variation|based on|similar/i.test(prompt),
      isFullyOriginal: /unique|original|creative freedom|ai decide/i.test(prompt),
      hasCinematicIntent: /cinematic|film|movie|trailer|dramatic/i.test(prompt),
      hasMotionIntent: /motion|animate|move|transition|kinetic/i.test(prompt)
    }
    this.inputs.intent = intent
  }

  destroy() {
    this.inputs = null
  }
}