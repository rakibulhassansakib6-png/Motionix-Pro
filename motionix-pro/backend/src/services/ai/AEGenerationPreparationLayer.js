class AEGenerationPreparationLayer {
  constructor() {
    this.preparations = new Map()
    this.templates = new Map()
    this._registerTemplates()
  }

  _registerTemplates() {
    this.registerTemplate('motion-title', {
      type: 'title-sequence',
      compSettings: { width: 1920, height: 1080, frameRate: 30, duration: 5 },
      layers: [
        { type: 'text', name: 'Title', properties: { text: '', position: [960, 540], fontSize: 72, fontFamily: 'Arial' } },
        { type: 'solid', name: 'Background', properties: { color: '#000000', width: 1920, height: 1080 } }
      ],
      keyframes: {
        'Title': [
          { time: 0, property: 'opacity', value: 0 },
          { time: 0.5, property: 'opacity', value: 100, easing: 'ease-out' }
        ]
      },
      effects: []
    })
    this.registerTemplate('logo-reveal', {
      type: 'logo-animation',
      compSettings: { width: 1920, height: 1080, frameRate: 30, duration: 3 },
      layers: [
        { type: 'shape', name: 'Logo', properties: { path: '', position: [960, 540], scale: 100 } },
        { type: 'solid', name: 'Background', properties: { color: '#FFFFFF', width: 1920, height: 1080 } }
      ],
      keyframes: {
        'Logo': [
          { time: 0, property: 'scale', value: 0 },
          { time: 1, property: 'scale', value: 100, easing: 'ease-out-back' },
          { time: 2, property: 'opacity', value: 100 }
        ]
      },
      effects: []
    })
    this.registerTemplate('text-reveal', {
      type: 'text-animation',
      compSettings: { width: 1920, height: 1080, frameRate: 30, duration: 4 },
      layers: [
        { type: 'text', name: 'Text Line', properties: { text: '', position: [960, 540], fontSize: 48 } },
        { type: 'adjustment', name: 'Reveal', properties: { effect: 'linear-wipe', transitionComplete: 100 } }
      ],
      keyframes: {
        'Reveal': [
          { time: 0, property: 'transitionProgress', value: 0 },
          { time: 1, property: 'transitionProgress', value: 100, easing: 'ease-in-out' }
        ]
      },
      effects: [{ type: 'linear-wipe', angle: 0, feather: 25 }]
    })
  }

  prepare(params) {
    const preparationId = 'ae_prep_' + Date.now()
    const template = params.template
      ? this.templates.get(params.template)
      : this._selectTemplate(params)
    if (!template) throw new Error('No suitable AE template for generation')

    const composition = this._buildComposition(template, params)
    const assets = this._prepareAssets(params)
    const keyframes = this._adaptKeyframes(template, params)
    const expressions = this._generateExpressions(params)
    const renderSettings = this._prepareRenderSettings(params)
    const validation = this._validateGeneration(composition, assets, keyframes)

    const preparation = {
      id: preparationId,
      template: template.type,
      composition,
      assets,
      keyframes,
      expressions,
      renderSettings,
      validation,
      status: validation.valid ? 'ready' : 'needs-review',
      metadata: {
        generatedAt: Date.now(),
        templateName: params.template || template.type,
        layerCount: composition.layers.length,
        keyframeCount: Object.values(keyframes).flat().length,
        hasMissingAssets: assets.some(a => a.status === 'missing')
      }
    }

    this.preparations.set(preparationId, preparation)
    return preparation
  }

  prepareBatch(paramsArray) {
    return paramsArray.map(params => this.prepare(params))
  }

  _selectTemplate(params) {
    const type = params.type || 'motion-title'
    const prompt = (params.prompt || params.description || '').toLowerCase()
    if (/logo|brand|identity/i.test(prompt)) return this.templates.get('logo-reveal')
    if (/text|type|typography|title|heading/i.test(prompt)) return this.templates.get('text-reveal')
    return this.templates.get(type) || this.templates.get('motion-title')
  }

  _buildComposition(template, params) {
    const comp = { ...template.compSettings }
    if (params.duration) comp.duration = params.duration
    if (params.resolution) {
      const [w, h] = params.resolution.split('x').map(Number)
      if (w && h) { comp.width = w; comp.height = h }
    }
    if (params.frameRate) comp.frameRate = params.frameRate
    return {
      width: comp.width,
      height: comp.height,
      frameRate: comp.frameRate,
      duration: comp.duration,
      layers: template.layers.map(l => ({ ...l }))
    }
  }

  _prepareAssets(params) {
    const assets = []
    if (params.logo) assets.push({ type: 'image', source: params.logo, name: 'Logo', status: 'provided' })
    if (params.fontFamily) assets.push({ type: 'font', name: params.fontFamily, status: 'system' })
    if (params.images) {
      for (const img of params.images) {
        assets.push({ type: 'image', source: img, name: 'Image_' + assets.length, status: 'provided' })
      }
    }
    if (assets.length === 0) {
      assets.push({ type: 'placeholder', name: 'Placeholder', status: 'generated' })
    }
    return assets
  }

  _adaptKeyframes(template, params) {
    const keyframes = {}
    for (const [layerName, kfs] of Object.entries(template.keyframes)) {
      keyframes[layerName] = kfs.map(kf => ({
        ...kf,
        time: params.timeScale ? kf.time * params.timeScale : kf.time
      }))
    }
    if (params.motionProfile) {
      for (const [, kfs] of Object.entries(keyframes)) {
        for (const kf of kfs) {
          if (params.motionProfile.easing) {
            kf.easing = params.motionProfile.easing
          }
        }
      }
    }
    return keyframes
  }

  _generateExpressions(params) {
    const expressions = []
    if (params.wiggle) {
      expressions.push({ target: 'position', expression: 'wiggle(' + params.wiggle.freq + ',' + params.wiggle.amp + ')' })
    }
    if (params.loop) {
      expressions.push({ target: 'timeRemap', expression: 'loopOut("cycle")' })
    }
    if (params.bounce) {
      expressions.push({ target: 'scale', expression: 's = Math.sin(time * ' + params.bounce.speed + ') * ' + params.bounce.intensity + ' + 100; [s, s]' })
    }
    return expressions
  }

  _prepareRenderSettings(params) {
    return {
      outputModule: params.outputFormat || 'QuickTime',
      outputFile: params.outputFile || 'output.mov',
      codec: params.codec || 'ProRes 4444',
      includeAlpha: params.includeAlpha !== false,
      resolution: (params.resolution || '1920x1080'),
      quality: params.quality || 'best',
      multiprocessing: params.multiprocessing !== false
    }
  }

  _validateGeneration(composition, assets, keyframes) {
    const issues = []
    if (composition.duration <= 0) issues.push({ type: 'error', message: 'Invalid composition duration' })
    if (assets.some(a => a.status === 'missing')) issues.push({ type: 'warning', message: 'Missing assets will use placeholders' })
    if (Object.keys(keyframes).length === 0) issues.push({ type: 'warning', message: 'No keyframes defined' })
    const totalKeyframes = Object.values(keyframes).flat().length
    return {
      valid: issues.filter(i => i.type === 'error').length === 0,
      issues,
      stats: {
        layerCount: composition.layers.length,
        assetCount: assets.length,
        keyframeCount: totalKeyframes,
        expressionCount: 0
      }
    }
  }

  registerTemplate(name, template) {
    this.templates.set(name, { ...template, registeredAt: Date.now() })
  }

  getPreparation(preparationId) {
    return this.preparations.get(preparationId) || null
  }

  getTemplate(name) {
    return this.templates.get(name) || null
  }

  getTemplates() {
    const result = {}
    for (const [name, tmpl] of this.templates) {
      result[name] = { type: tmpl.type, layerCount: tmpl.layers.length, duration: tmpl.compSettings.duration }
    }
    return result
  }

  destroy() {
    this.preparations.clear()
    this.templates.clear()
  }
}

module.exports = { AEGenerationPreparationLayer }
