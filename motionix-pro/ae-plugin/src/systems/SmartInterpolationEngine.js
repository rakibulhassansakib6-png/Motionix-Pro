// SmartInterpolationEngine - Intelligent interpolation between keyframes with spatial awareness
export class SmartInterpolationEngine {
  constructor(plugin) {
    this.plugin = plugin
  }

  async initialize() {
    return this
  }

  interpolate(fromKeyframes, toKeyframes, options) {
    const method = options?.method || 'linear'
    const merged = []
    const allKeys = new Set()
    fromKeyframes.forEach(k => allKeys.add(k.time))
    toKeyframes.forEach(k => allKeys.add(k.time))
    const sortedTimes = Array.from(allKeys).sort((a, b) => a - b)
    for (const t of sortedTimes) {
      const fromVal = this._interpolateValue(fromKeyframes, t, method)
      const toVal = this._interpolateValue(toKeyframes, t, method)
      merged.push({
        time: t,
        from: fromVal,
        to: toVal,
        blend: options?.blend || 0.5
      })
    }
    return merged
  }

  _interpolateValue(keyframes, time, method) {
    if (keyframes.length === 0) return null
    if (keyframes.length === 1) return keyframes[0].value
    const sorted = [...keyframes].sort((a, b) => a.time - b.time)
    if (time <= sorted[0].time) return sorted[0].value
    if (time >= sorted[sorted.length - 1].time) return sorted[sorted.length - 1].value
    for (let i = 0; i < sorted.length - 1; i++) {
      const kf1 = sorted[i]
      const kf2 = sorted[i + 1]
      if (time >= kf1.time && time <= kf2.time) {
        const t = (time - kf1.time) / (kf2.time - kf1.time)
        return this._interpolatePair(kf1.value, kf2.value, t, method)
      }
    }
    return sorted[sorted.length - 1].value
  }

  _interpolatePair(v1, v2, t, method) {
    const methods = {
      linear: () => this._lerp(v1, v2, t),
      smooth: () => this._lerp(v1, v2, t * t * (3 - 2 * t)),
  ease_in: () => this._lerp(v1, v2, t * t),
      ease_out: () => this._lerp(v1, v2, 1 - Math.pow(1 - t, 2)),
      ease_in_out: () => this._lerp(v1, v2, t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
      step: () => v1,
      cosine: () => this._lerp(v1, v2, (1 - Math.cos(t * Math.PI)) / 2)
    }
    return (methods[method] || methods.linear)()
  }

  _lerp(a, b, t) {
    if (Array.isArray(a) && Array.isArray(b)) {
      return a.map((v, i) => v + (b[i] - v) * t)
    }
    if (typeof a === 'number' && typeof b === 'number') {
      return a + (b - a) * t
    }
    return b
  }

  smoothKeyframes(keyframes, windowSize) {
    const size = windowSize || 3
    const smoothed = []
    for (let i = 0; i < keyframes.length; i++) {
      const start = Math.max(0, i - Math.floor(size / 2))
      const end = Math.min(keyframes.length, i + Math.ceil(size / 2))
      const values = keyframes.slice(start, end)
      const avg = values.reduce((sum, k) => {
        if (Array.isArray(k.value)) {
          return sum.map((v, j) => v + k.value[j])
        }
        return sum + k.value
      }, Array.isArray(values[0]?.value) ? new Array(values[0].value.length).fill(0) : 0)
      const divisor = typeof avg === 'number' ? values.length : avg.map(() => values.length)
      const avgVal = typeof avg === 'number' ? avg / values.length : avg.map(v => v / values.length)
      smoothed.push({ ...keyframes[i], value: avgVal })
    }
    return smoothed
  }

  reduceKeyframes(keyframes, maxPoints) {
    if (keyframes.length <= maxPoints) return keyframes
    const step = (keyframes.length - 1) / (maxPoints - 1)
    const reduced = []
    for (let i = 0; i < maxPoints; i++) {
      const idx = Math.min(Math.round(i * step), keyframes.length - 1)
      reduced.push(keyframes[idx])
    }
    return reduced
  }

  spatialAwareInterpolation(keyframes, spatialThreshold) {
    const threshold = spatialThreshold || 5
    const reduced = [keyframes[0]]
    for (let i = 1; i < keyframes.length - 1; i++) {
      const prev = reduced[reduced.length - 1]
      const curr = keyframes[i]
      const dist = this._spatialDistance(prev.value, curr.value)
      if (dist >= threshold) reduced.push(curr)
    }
    reduced.push(keyframes[keyframes.length - 1])
    return reduced
  }

  _spatialDistance(a, b) {
    if (Array.isArray(a) && Array.isArray(b)) {
      return Math.sqrt(a.reduce((sum, v, i) => sum + Math.pow(v - b[i], 2), 0))
    }
    return Math.abs(a - b)
  }

  destroy() {}
}
