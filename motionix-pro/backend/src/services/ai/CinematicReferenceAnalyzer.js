class CinematicReferenceAnalyzer {
  constructor(providerManager) {
    this.providerManager = providerManager
    this.analysisCache = new Map()
    this.cacheTtl = 600000
  }

  async analyze(reference) {
    if (!reference || !reference.url) return this._fallbackAnalysis(reference)
    const cacheKey = reference.url + '|' + (reference.name || '')
    const cached = this._checkCache(cacheKey)
    if (cached) return cached

    let aiAnalysis = null
    if (this.providerManager) {
      try {
        aiAnalysis = await this._aiAnalyze(reference)
      } catch {}
    }

    const result = aiAnalysis || this._fallbackAnalysis(reference)
    this._cacheResult(cacheKey, result)
    return result
  }

  async analyzeBatch(references) {
    const results = []
    for (const ref of references) {
      results.push(await this.analyze(ref))
    }
    return {
      references: results,
      synthesis: this._synthesize(results),
      analyzedAt: Date.now()
    }
  }

  async _aiAnalyze(reference) {
    const prompt = `You are a cinematic visual analysis expert. Analyze this reference material and extract deep cinematic attributes.

Reference: ${reference.name || reference.caption || 'Visual reference'} (${reference.url || 'local file'})
Type: ${reference.type || 'visual'}

Extract the following attributes as a JSON object (ONLY valid JSON, no other text):
{
  "style": "primary style name",
  "styleConfidence": 0.0-1.0,
  "secondaryStyle": "optional secondary style",
  "typographyStyle": "description of typography approach",
  "typographyEnergy": 0.0-1.0,
  "cinematicPacing": "slow|moderate|fast|dynamic",
  "pacingRhythm": "description of pacing rhythm",
  "cameraMovementStyle": "description of camera language",
  "cameraEnergy": 0.0-1.0,
  "transitionLanguage": "description of transition style",
  "colorPalette": {
    "primary": "hex or name",
    "secondary": "hex or name",
    "accent": "hex or name",
    "mood": "warm|cool|neutral|vibrant|dark|light"
  },
  "compositionBalance": "symmetrical|asymmetrical|dynamic|centered|rule-of-thirds",
  "compositionDensity": 0.0-1.0,
  "visualDensity": 0.0-1.0,
  "motionRhythm": "description of motion rhythm",
  "motionComplexity": 0.0-1.0,
  "emotionalTone": "primary emotional tone",
  "emotionalIntensity": 0.0-1.0,
  "brandPersonality": "description of brand feel",
  "storytellingApproach": "description of narrative structure",
  "cinematicLanguage": ["list", "of", "cinematic", "descriptors"],
  "keyVisualElements": ["list", "of", "key", "visual", "elements"]
}`

    const result = await this.providerManager.generate('openai', 'gpt-4o-mini', prompt, {
      maxTokens: 2048, temperature: 0.3
    })

    if (!result || !result.content) return null

    const cleaned = result.content.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim()
    const parsed = JSON.parse(cleaned)
    return { ...parsed, _source: 'ai', _analyzedAt: Date.now() }
  }

  _fallbackAnalysis(reference) {
    const name = ((reference.name || reference.caption || reference.title || '') + ' ' + (reference.tags || []).join(' ')).toLowerCase()
    const isLuxury = /luxury|premium|elegant|high.?end|sophisticated|gold|diamond/i.test(name)
    const isMinimal = /minimal|clean|simple|white|modern|sleek/i.test(name)
    const isDark = /dark|black|night|moody|noir|shadow/i.test(name)
    const isTech = /tech|digital|futuristic|neon|cyber|holographic|sci.?fi/i.test(name)
    const isOrganic = /organic|natural|fluid|flowing|biophilic|earthy/i.test(name)
    const isCinematic = /cinematic|film|movie|trailer|epic|dramatic/i.test(name)

    const style = isLuxury ? 'Premium Elegant' : isMinimal ? 'Modern Minimal' :
      isDark ? 'Dark Atmospheric' : isTech ? 'Tech Futuristic' :
      isOrganic ? 'Organic Natural' : isCinematic ? 'Cinematic Epic' : 'Contemporary'

    return {
      style,
      styleConfidence: 0.55,
      secondaryStyle: isLuxury ? 'minimal' : isMinimal ? 'contemporary' : isDark ? 'cinematic' : null,
      typographyStyle: isLuxury ? 'Serif elegant with generous tracking' :
        isMinimal ? 'Clean geometric sans-serif' :
        isTech ? 'Tech grotesk with tight spacing' :
        isCinematic ? 'Modern sans-serif with cinematic weight' : 'Balanced contemporary type',
      typographyEnergy: isLuxury ? 0.3 : isMinimal ? 0.2 : isTech ? 0.8 : isCinematic ? 0.6 : 0.5,
      cinematicPacing: isLuxury || isCinematic ? 'slow' : isTech ? 'dynamic' : isOrganic ? 'moderate' : 'moderate',
      pacingRhythm: isLuxury ? 'Controlled atmospheric reveal with deliberate pauses' :
        isCinematic ? 'Build-release-crescendo-resolve narrative arc' :
        isTech ? 'Quick cuts with rhythmic information density' :
        isOrganic ? 'Gentle flowing rhythm like natural movement' : 'Balanced rhythmic pacing',
      cameraMovementStyle: isLuxury ? 'Slow elegant dolly with gentle parallax' :
        isCinematic ? 'Cinematic push-in with dramatic Dutch angles' :
        isTech ? 'Dynamic pan and rapid interface traversal' :
        isOrganic ? 'Smooth flowing organic camera movement' : 'Balanced camera with subtle motion',
      cameraEnergy: isLuxury ? 0.25 : isCinematic ? 0.7 : isTech ? 0.85 : isOrganic ? 0.35 : 0.5,
      transitionLanguage: isLuxury ? 'Soft elegant fades with light leak accents' :
        isCinematic ? 'Dramatic wipes and cinematic dissolves' :
        isTech ? 'Glitch cuts and morph transitions' :
        isOrganic ? 'Fluid morph and organic dissolve' : 'Clean crossfades with smooth cuts',
      colorPalette: {
        primary: isLuxury ? '#1a1a1a' : isMinimal ? '#ffffff' : isDark ? '#0a0a0a' : isTech ? '#0a0a2e' : isOrganic ? '#2d3436' : '#1e1e2e',
        secondary: isLuxury ? '#2d2d2d' : isMinimal ? '#f5f5f5' : isDark ? '#1a1a1a' : isTech ? '#1a1a4e' : isOrganic ? '#636e72' : '#2d2d44',
        accent: isLuxury ? '#d4a373' : isMinimal ? '#000000' : isTech ? '#00f0ff' : isOrganic ? '#6c5ce7' : '#c9a96e',
        mood: isLuxury ? 'warm' : isMinimal ? 'light' : isDark ? 'dark' : isTech ? 'cool' : isOrganic ? 'neutral' : 'neutral'
      },
      compositionBalance: isLuxury ? 'centered' : isMinimal ? 'symmetrical' : isTech ? 'dynamic' : isOrganic ? 'asymmetrical' : isCinematic ? 'rule-of-thirds' : 'balanced',
      compositionDensity: isMinimal ? 0.15 : isLuxury ? 0.35 : isOrganic ? 0.45 : isTech ? 0.65 : isCinematic ? 0.55 : 0.4,
      visualDensity: isMinimal ? 0.1 : isLuxury ? 0.3 : isOrganic ? 0.4 : isTech ? 0.7 : isCinematic ? 0.5 : 0.4,
      motionRhythm: isLuxury ? 'Slow deliberate with controlled reveals' :
        isCinematic ? 'Narrative-driven with emotional pacing' :
        isTech ? 'Fast rhythmic with data-driven movement' :
        isOrganic ? 'Natural flowing with organic timing' : 'Moderate consistent rhythm',
      motionComplexity: isMinimal ? 0.15 : isLuxury ? 0.3 : isOrganic ? 0.45 : isTech ? 0.7 : isCinematic ? 0.6 : 0.4,
      emotionalTone: isLuxury ? 'Sophisticated desire' : isMinimal ? 'Calm clarity' :
        isDark ? 'Intense mystery' : isTech ? 'Excited innovation' :
        isOrganic ? 'Peaceful harmony' : isCinematic ? 'Epic inspiration' : 'Professional confidence',
      emotionalIntensity: isDark ? 0.8 : isCinematic ? 0.75 : isLuxury ? 0.4 : isTech ? 0.65 : isMinimal ? 0.2 : isOrganic ? 0.35 : 0.5,
      brandPersonality: isLuxury ? 'Exclusive premium authority' :
        isMinimal ? 'Clean modern sophistication' :
        isTech ? 'Innovative cutting-edge' :
        isOrganic ? 'Authentic natural warmth' :
        isCinematic ? 'Epic storytelling grandeur' : 'Professional reliable',
      storytellingApproach: isCinematic ? 'Three-act narrative with emotional arc' :
        isLuxury ? 'Aspirational reveal narrative' :
        isTech ? 'Problem-solution innovation story' : 'Visual showcase narrative',
      cinematicLanguage: [
        isLuxury ? 'slow_cinematic_drift' : null,
        isCinematic ? 'dutch_angle' : null,
        isTech ? 'tech_glitch' : null,
        isMinimal ? 'clean_float' : null,
        isOrganic ? 'fluid_morph' : null,
        'depth_composition'
      ].filter(Boolean),
      keyVisualElements: ['typography', 'composition', 'color', 'motion'].concat(
        isLuxury ? ['gold_accent', 'dark_background', 'premium_texture'] : [],
        isTech ? ['neon_glow', 'grid_lines', 'holographic'] : [],
        isOrganic ? ['organic_shapes', 'natural_gradient'] : []
      ),
      _source: 'local',
      _analyzedAt: Date.now()
    }
  }

  _synthesize(results) {
    if (results.length === 0) return null
    const styles = {}
    const pacings = {}
    const tones = {}
    for (const r of results) {
      styles[r.style] = (styles[r.style] || 0) + 1
      pacings[r.cinematicPacing] = (pacings[r.cinematicPacing] || 0) + 1
      tones[r.emotionalTone] = (tones[r.emotionalTone] || 0) + 1
    }
    const dominantStyle = Object.entries(styles).sort((a, b) => b[1] - a[1])[0]?.[0] || 'unknown'
    return {
      referenceCount: results.length,
      dominantStyle,
      dominantPacing: Object.entries(pacings).sort((a, b) => b[1] - a[1])[0]?.[0] || 'moderate',
      dominantTone: Object.entries(tones).sort((a, b) => b[1] - a[1])[0]?.[0] || 'neutral',
      styleDistribution: styles,
      cinematicLanguage: [...new Set(results.flatMap(r => r.cinematicLanguage || []))],
      avgEmotionalIntensity: results.reduce((s, r) => s + (r.emotionalIntensity || 0.5), 0) / results.length,
      avgMotionComplexity: results.reduce((s, r) => s + (r.motionComplexity || 0.4), 0) / results.length
    }
  }

  _checkCache(key) {
    const cached = this.analysisCache.get(key)
    if (cached && Date.now() - cached.timestamp < this.cacheTtl) return cached.data
    return null
  }

  _cacheResult(key, data) {
    if (this.analysisCache.size > 500) {
      const first = this.analysisCache.keys().next().value
      this.analysisCache.delete(first)
    }
    this.analysisCache.set(key, { data, timestamp: Date.now() })
  }

  destroy() {
    this.analysisCache.clear()
  }
}

module.exports = { CinematicReferenceAnalyzer }
