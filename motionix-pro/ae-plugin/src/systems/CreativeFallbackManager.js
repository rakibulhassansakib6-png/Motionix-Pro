export class CreativeFallbackManager {
  constructor(plugin) { this.plugin = plugin }
  async initialize() { return this }

  generateFallback(params, brief) {
    return {
      _fallback: true,
      _fallbackReason: 'Standard generation unavailable, using safe fallback',
      direction: this._safeDirection(brief),
      narrative: this._safeNarrative(brief),
      scenes: this._safeScenes(brief),
      styleLanguage: brief?.styleLanguage || { visual: { contrast: 'balanced' }, motion: { style: 'simple' } },
      transitionMap: { transitions: [{ type: 'crossfade', duration: 0.5, easing: 'ease_in_out' }], defaultType: 'crossfade' },
      constraints: params?.constraints || {}
    }
  }

  _safeDirection(brief) {
    if (brief?.direction) return brief.direction
    return {
      pacing: { bpm: 100, rhythm: 'steady', intensity: 0.5 },
      camera: { language: 'static', movement: 'none', depth: 0.3 },
      color: { grade: 'neutral', contrast: 0.5, saturation: 0.5 },
      motion: { style: 'simple', easing: 'ease_in_out', overshoot: 0.05 },
      transitions: { type: 'crossfade', duration: 0.5 }
    }
  }

  _safeNarrative(brief) {
    if (brief?.narrative) return brief.narrative
    return {
      type: 'simple',
      acts: [
        { index: 0, beat: 'intro', duration: 3, intensity: 0.3 },
        { index: 1, beat: 'mid', duration: 4, intensity: 0.6 },
        { index: 2, beat: 'end', duration: 3, intensity: 0.8 }
      ]
    }
  }

  _safeScenes(brief) {
    if (brief?.scenes && brief.scenes.length > 0) return brief.scenes.slice(0, 3)
    return [
      { purpose: 'introduction', duration: 3, motion: 'fade_in', layerFocus: 'mid', intensity: 0.3 },
      { purpose: 'content', duration: 4, motion: 'gentle_reveal', layerFocus: 'foreground', intensity: 0.6 },
      { purpose: 'conclusion', duration: 3, motion: 'fade_out', layerFocus: 'full', intensity: 0.5 }
    ]
  }

  destroy() {}
}