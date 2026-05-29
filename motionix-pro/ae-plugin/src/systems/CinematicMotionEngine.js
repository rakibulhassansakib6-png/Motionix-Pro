// CinematicMotionEngine - Generates cinematic camera and scene motion behaviors
export class CinematicMotionEngine {
  constructor(plugin) {
    this.plugin = plugin
    this.shots = new Map()
  }

  async initialize() {
    this._registerCinematicShots()
    return this
  }

  _registerCinematicShots() {
    this.shots.set('push_in', {
      type: 'camera_zoom',
      property: 'position',
      axis: 'z',
      from: -500, to: 0,
      duration: 2.0,
      easing: 'ease_in_out'
    })
    this.shots.set('pull_out', {
      type: 'camera_zoom',
      property: 'position',
      axis: 'z',
      from: 0, to: -500,
      duration: 2.0,
      easing: 'ease_in_out'
    })
    this.shots.set('pan_left', {
      type: 'camera_pan',
      property: 'position',
      axis: 'x',
      from: 200, to: -200,
      duration: 3.0,
      easing: 'ease_in_out'
    })
    this.shots.set('pan_right', {
      type: 'camera_pan',
      property: 'position',
      axis: 'x',
      from: -200, to: 200,
      duration: 3.0,
      easing: 'ease_in_out'
    })
    this.shots.set('tilt_up', {
      type: 'camera_tilt',
      property: 'position',
      axis: 'y',
      from: 100, to: -100,
      duration: 2.5,
      easing: 'ease_in_out'
    })
    this.shots.set('tilt_down', {
      type: 'camera_tilt',
      property: 'position',
      axis: 'y',
      from: -100, to: 100,
      duration: 2.5,
      easing: 'ease_in_out'
    })
    this.shots.set('dolly_zoom', {
      type: 'dolly_zoom',
      camera: { property: 'position', axis: 'z', from: 0, to: -300 },
      fov: { from: 50, to: 70 },
      duration: 3.0,
      easing: 'ease_in_out'
    })
    this.shots.set('orbit', {
      type: 'camera_orbit',
      rotation: { property: 'rotation', axis: 'y', from: -45, to: 45 },
      duration: 4.0,
      easing: 'ease_in_out'
    })
    this.shots.set('reveal', {
      type: 'camera_reveal',
      start: { position: [0, 0, -300], rotation: [0, 0, 0] },
      end: { position: [0, 0, 0], rotation: [0, 0, 0] },
      duration: 2.5,
      easing: 'ease_out'
    })
    this.shots.set('shake_cam', {
      type: 'handheld',
      property: 'position',
      variations: { axis: 'all', amplitude: 5, frequency: 20 },
      duration: 0.5,
      easing: 'linear'
    })
    this.shots.set('slow_push', {
      type: 'cinematic',
      property: 'position',
      axis: 'z',
      from: -200, to: 0,
      duration: 5.0,
      easing: 'ease_in_out',
      note: 'classic dramatic push'
    })
  }

  generateShot(shotName) {
    return this.shots.get(shotName) || null
  }

  generateSequence(shotNames) {
    let currentTime = 0
    const sequence = []
    for (const name of shotNames) {
      const shot = this.generateShot(name)
      if (shot) {
        sequence.push({
          ...JSON.parse(JSON.stringify(shot)),
          startTime: currentTime,
          endTime: currentTime + shot.duration
        })
        currentTime += shot.duration
      }
    }
    return sequence
  }

  generateDollyZoom(focalStart, focalEnd, duration) {
    return {
      type: 'dolly_zoom',
      camera: { property: 'position', axis: 'z', from: -300, to: 0 },
      focalLength: { from: focalStart || 50, to: focalEnd || 24 },
      duration: duration || 3.0,
      easing: 'ease_in_out'
    }
  }

  generateParallax(depthLayers, duration) {
    const layers = []
    for (let i = 0; i < depthLayers; i++) {
      const depthFactor = 1 + (i * 0.3)
      layers.push({
        layerIndex: i + 1,
        movementScale: 1 / depthFactor,
        position: { axis: 'x', from: 100 / depthFactor, to: -100 / depthFactor },
        duration: duration || 3.0,
        easing: 'ease_in_out'
      })
    }
    return { type: 'parallax', layers }
  }

  generateRackFocus(startBlur, endBlur, duration) {
    return {
      type: 'rack_focus',
      blur: { from: startBlur || 0, to: endBlur || 15 },
      duration: duration || 1.5,
      easing: 'ease_in_out'
    }
  }

  listShots() {
    return Array.from(this.shots.keys())
  }

  registerShot(name, definition) {
    this.shots.set(name, definition)
  }

  destroy() {
    this.shots.clear()
  }
}
