// MotionPresetGenerator - Creates reusable motion presets from composed animation data
export class MotionPresetGenerator {
  constructor(plugin) {
    this.plugin = plugin
    this.presets = new Map()
  }

  async initialize() {
    this._registerDefaultPresets()
    return this
  }

  _registerDefaultPresets() {
    this.presets.set('smooth_entrance', {
      name: 'Smooth Entrance',
      description: 'Gentle fade and scale entrance',
      behaviors: ['fade_in', 'scale_in'],
      duration: 0.6,
      complexity: 'low',
      tags: ['entrance', 'smooth', 'gentle']
    })
    this.presets.set('bounce_entrance', {
      name: 'Bounce Entrance',
      description: 'Energetic bounce-in entrance',
      behaviors: ['bounce_in', 'fade_in'],
      duration: 0.8,
      complexity: 'medium',
      tags: ['entrance', 'bouncy', 'energetic']
    })
    this.presets.set('slide_entrance', {
      name: 'Slide Entrance',
      description: 'Slide in from bottom with easing',
      behaviors: ['slide_up_entrance', 'fade_in'],
      duration: 0.6,
      complexity: 'low',
      tags: ['entrance', 'slide', 'clean']
    })
    this.presets.set('dramatic_reveal', {
      name: 'Dramatic Reveal',
      description: 'Slow dramatic scale and position reveal',
      behaviors: ['scale_in'],
      duration: 1.2,
      complexity: 'medium',
      tags: ['entrance', 'dramatic', 'cinematic']
    })
    this.presets.set('subtle_hover', {
      name: 'Subtle Hover',
      description: 'Gentle floating hover effect',
      behaviors: ['float'],
      duration: 2.0,
      complexity: 'low',
      tags: ['continuous', 'hover', 'subtle']
    })
    this.presets.set('attention_pulse', {
      name: 'Attention Pulse',
      description: 'Subtle pulsing scale for attention',
      behaviors: ['pulse'],
      duration: 1.0,
      complexity: 'low',
      tags: ['continuous', 'pulse', 'attention']
    })
    this.presets.set('shake_effect', {
      name: 'Shake Effect',
      description: 'Rapid shake for impact moments',
      behaviors: ['shake'],
      duration: 0.4,
      complexity: 'low',
      tags: ['effect', 'shake', 'impact']
    })
    this.presets.set('cinematic_push', {
      name: 'Cinematic Push',
      description: 'Slow camera push-in shot',
      behaviors: ['push_in'],
      duration: 3.0,
      complexity: 'high',
      tags: ['cinematic', 'camera', 'dramatic']
    })
    this.presets.set('stagger_fade', {
      name: 'Stagger Fade',
      description: 'Sequential fade-in for multiple elements',
      behaviors: ['fade_in'],
      duration: 0.8,
      complexity: 'medium',
      stagger: true,
      tags: ['stagger', 'sequence', 'list']
    })
    this.presets.set('kinetic_type', {
      name: 'Kinetic Type',
      description: 'Kinetic typography entrance sequence',
      behaviors: ['fade_in', 'slide_up_entrance'],
      duration: 1.0,
      complexity: 'high',
      stagger: { per: 'character', delay: 0.03 },
      tags: ['text', 'typography', 'kinetic']
    })
  }

  generate(name, params) {
    const preset = this.presets.get(name)
    if (!preset) return null
    return this._applyParams(JSON.parse(JSON.stringify(preset)), params)
  }

  _applyParams(preset, params) {
    if (!params) return preset
    if (params.duration) preset.duration = params.duration
    if (params.easing) preset.easing = params.easing
    if (params.stagger !== undefined) preset.stagger = params.stagger
    if (params.offset) preset.offset = params.offset
    if (params.intensity) {
      const scale = params.intensity / 50
      preset.behaviors = preset.behaviors.map(b => ({
        ...b,
        intensity: scale
      }))
    }
    return preset
  }

  listPresets() {
    return Array.from(this.presets.entries()).map(([key, val]) => ({
      id: key,
      name: val.name,
      description: val.description,
      complexity: val.complexity,
      tags: val.tags
    }))
  }

  findByTag(tag) {
    return Array.from(this.presets.entries())
      .filter(([, p]) => p.tags.includes(tag))
      .map(([key, val]) => ({ id: key, ...val }))
  }

  findByComplexity(level) {
    return Array.from(this.presets.entries())
      .filter(([, p]) => p.complexity === level)
      .map(([key, val]) => ({ id: key, ...val }))
  }

  registerPreset(id, definition) {
    this.presets.set(id, definition)
  }

  destroy() {
    this.presets.clear()
  }
}
