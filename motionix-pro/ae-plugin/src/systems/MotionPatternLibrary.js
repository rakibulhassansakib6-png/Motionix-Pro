// MotionPatternLibrary - Library of reusable motion patterns and animation templates
export class MotionPatternLibrary {
  constructor(plugin) {
    this.plugin = plugin
    this.patterns = new Map()
    this.categories = new Map()
  }

  async initialize() {
    this._registerCorePatterns()
    return this
  }

  _registerCorePatterns() {
    this._addPattern('fade_in', {
      type: 'entrance',
      category: 'opacity',
      properties: [{ property: 'opacity', from: 0, to: 100 }],
      duration: 0.5,
      easing: 'ease_out'
    })
    this._addPattern('fade_out', {
      type: 'exit',
      category: 'opacity',
      properties: [{ property: 'opacity', from: 100, to: 0 }],
      duration: 0.4,
      easing: 'ease_in'
    })
    this._addPattern('slide_up_entrance', {
      type: 'entrance',
      category: 'position',
      properties: [{ property: 'position', axis: 'y', from: 60, to: 0 }],
      duration: 0.6,
      easing: 'ease_out_back'
    })
    this._addPattern('slide_down_entrance', {
      type: 'entrance',
      category: 'position',
      properties: [{ property: 'position', axis: 'y', from: -60, to: 0 }],
      duration: 0.6,
      easing: 'ease_out_back'
    })
    this._addPattern('slide_left_entrance', {
      type: 'entrance',
      category: 'position',
      properties: [{ property: 'position', axis: 'x', from: 100, to: 0 }],
      duration: 0.6,
      easing: 'ease_out_back'
    })
    this._addPattern('slide_right_entrance', {
      type: 'entrance',
      category: 'position',
      properties: [{ property: 'position', axis: 'x', from: -100, to: 0 }],
      duration: 0.6,
      easing: 'ease_out_back'
    })
    this._addPattern('scale_in', {
      type: 'entrance',
      category: 'scale',
      properties: [{ property: 'scale', from: [0, 0], to: [100, 100] }],
      duration: 0.5,
      easing: 'ease_out_back'
    })
    this._addPattern('scale_out', {
      type: 'exit',
      category: 'scale',
      properties: [{ property: 'scale', from: [100, 100], to: [0, 0] }],
      duration: 0.4,
      easing: 'ease_in_back'
    })
    this._addPattern('rotate_in', {
      type: 'entrance',
      category: 'rotation',
      properties: [{ property: 'rotation', from: -90, to: 0 }],
      duration: 0.6,
      easing: 'ease_out_back'
    })
    this._addPattern('bounce_in', {
      type: 'entrance',
      category: 'scale',
      properties: [
        { property: 'scale', from: [0, 0], to: [110, 110] },
        { property: 'scale', from: [110, 110], to: [100, 100] }
      ],
      duration: 0.8,
      easing: 'spring'
    })
    this._addPattern('shake', {
      type: 'effect',
      category: 'position',
      properties: [{ property: 'position', variations: { axis: 'x', amplitude: 8, frequency: 15 } }],
      duration: 0.4,
      easing: 'linear'
    })
    this._addPattern('float', {
      type: 'continuous',
      category: 'position',
      properties: [{ property: 'position', variations: { axis: 'y', amplitude: 8, frequency: 0.4 } }],
      duration: 2.0,
      easing: 'sine_in_out',
      loop: true
    })
    this._addPattern('pulse', {
      type: 'continuous',
      category: 'scale',
      properties: [{ property: 'scale', from: [100, 100], to: [105, 105] }],
      duration: 1.0,
      easing: 'ease_in_out',
      loop: true,
      pingPong: true
    })
    this._addPattern('wiggle', {
      type: 'effect',
      category: 'rotation',
      properties: [{ property: 'rotation', variations: { amplitude: 3, frequency: 10 } }],
      duration: 0.5,
      easing: 'linear'
    })
    this._addPattern('blur_in', {
      type: 'entrance',
      category: 'effect',
      properties: [{ property: 'Effects.Compound Blur.Blur Radius', from: 20, to: 0 }],
      duration: 0.5,
      easing: 'ease_out'
    })
  }

  _addPattern(name, definition) {
    this.patterns.set(name, definition)
    const cat = definition.category || 'uncategorized'
    if (!this.categories.has(cat)) this.categories.set(cat, [])
    this.categories.get(cat).push(name)
  }

  get(name) {
    const pattern = this.patterns.get(name)
    return pattern ? JSON.parse(JSON.stringify(pattern)) : null
  }

  getByCategory(category) {
    const names = this.categories.get(category) || []
    return names.map(n => ({ name: n, pattern: this.patterns.get(n) }))
  }

  getByType(type) {
    const results = []
    for (const [name, pattern] of this.patterns) {
      if (pattern.type === type) results.push({ name, pattern: JSON.parse(JSON.stringify(pattern)) })
    }
    return results
  }

  combine(patternNames) {
    const combined = {
      type: 'composite',
      category: 'custom',
      properties: [],
      duration: 0,
      easing: 'ease_out'
    }
    for (const name of patternNames) {
      const pattern = this.get(name)
      if (pattern) {
        combined.properties.push(...pattern.properties)
        if (pattern.duration > combined.duration) combined.duration = pattern.duration
      }
    }
    return combined
  }

  register(name, definition) {
    this._addPattern(name, definition)
  }

  listPatterns() {
    return Array.from(this.patterns.keys())
  }

  listCategories() {
    return Array.from(this.categories.keys())
  }

  destroy() {
    this.patterns.clear()
    this.categories.clear()
  }
}
