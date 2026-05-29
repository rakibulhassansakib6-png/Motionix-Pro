export class EffectManager {
  constructor(plugin) {
    this.plugin = plugin
    this.detected = new Map()
    this.fallbacks = new Map()
  }

  async initialize() {
    this.ae = this.plugin.ae
    await this._scanEnvironment()
  }

  async _scanEnvironment() {
    const pluginList = await this.ae.executeScript(`
      var plugins = [];
      for (var i = 1; i <= app.effects.numEffects; i++) {
        plugins.push(app.effects.effect(i).name);
      }
      plugins.join(",");
    `)
    const available = (pluginList || '').split(',').filter(Boolean)
    const effectMap = {
      'Deep Glow': available.includes('Deep Glow'),
      'Sapphire': available.some(p => p.startsWith('Sapphire')),
      'Trapcode': available.some(p => p.startsWith('Trapcode')),
      'Optical Flares': available.includes('Optical Flares'),
      'Element 3D': available.includes('Element 3D'),
      'Particular': available.includes('Particular'),
      'Universe': available.some(p => p.startsWith('Universe')),
      'BCC': available.some(p => p.startsWith('BCC'))
    }
    for (const [name, installed] of Object.entries(effectMap)) {
      this.detected.set(name, installed)
    }
  }

  async resolve(effects) {
    const resolved = []
    for (const [effect, config] of Object.entries(effects)) {
      if (!config?.enabled) continue
      const result = await this._resolveSingleEffect(effect, config)
      resolved.push(result)
    }
    return resolved
  }

  async _resolveSingleEffect(effect, config) {
    const requirements = this._getEffectRequirements(effect)
    if (!requirements) return { effect, status: 'unknown', config }

    const available = requirements.plugins.every(p => this.detected.get(p))
    if (available) {
      return { effect, status: 'available', config, method: 'native' }
    }

    const fallback = this._getFallback(effect)
    if (fallback) {
      this.fallbacks.set(effect, fallback)
      return { effect, status: 'fallback', config: fallback, method: 'fallback', original: config }
    }

    return { effect, status: 'missing', config: null }
  }

  _getEffectRequirements(effect) {
    const requirements = {
      'glow': { plugins: ['Deep Glow'], fallback: ['native-glow'] },
      'bloom': { plugins: ['Deep Glow'], fallback: ['multi-pass-bloom'] },
      'light-sweep': { plugins: ['Sapphire', 'Universe'], fallback: ['cc-light-sweep'] },
      'particles': { plugins: ['Particular', 'Stardust'], fallback: ['native-particles'] },
      'lens-flare': { plugins: ['Optical Flares'], fallback: ['native-lens-flare'] },
      'chromatic-aberration': { plugins: [], fallback: ['native-chromatic'] },
      'cinematic-blur': { plugins: [], fallback: ['camera-lens-blur'] }
    }
    return requirements[effect]
  }

  _getFallback(effect) {
    const fallbacks = {
      'glow': { type: 'native-glow', params: { threshold: 0.3, radius: 15, intensity: 0.5 } },
      'bloom': { type: 'multi-pass-glow', params: { passes: 3, blur: 5, blend: 'add' } },
      'light-sweep': { type: 'cc-light-sweep', params: { center: [0.5, 0.5], intensity: 80 } },
      'particles': { type: 'cc-particle-world', params: { producer: [0.5, 0.5], birthRate: 2 } },
      'chromatic-aberration': { type: 'native-chromatic', params: { shift: [2, -2] } }
    }
    return fallbacks[effect]
  }

  async validateExpression(expression) {
    try {
      await this.ae.executeScript(`eval("${expression.replace(/"/g, '\\"')}")`)
      return { valid: true }
    } catch (e) {
      return { valid: false, error: e.message }
    }
  }

  async getInstalledFonts() {
    const fontList = await this.ae.executeScript(`
      var fonts = [];
      for (var i = 1; i <= app.project.fonts.length; i++) {
        fonts.push(app.project.fonts[i].name);
      }
      fonts.join(",");
    `)
    return (fontList || '').split(',').filter(Boolean)
  }

  async resolveFont(desired, available) {
    const fontMap = {
      'Neue Montreal': ['Inter', 'SF Pro', 'Helvetica Neue', 'General Sans'],
      'SF Pro': ['Inter', 'Helvetica Neue', 'SF Pro Text'],
      'Circular': ['Inter', 'Nunito', 'Proxima Nova'],
      'GT Walsheim': ['Inter', 'Outfit', 'Satoshi']
    }
    if (available.includes(desired)) return desired
    const alternatives = fontMap[desired] || ['Inter', 'Arial']
    return alternatives.find(f => available.includes(f)) || 'Arial'
  }

  destroy() {
    this.detected.clear()
    this.fallbacks.clear()
  }
}