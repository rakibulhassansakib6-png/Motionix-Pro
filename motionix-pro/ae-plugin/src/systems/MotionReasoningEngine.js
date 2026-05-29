// MotionReasoningEngine - Interprets animation intent and derives motion characteristics
export class MotionReasoningEngine {
  constructor(plugin) {
    this.plugin = plugin
  }

  async initialize() {
    return this
  }

  analyze(intent) {
    const result = {
      type: this._classifyMotion(intent),
      characteristics: this._deriveCharacteristics(intent),
      spatial: this._analyzeSpatial(intent),
      temporal: this._analyzeTemporal(intent),
      confidence: 0
    }
    result.confidence = this._calculateConfidence(result)
    return result
  }

  _classifyMotion(intent) {
    const text = (intent.prompt || intent.type || '').toLowerCase()
    if (/camera|pan|zoom|track|dolly|tilt|roll/i.test(text)) return 'camera'
    if (/bounce|spring|elastic|overshoot/i.test(text)) return 'overshoot'
    if (/fade|cross|dissolve|blur/i.test(text)) return 'transition'
    if (/loop|repeat|cycle|infinite|continuous/i.test(text)) return 'loop'
    if (/stagger|sequen|wave|ripple/i.test(text)) return 'stagger'
    if (/type|text|letter|word|character/i.test(text)) return 'kinetic_typography'
    if (/ui|button|card|modal|slide|panel/i.test(text)) return 'ui_motion'
    if (/float|hover|drift|suspend/i.test(text)) return 'float'
    if (/path|curve|bezier|follow/i.test(text)) return 'path'
    if (/shake|vibrate|tremble|rumble/i.test(text)) return 'shake'
    return 'transform'
  }

  _deriveCharacteristics(intent) {
    const text = (intent.prompt || '').toLowerCase()
    return {
      smooth: /smooth|fluid|silky|gentle/i.test(text) ? 0.9 : 0.5,
      bouncy: /bounce|spring|snap|elastic/i.test(text) ? 0.85 : 0.2,
      dramatic: /dramatic|intense|impact|bold|sharp/i.test(text) ? 0.8 : 0.3,
      subtle: /subtle|gentle|soft|mild|slight/i.test(text) ? 0.8 : 0.3,
      organic: /organic|natural|random|vary|noise/i.test(text) ? 0.75 : 0.3,
      precise: /precise|exact|snap|strict|locked/i.test(text) ? 0.85 : 0.4
    }
  }

  _analyzeSpatial(intent) {
    const text = (intent.prompt || '').toLowerCase()
    return {
      axis: /x|horizontal|left|right/i.test(text) ? 'x' :
            /y|vertical|up|down|top|bottom/i.test(text) ? 'y' : 'both',
      direction: this._detectDirection(text),
      range: this._detectRange(text)
    }
  }

  _detectDirection(text) {
    if (/upward|up|top|rise|ascend/i.test(text)) return 'up'
    if (/downward|down|bottom|fall|descend|drop/i.test(text)) return 'down'
    if (/left|leftward|leftwards/i.test(text)) return 'left'
    if (/right|rightward|rightwards/i.test(text)) return 'right'
    if (/inward|in|center/i.test(text)) return 'in'
    if (/outward|out|expand/i.test(text)) return 'out'
    return 'auto'
  }

  _detectRange(text) {
    if (/full|entire|whole|max|extreme/i.test(text)) return 'full'
    if (/medium|moderate/i.test(text)) return 'medium'
    if (/small|minor|slight|subtle|tiny/i.test(text)) return 'small'
    return 'auto'
  }

  _analyzeTemporal(intent) {
    const text = (intent.prompt || '').toLowerCase()
    return {
      speed: /fast|quick|rapid|snap|instant/i.test(text) ? 'fast' :
             /slow|gentle|gradual|steady/i.test(text) ? 'slow' : 'normal',
      duration_hint: this._extractDuration(text),
      delay: /delay|wait|pause|hold|after/i.test(text) ? 0.5 : 0
    }
  }

  _extractDuration(text) {
    const matches = text.match(/(\d+\.?\d*)\s*(seconds|secs|s)/i)
    return matches ? parseFloat(matches[1]) : null
  }

  _calculateConfidence(analysis) {
    let score = 0.5
    if (analysis.type !== 'transform') score += 0.2
    if (analysis.spatial.direction !== 'auto') score += 0.1
    if (analysis.spatial.range !== 'auto') score += 0.1
    if (analysis.temporal.duration_hint) score += 0.1
    return Math.min(score, 1.0)
  }

  destroy() {}
}
