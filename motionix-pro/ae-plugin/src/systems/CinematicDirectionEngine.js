// CinematicDirectionEngine - Maps creative intent to cinematic direction with genre-specific templates
export class CinematicDirectionEngine {
  constructor(plugin) {
    this.plugin = plugin
    this.genres = new Map()
  }

  async initialize() {
    this._registerGenreTemplates()
    return this
  }

  _registerGenreTemplates() {
    this.genres.set('cinematic', {
      pacing: { bpm: 120, rhythm: 'three-act', intensity: 0.7 },
      camera: { language: 'dramatic', movement: 'slow-push', depth: 0.7 },
      color: { grade: 'teal-orange', contrast: 0.75, saturation: 0.6 },
      motion: { style: 'weighted', easing: 'ease_in_out_circ', overshoot: 0.1 },
      transitions: { type: 'cinematic-cut', duration: 0.5 }
    })
    this.genres.set('product_reveal', {
      pacing: { bpm: 90, rhythm: 'build-release', intensity: 0.5 },
      camera: { language: 'product', movement: 'dolly-slow', depth: 0.3 },
      color: { grade: 'clean-premium', contrast: 0.6, saturation: 0.4 },
      motion: { style: 'premium-glide', easing: 'ease_out_quad', overshoot: 0.05 },
      transitions: { type: 'smooth-cross', duration: 0.8 }
    })
    this.genres.set('social_media', {
      pacing: { bpm: 140, rhythm: 'rapid-fire', intensity: 0.9 },
      camera: { language: 'dynamic', movement: 'whip-pan', depth: 0.4 },
      color: { grade: 'vibrant', contrast: 0.85, saturation: 0.9 },
      motion: { style: 'snappy', easing: 'ease_out_back', overshoot: 0.2 },
      transitions: { type: 'whip-cut', duration: 0.25 }
    })
    this.genres.set('apple_minimal', {
      pacing: { bpm: 80, rhythm: 'meditative', intensity: 0.3 },
      camera: { language: 'floating', movement: 'slow-float', depth: 0.5 },
      color: { grade: 'neutral-warm', contrast: 0.4, saturation: 0.3 },
      motion: { style: 'weightless', easing: 'sine_in_out', overshoot: 0 },
      transitions: { type: 'feathered-cross', duration: 1.2 }
    })
    this.genres.set('tech_futurism', {
      pacing: { bpm: 130, rhythm: 'glitch-pulse', intensity: 0.8 },
      camera: { language: 'digital', movement: 'tracking', depth: 0.6 },
      color: { grade: 'cyan-magenta', contrast: 0.9, saturation: 0.7 },
      motion: { style: 'mechanical', easing: 'linear', overshoot: 0 },
      transitions: { type: 'glitch-cut', duration: 0.3 }
    })
    this.genres.set('kinetic_type', {
      pacing: { bpm: 110, rhythm: 'word-beat', intensity: 0.6 },
      camera: { language: 'typographic', movement: 'static', depth: 0.1 },
      color: { grade: 'high-contrast', contrast: 0.9, saturation: 0.2 },
      motion: { style: 'typographic', easing: 'ease_out', overshoot: 0.05 },
      transitions: { type: 'type-flip', duration: 0.4 }
    })
    this.genres.set('high_energy', {
      pacing: { bpm: 160, rhythm: 'explosive', intensity: 1.0 },
      camera: { language: 'handheld', movement: 'shake-track', depth: 0.5 },
      color: { grade: 'saturated-blast', contrast: 1.0, saturation: 1.0 },
      motion: { style: 'aggressive', easing: 'ease_out', overshoot: 0.3 },
      transitions: { type: 'hard-cut', duration: 0.15 }
    })
    this.genres.set('brand_intro', {
      pacing: { bpm: 100, rhythm: 'reveal', intensity: 0.6 },
      camera: { language: 'hero', movement: 'push-reveal', depth: 0.6 },
      color: { grade: 'brand-grade', contrast: 0.7, saturation: 0.5 },
      motion: { style: 'logo-reveal', easing: 'ease_out_back', overshoot: 0.1 },
      transitions: { type: 'reveal', duration: 0.7 }
    })
    this.genres.set('storytelling', {
      pacing: { bpm: 100, rhythm: 'narrative', intensity: 0.5 },
      camera: { language: 'observational', movement: 'slow-pan', depth: 0.5 },
      color: { grade: 'film-emulation', contrast: 0.6, saturation: 0.5 },
      motion: { style: 'organic', easing: 'ease_in_out', overshoot: 0.05 },
      transitions: { type: 'dissolve', duration: 0.6 }
    })
    this.genres.set('ui_motion', {
      pacing: { bpm: 100, rhythm: 'responsive', intensity: 0.4 },
      camera: { language: 'flat', movement: 'none', depth: 0 },
      color: { grade: 'ui-standard', contrast: 0.5, saturation: 0.4 },
      motion: { style: 'interface', easing: 'ease_out', overshoot: 0.08 },
      transitions: { type: 'instant', duration: 0.2 }
    })
  }

  direct(analysis, options) {
    const genre = this.genres.get(analysis.genre) || this.genres.get('cinematic')
    const merged = JSON.parse(JSON.stringify(genre))
    if (options?.pacingScale) merged.pacing.bpm = Math.round(merged.pacing.bpm * options.pacingScale)
    if (options?.intensityOverride) merged.pacing.intensity = Math.min(1, options.intensityOverride)
    if (options?.colorGrade) merged.color.grade = options.colorGrade
    return {
      ...merged,
      analysisGenre: analysis.genre,
      goals: analysis.goals,
      tone: analysis.tone,
      customizations: options ? Object.keys(options).filter(k => k in merged) : []
    }
  }

  suggestCamera(genre) {
    const template = this.genres.get(genre) || this.genres.get('cinematic')
    return template.camera
  }

  suggestTransitions(genre) {
    const template = this.genres.get(genre) || this.genres.get('cinematic')
    return template.transitions
  }

  listGenres() { return Array.from(this.genres.keys()) }

  registerGenre(name, template) { this.genres.set(name, template) }

  destroy() { this.genres.clear() }
}