// TimingIntelligenceEngine - Calculates intelligent timing structures for animations
export class TimingIntelligenceEngine {
  constructor(plugin) {
    this.plugin = plugin
  }

  async initialize() {
    return this
  }

  calculateTiming(reasoning, behavior, layerCount) {
    const baseDuration = behavior.duration || this._deriveBaseDuration(reasoning)
    const offsets = this._calculateOffsets(layerCount, behavior)
    const totalDuration = this._calculateTotalDuration(baseDuration, offsets, behavior)
    return {
      baseDuration,
      offsets,
      totalDuration,
      segments: this._buildTimeline(baseDuration, offsets, behavior),
      layerCount
    }
  }

  _deriveBaseDuration(reasoning) {
    if (reasoning.temporal.duration_hint) return reasoning.temporal.duration_hint
    const speedMap = { fast: 0.3, normal: 0.6, slow: 1.5 }
    return speedMap[reasoning.temporal.speed] || 0.6
  }

  _calculateOffsets(count, behavior) {
    if (count <= 1) return [0]
    const offsets = []
    const staggerDelay = behavior.stagger?.delay || (behavior.type === 'stagger' ? 0.05 : 0)
    for (let i = 0; i < count; i++) {
      if (behavior.type === 'stagger') {
        offsets.push(i * staggerDelay)
      } else if (behavior.type === 'kinetic_typography') {
        offsets.push(i * 0.03)
      } else if (behavior.sequential) {
        offsets.push(i * (behavior.duration || 0.5))
      } else {
        offsets.push(0)
      }
    }
    return offsets
  }

  _calculateTotalDuration(baseDuration, offsets, behavior) {
    const maxOffset = Math.max(...offsets, 0)
    if (behavior.revert) return baseDuration * 2 + maxOffset
    if (behavior.loop) return baseDuration
    return baseDuration + maxOffset
  }

  _buildTimeline(baseDuration, offsets, behavior) {
    const segments = []
    for (let i = 0; i < offsets.length; i++) {
      const segment = {
        layerIndex: i + 1,
        startTime: offsets[i],
        duration: baseDuration,
        endTime: offsets[i] + baseDuration
      }
      if (behavior.revert) {
        segment.revertStart = segment.endTime
        segment.revertEnd = segment.endTime + baseDuration
        segment.totalEnd = segment.revertEnd
      } else {
        segment.totalEnd = segment.endTime
      }
      segments.push(segment)
    }
    return segments
  }

  computeStagger(count, totalDuration, strategy) {
    const strategies = {
      linear: i => (i / Math.max(count - 1, 1)) * totalDuration,
      exponential: i => Math.pow(i / Math.max(count - 1, 1), 2) * totalDuration,
      logarithmic: i => Math.log(i + 1) / Math.log(count) * totalDuration,
      wave: i => (Math.sin((i / count) * Math.PI) * totalDuration) / 2
    }
    const fn = strategies[strategy] || strategies.linear
    return Array.from({ length: count }, (_, i) => fn(i))
  }

  computeHoldTimes(segments, overlap) {
    const hold = overlap || 0.1
    return segments.map((s, i) => ({
      ...s,
      holdStart: i > 0 ? segments[i - 1].endTime - hold : 0
    }))
  }

  destroy() {}
}
