class VisualReferenceAnalysisEngine {
  constructor(providerManager) {
    this.providerManager = providerManager
    this.analysisCache = new Map()
    this.cacheTtl = 900000
    this.supportedProviders = ['openai', 'google', 'anthropic']
  }

  async analyze(reference, options = {}) {
    if (!reference || (!reference.url && !reference.base64)) {
      return this._fallbackStructuredAnalysis(reference)
    }
    const cacheKey = (reference.url || reference.base64?.slice(0, 64)) + '|' + (reference.name || '')
    const cached = this._checkCache(cacheKey)
    if (cached) return cached

    let visionResult = null
    if (this.providerManager) {
      visionResult = await this._attemptVisionAnalysis(reference, options)
    }

    const result = visionResult || this._fallbackStructuredAnalysis(reference)
    this._cacheResult(cacheKey, result)
    return result
  }

  async _attemptVisionAnalysis(reference, options) {
    const providers = options.preferredProvider
      ? [options.preferredProvider]
      : ['openai', 'google']

    for (const provider of providers) {
      if (!this.supportedProviders.includes(provider)) continue
      try {
        const result = await this._visionAnalyze(reference, provider, options)
        if (result) return { ...result, _visionProvider: provider, _source: 'vision' }
      } catch {}
    }
    return null
  }

  async _visionAnalyze(reference, provider, options) {
    const model = provider === 'google' ? 'gemini-2.0-flash' : 'gpt-4o'
    const imageUrl = reference.url || `data:image/${reference.mimeType || 'png'};base64,${reference.base64}`
    const name = reference.name || reference.caption || 'Visual reference'

    const systemPrompt = `You are a cinematic visual analysis expert specializing in motion design, typography, and composition. Analyze the provided image and extract comprehensive cinematic attributes. Return ONLY valid JSON.`

    const userPrompt = `Analyze this motion design / visual reference image: "${name}"

Extract the following cinematic and visual attributes as a JSON object:
{
  "composition": {
    "structure": "rule-of-thirds | centered | symmetrical | asymmetrical | dynamic-diagonal | frame-within-frame | layered-depth",
    "focalPoint": "description of where eye is drawn",
    "balance": 0.0-1.0,
    "depthLayers": number of distinct depth layers,
    "negativeSpace": "generous | moderate | minimal",
    "framing": "tight | medium | wide | extreme-wide",
    "leadingLines": ["list of leading line elements"],
    "visualWeight": "description of heaviest visual element"
  },
  "typography": {
    "style": "serif | sans-serif | display | handwritten | geometric | grotesk | editorial | kinetic",
    "hierarchy": "clear | moderate | flat",
    "weight": "light | regular | bold | black",
    "tracking": "tight | normal | wide | extended",
    "treatment": "static | animated | masked | gradient | textured | 3d",
    "role": "primary-headline | secondary-support | accent-decorative",
    "contrast": 0.0-1.0,
    "readability": 0.0-1.0
  },
  "cinematicFraming": {
    "shotType": "extreme-wide | wide | full | medium | close-up | extreme-closeup | detail | establishing",
    "angle": "eye-level | low-angle | high-angle | dutch | overhead | wormseye",
    "cameraImplication": "static | push-in | pull-out | pan | tilt | tracking | handheld | crane | drone",
    "depthOfField": "deep | moderate | shallow | rack-focus",
    "motionBlur": "none | subtle | moderate | heavy"
  },
  "lighting": {
    "style": "natural | dramatic | high-key | low-key | cinematic | volumetric | rim | backlit | soft | hard",
    "mood": "bright | moody | atmospheric | ethereal | gritty | warm | cool | neutral",
    "contrast": 0.0-1.0,
    "keySource": "top | side | back | front | multi-source | ambient",
    "shadowTreatment": "hard | soft | diffused | none",
    "colorTemperature": "warm | cool | neutral | mixed"
  },
  "motionImplication": {
    "impliedMovement": "direction of perceived movement",
    "kineticEnergy": 0.0-1.0,
    "momentum": "static | building | sustained | decaying | explosive",
    "rhythm": "steady | staccato | accelerating | decelerating | flowing | erratic",
    "transitionImplication": "cut | fade | dissolve | wipe | morph | zoom | slide | none"
  },
  "colorGrading": {
    "palette": {
      "primary": "hex or name",
      "secondary": "hex or name",
      "accent": "hex or name",
      "background": "hex or name"
    },
    "scheme": "monochromatic | complementary | analogous | triadic | split-complementary | tetradic | achromatic",
    "saturation": 0.0-1.0,
    "vibrancy": 0.0-1.0,
    "contrast": 0.0-1.0,
    "grade": "natural | teal-orange | bleach-bypass | cross-processed | vintage | futuristic | noir | pastel | neon",
    "highlights": "warm | cool | neutral",
    "shadows": "warm | cool | neutral"
  },
  "visualDensity": {
    "overallDensity": 0.0-1.0,
    "elementCount": "minimal | moderate | complex | chaotic",
    "clutterLevel": 0.0-1.0,
    "breathingRoom": "ample | adequate | tight | none",
    "informationDensity": "low | medium | high"
  },
  "pacingCues": {
    "impliedPacing": "slow | moderate | fast | dynamic",
    "narrativeSpeed": "leisurely | deliberate | brisk | rapid",
    "beatFrequency": "low | medium | high",
    "pauseMoments": "present | absent"
  },
  "emotionalTone": {
    "primary": "primary emotional tone",
    "secondary": "secondary emotional tone",
    "intensity": 0.0-1.0,
    "warmth": 0.0-1.0,
    "tension": 0.0-1.0,
    "energy": 0.0-1.0,
    "sophistication": 0.0-1.0
  },
  "brandIdentity": {
    "apparentIndustry": "luxury | tech | fashion | entertainment | corporate | editorial | lifestyle | sports | music | education",
    "brandPersonality": "authoritative | friendly | innovative | traditional | playful | serious | artistic | premium",
    "targetAudienceVibe": "professional | youth | luxury | mass-market | niche | creative",
    "consistency": "coherent | moderate | eclectic"
  },
  "cameraLanguage": {
    "psychologicalEffect": "intimate | distant | observational | immersive | unsettling | empowering | vulnerable",
    "viewerRelationship": "participant | observer | subject | voyeur",
    "powerDynamic": "dominant | submissive | equal | omniscient",
    "spatialAwareness": "disoriented | grounded | floating | expansive | confined"
  },
  "cinematicDescriptors": ["list of 5-8 cinematic keywords describing the overall language"],
  "keyVisualElements": ["list of 5-8 key visual elements"],
  "referenceQuality": 0.0-1.0,
  "motionDesignRelevance": 0.0-1.0
}`

    try {
      const result = await this.providerManager.generate(provider, model, [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: [
          { type: 'text', text: userPrompt },
          { type: 'image_url', image_url: { url: imageUrl, detail: 'high' } }
        ]}
      ], {
        maxTokens: 4096,
        temperature: 0.2,
        responseFormat: { type: 'json_object' }
      })

      if (!result || !result.content) return null
      const cleaned = result.content.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim()
      return JSON.parse(cleaned)
    } catch {
      return null
    }
  }

  async analyzeBatch(references, options = {}) {
    const results = []
    for (const ref of references) {
      results.push(await this.analyze(ref, options))
    }
    return {
      visualAnalyses: results,
      synthesis: this._synthesizeVisual(results),
      analyzedAt: Date.now()
    }
  }

  _synthesizeVisual(analyses) {
    if (analyses.length === 0) return null
    const valid = analyses.filter(a => a && a.composition)
    if (valid.length === 0) return null

    const compositionTypes = {}
    const shotTypes = {}
    const lightingStyles = {}
    const colorGrades = {}
    const emotionalTones = {}
    const impliedPacings = {}
    const brandIndustries = {}

    for (const a of valid) {
      if (a.composition?.structure) compositionTypes[a.composition.structure] = (compositionTypes[a.composition.structure] || 0) + 1
      if (a.cinematicFraming?.shotType) shotTypes[a.cinematicFraming.shotType] = (shotTypes[a.cinematicFraming.shotType] || 0) + 1
      if (a.lighting?.style) lightingStyles[a.lighting.style] = (lightingStyles[a.lighting.style] || 0) + 1
      if (a.colorGrading?.grade) colorGrades[a.colorGrading.grade] = (colorGrades[a.colorGrading.grade] || 0) + 1
      if (a.emotionalTone?.primary) emotionalTones[a.emotionalTone.primary] = (emotionalTones[a.emotionalTone.primary] || 0) + 1
      if (a.pacingCues?.impliedPacing) impliedPacings[a.pacingCues.impliedPacing] = (impliedPacings[a.pacingCues.impliedPacing] || 0) + 1
      if (a.brandIdentity?.apparentIndustry) brandIndustries[a.brandIdentity.apparentIndustry] = (brandIndustries[a.brandIdentity.apparentIndustry] || 0) + 1
    }

    const avgDensity = valid.reduce((s, a) => s + (a.visualDensity?.overallDensity || 0.5), 0) / valid.length
    const avgEmotional = valid.reduce((s, a) => s + (a.emotionalTone?.intensity || 0.5), 0) / valid.length
    const avgCineQuality = valid.reduce((s, a) => s + (a.referenceQuality || 0.5), 0) / valid.length
    const avgMotionRelevance = valid.reduce((s, a) => s + (a.motionDesignRelevance || 0.5), 0) / valid.length

    const allDescriptors = [...new Set(valid.flatMap(a => a.cinematicDescriptors || []))]
    const allElements = [...new Set(valid.flatMap(a => a.keyVisualElements || []))]

    const dominant = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1])[0]?.[0] || 'unknown'

    return {
      referenceCount: valid.length,
      dominantComposition: dominant(compositionTypes),
      dominantShotType: dominant(shotTypes),
      dominantLighting: dominant(lightingStyles),
      dominantColorGrade: dominant(colorGrades),
      dominantEmotionalTone: dominant(emotionalTones),
      dominantPacing: dominant(impliedPacings),
      dominantIndustry: dominant(brandIndustries),
      avgVisualDensity: Math.round(avgDensity * 100) / 100,
      avgEmotionalIntensity: Math.round(avgEmotional * 100) / 100,
      avgReferenceQuality: Math.round(avgCineQuality * 100) / 100,
      avgMotionRelevance: Math.round(avgMotionRelevance * 100) / 100,
      cinematicVocabulary: allDescriptors.slice(0, 20),
      sharedVisualElements: allElements.slice(0, 20),
      compositionDistribution: compositionTypes,
      shotTypeDistribution: shotTypes,
      lightingDistribution: lightingStyles,
      colorGradeDistribution: colorGrades
    }
  }

  _fallbackStructuredAnalysis(reference) {
    const name = ((reference?.name || reference?.caption || reference?.title || '') + ' ' + (reference?.tags || []).join(' ')).toLowerCase()

    const isCinematic = /cinematic|film|movie|trailer|epic|dramatic/i.test(name)
    const isLuxury = /luxury|premium|elegant|high.?end|sophisticated/i.test(name)
    const isMinimal = /minimal|clean|simple|white|modern|sleek/i.test(name)
    const isDark = /dark|black|night|moody|noir|shadow/i.test(name)
    const isTech = /tech|digital|futuristic|neon|cyber|holographic/i.test(name)
    const isOrganic = /organic|natural|fluid|flowing|biophilic|earthy/i.test(name)
    const isBold = /bold|vibrant|colorful|playful|fun|energetic/i.test(name)
    const isEditorial = /editorial|magazine|print|typographic|layout/i.test(name)

    const style = isCinematic ? 'Cinematic Epic' : isLuxury ? 'Premium Elegant' :
      isMinimal ? 'Modern Minimal' : isDark ? 'Dark Atmospheric' :
      isTech ? 'Tech Futuristic' : isOrganic ? 'Organic Natural' :
      isBold ? 'Bold Vibrant' : isEditorial ? 'Editorial Sophisticated' : 'Contemporary'

    return {
      composition: {
        structure: isEditorial ? 'symmetrical' : isMinimal ? 'centered' : isCinematic ? 'rule-of-thirds' : isBold ? 'dynamic-diagonal' : 'layered-depth',
        focalPoint: isCinematic ? 'Central subject with atmospheric framing' : isLuxury ? 'Product-centered with elegant negative space' : isMinimal ? 'Minimal element at focal center' : 'Dynamic visual anchor',
        balance: isMinimal ? 0.9 : isEditorial ? 0.85 : isCinematic ? 0.7 : isBold ? 0.6 : 0.75,
        depthLayers: isMinimal ? 2 : isCinematic ? 4 : isTech ? 3 : isEditorial ? 2 : 3,
        negativeSpace: isMinimal ? 'generous' : isLuxury ? 'generous' : isEditorial ? 'moderate' : isCinematic ? 'moderate' : 'minimal',
        framing: isCinematic ? 'wide' : isLuxury ? 'medium' : isMinimal ? 'wide' : isTech ? 'tight' : 'medium',
        leadingLines: [],
        visualWeight: style
      },
      typography: {
        style: isEditorial ? 'serif' : isMinimal ? 'sans-serif' : isTech ? 'geometric' : isLuxury ? 'serif' : isCinematic ? 'sans-serif' : isBold ? 'display' : 'sans-serif',
        hierarchy: isEditorial ? 'clear' : isMinimal ? 'flat' : isCinematic ? 'clear' : isBold ? 'moderate' : 'moderate',
        weight: isBold ? 'bold' : isLuxury ? 'light' : isEditorial ? 'regular' : isCinematic ? 'bold' : 'regular',
        tracking: isLuxury ? 'wide' : isEditorial ? 'normal' : isTech ? 'tight' : isMinimal ? 'wide' : 'normal',
        treatment: isTech ? 'gradient' : isCinematic ? 'animated' : isEditorial ? 'static' : isMinimal ? 'static' : 'static',
        role: 'primary-headline',
        contrast: isBold ? 0.9 : isLuxury ? 0.3 : isMinimal ? 0.2 : isCinematic ? 0.7 : 0.5,
        readability: isEditorial ? 0.95 : isMinimal ? 0.9 : isLuxury ? 0.7 : isCinematic ? 0.75 : isBold ? 0.65 : 0.8
      },
      cinematicFraming: {
        shotType: isCinematic ? 'wide' : isLuxury ? 'medium' : isMinimal ? 'full' : isTech ? 'close-up' : isEditorial ? 'medium' : 'establishing',
        angle: isCinematic ? 'eye-level' : isDark ? 'low-angle' : isTech ? 'dutch' : isBold ? 'low-angle' : 'eye-level',
        cameraImplication: isCinematic ? 'push-in' : isLuxury ? 'slow-pan' : isTech ? 'tracking' : isMinimal ? 'static' : isOrganic ? 'floating' : 'static',
        depthOfField: isCinematic ? 'shallow' : isLuxury ? 'moderate' : isMinimal ? 'deep' : isEditorial ? 'deep' : 'moderate',
        motionBlur: isCinematic ? 'moderate' : isBold ? 'moderate' : isTech ? 'subtle' : 'none'
      },
      lighting: {
        style: isCinematic ? 'cinematic' : isDark ? 'low-key' : isLuxury ? 'dramatic' : isMinimal ? 'high-key' : isBold ? 'bright' : isEditorial ? 'soft' : 'natural',
        mood: isDark ? 'moody' : isCinematic ? 'atmospheric' : isLuxury ? 'warm' : isMinimal ? 'bright' : isTech ? 'cool' : isOrganic ? 'warm' : 'neutral',
        contrast: isDark ? 0.9 : isCinematic ? 0.8 : isLuxury ? 0.7 : isEditorial ? 0.5 : isMinimal ? 0.3 : 0.6,
        keySource: isCinematic ? 'side' : isLuxury ? 'back' : isEditorial ? 'front' : isMinimal ? 'top' : 'multi-source',
        shadowTreatment: isDark ? 'hard' : isCinematic ? 'soft' : isLuxury ? 'diffused' : isMinimal ? 'none' : isEditorial ? 'soft' : 'diffused',
        colorTemperature: isCinematic ? 'cool' : isDark ? 'cool' : isTech ? 'cool' : isLuxury ? 'warm' : isOrganic ? 'warm' : 'neutral'
      },
      motionImplication: {
        impliedMovement: isCinematic ? 'forward push into depth' : isTech ? 'horizontal pan across interface' : isLuxury ? 'slow vertical drift' : isBold ? 'dynamic diagonal burst' : isOrganic ? 'gentle floating flow' : 'static centered',
        kineticEnergy: isBold ? 0.85 : isTech ? 0.75 : isCinematic ? 0.6 : isOrganic ? 0.35 : isLuxury ? 0.25 : isMinimal ? 0.1 : 0.4,
        momentum: isCinematic ? 'building' : isBold ? 'explosive' : isTech ? 'sustained' : isOrganic ? 'decaying' : isLuxury ? 'static' : 'steady',
        rhythm: isBold ? 'staccato' : isTech ? 'accelerating' : isCinematic ? 'flowing' : isLuxury ? 'decelerating' : isOrganic ? 'flowing' : 'steady',
        transitionImplication: isCinematic ? 'dissolve' : isBold ? 'wipe' : isTech ? 'morph' : isLuxury ? 'fade' : isOrganic ? 'dissolve' : 'cut'
      },
      colorGrading: {
        palette: {
          primary: isLuxury ? '#1a1a1a' : isMinimal ? '#ffffff' : isDark ? '#0a0a0a' : isTech ? '#0a0a2e' : isBold ? '#ff2d55' : isOrganic ? '#2d3436' : isEditorial ? '#2c2c2c' : '#1e1e2e',
          secondary: isLuxury ? '#2d2d2d' : isMinimal ? '#f5f5f5' : isDark ? '#1a1a1a' : isTech ? '#1a1a4e' : isBold ? '#ff6b6b' : isOrganic ? '#636e72' : isEditorial ? '#4a4a4a' : '#2d2d44',
          accent: isLuxury ? '#d4a373' : isTech ? '#00f0ff' : isBold ? '#ffd93d' : isOrganic ? '#6c5ce7' : isCinematic ? '#c9a96e' : isEditorial ? '#e74c3c' : '#c9a96e',
          background: isMinimal ? '#ffffff' : isDark ? '#000000' : isLuxury ? '#0d0d0d' : isTech ? '#05051a' : isEditorial ? '#f8f8f8' : '#1a1a1a'
        },
        scheme: isMinimal ? 'achromatic' : isLuxury ? 'monochromatic' : isBold ? 'complementary' : isTech ? 'split-complementary' : isEditorial ? 'analogous' : isOrganic ? 'analogous' : 'monochromatic',
        saturation: isBold ? 0.9 : isTech ? 0.8 : isCinematic ? 0.5 : isLuxury ? 0.3 : isMinimal ? 0.05 : isOrganic ? 0.4 : 0.5,
        vibrancy: isBold ? 0.95 : isTech ? 0.8 : isCinematic ? 0.5 : isLuxury ? 0.3 : isMinimal ? 0.1 : isOrganic ? 0.4 : 0.45,
        contrast: isDark ? 0.95 : isLuxury ? 0.8 : isCinematic ? 0.75 : isEditorial ? 0.7 : isMinimal ? 0.3 : 0.65,
        grade: isCinematic ? 'teal-orange' : isDark ? 'noir' : isTech ? 'futuristic' : isLuxury ? 'vintage' : isBold ? 'cross-processed' : isEditorial ? 'natural' : isOrganic ? 'natural' : 'natural',
        highlights: isCinematic ? 'cool' : isLuxury ? 'warm' : isTech ? 'cool' : isEditorial ? 'neutral' : 'warm',
        shadows: isCinematic ? 'cool' : isDark ? 'cool' : isLuxury ? 'warm' : isTech ? 'cool' : 'warm'
      },
      visualDensity: {
        overallDensity: isMinimal ? 0.1 : isLuxury ? 0.25 : isEditorial ? 0.35 : isCinematic ? 0.45 : isOrganic ? 0.4 : isTech ? 0.65 : isBold ? 0.7 : 0.4,
        elementCount: isMinimal ? 'minimal' : isLuxury ? 'minimal' : isEditorial ? 'moderate' : isCinematic ? 'moderate' : isBold ? 'complex' : isTech ? 'complex' : 'moderate',
        clutterLevel: isMinimal ? 0.05 : isLuxury ? 0.1 : isEditorial ? 0.2 : isCinematic ? 0.3 : isOrganic ? 0.25 : isTech ? 0.5 : isBold ? 0.6 : 0.3,
        breathingRoom: isMinimal ? 'ample' : isLuxury ? 'ample' : isEditorial ? 'adequate' : isCinematic ? 'adequate' : isTech ? 'tight' : isBold ? 'tight' : 'adequate',
        informationDensity: isMinimal ? 'low' : isLuxury ? 'low' : isEditorial ? 'medium' : isCinematic ? 'medium' : isTech ? 'high' : isBold ? 'high' : 'medium'
      },
      pacingCues: {
        impliedPacing: isCinematic ? 'slow' : isDark ? 'slow' : isLuxury ? 'slow' : isOrganic ? 'moderate' : isEditorial ? 'moderate' : isTech ? 'fast' : isBold ? 'dynamic' : 'moderate',
        narrativeSpeed: isCinematic ? 'deliberate' : isLuxury ? 'leisurely' : isMinimal ? 'leisurely' : isBold ? 'rapid' : isTech ? 'brisk' : isOrganic ? 'deliberate' : 'moderate',
        beatFrequency: isBold ? 'high' : isTech ? 'high' : isCinematic ? 'medium' : isLuxury ? 'low' : isMinimal ? 'low' : isEditorial ? 'medium' : 'medium',
        pauseMoments: isCinematic ? 'present' : isLuxury ? 'present' : isMinimal ? 'present' : isBold ? 'absent' : isTech ? 'absent' : 'present'
      },
      emotionalTone: {
        primary: isCinematic ? 'Epic inspiration' : isLuxury ? 'Sophisticated desire' : isDark ? 'Intense mystery' : isTech ? 'Excited innovation' : isBold ? 'Playful energy' : isMinimal ? 'Calm clarity' : isEditorial ? 'Intellectual authority' : isOrganic ? 'Peaceful harmony' : 'Professional confidence',
        secondary: isCinematic ? 'Awe' : isLuxury ? 'Aspiration' : isDark ? 'Tension' : isTech ? 'Curiosity' : isBold ? 'Joy' : isMinimal ? 'Serenity' : isEditorial ? 'Trust' : isOrganic ? 'Contentment' : 'Reliability',
        intensity: isDark ? 0.85 : isCinematic ? 0.8 : isBold ? 0.75 : isTech ? 0.7 : isLuxury ? 0.4 : isEditorial ? 0.35 : isOrganic ? 0.3 : isMinimal ? 0.2 : 0.5,
        warmth: isLuxury ? 0.7 : isOrganic ? 0.8 : isEditorial ? 0.5 : isCinematic ? 0.4 : isTech ? 0.2 : isDark ? 0.15 : isMinimal ? 0.5 : isBold ? 0.6 : 0.5,
        tension: isDark ? 0.9 : isCinematic ? 0.6 : isTech ? 0.45 : isBold ? 0.3 : isLuxury ? 0.2 : isEditorial ? 0.15 : isOrganic ? 0.1 : isMinimal ? 0.05 : 0.3,
        energy: isBold ? 0.9 : isTech ? 0.8 : isCinematic ? 0.6 : isDark ? 0.5 : isLuxury ? 0.2 : isEditorial ? 0.3 : isOrganic ? 0.25 : isMinimal ? 0.1 : 0.4,
        sophistication: isLuxury ? 0.95 : isEditorial ? 0.85 : isCinematic ? 0.8 : isMinimal ? 0.7 : isDark ? 0.6 : isTech ? 0.55 : isOrganic ? 0.5 : isBold ? 0.3 : 0.6
      },
      brandIdentity: {
        apparentIndustry: isCinematic ? 'entertainment' : isLuxury ? 'luxury' : isTech ? 'tech' : isEditorial ? 'editorial' : isOrganic ? 'lifestyle' : isBold ? 'sports' : isDark ? 'fashion' : isMinimal ? 'corporate' : 'creative',
        brandPersonality: isLuxury ? 'premium' : isTech ? 'innovative' : isMinimal ? 'modern' : isEditorial ? 'authoritative' : isBold ? 'playful' : isCinematic ? 'dramatic' : isOrganic ? 'friendly' : isDark ? 'edgy' : 'professional',
        targetAudienceVibe: isLuxury ? 'luxury' : isTech ? 'professional' : isCinematic ? 'mass-market' : isEditorial ? 'professional' : isBold ? 'youth' : isOrganic ? 'creative' : isDark ? 'niche' : isMinimal ? 'professional' : 'creative',
        consistency: isMinimal ? 'coherent' : isEditorial ? 'coherent' : isLuxury ? 'coherent' : isTech ? 'moderate' : isCinematic ? 'moderate' : isBold ? 'eclectic' : isOrganic ? 'coherent' : 'moderate'
      },
      cameraLanguage: {
        psychologicalEffect: isCinematic ? 'immersive' : isLuxury ? 'intimate' : isTech ? 'observational' : isBold ? 'empowering' : isDark ? 'unsettling' : isMinimal ? 'distant' : 'observational',
        viewerRelationship: isCinematic ? 'participant' : isLuxury ? 'observer' : isTech ? 'user' : isEditorial ? 'observer' : isBold ? 'participant' : 'observer',
        powerDynamic: isCinematic ? 'omniscient' : isDark ? 'dominant' : isLuxury ? 'equal' : isTech ? 'equal' : isMinimal ? 'equal' : 'equal',
        spatialAwareness: isCinematic ? 'expansive' : isTech ? 'confined' : isLuxury ? 'grounded' : isBold ? 'expansive' : isMinimal ? 'floating' : 'grounded'
      },
      cinematicDescriptors: [
        isCinematic ? 'cinematic_depth' : null,
        isLuxury ? 'premium_slow' : null,
        isDark ? 'moody_atmosphere' : null,
        isTech ? 'digital_kinetic' : null,
        isMinimal ? 'clean_minimal' : null,
        isBold ? 'energetic_vibrant' : null,
        isEditorial ? 'editorial_refined' : null,
        isOrganic ? 'organic_fluid' : null,
        'visual_hierarchy', 'balanced_composition'
      ].filter(Boolean),
      keyVisualElements: [
        isCinematic ? 'depth_layering' : null,
        isLuxury ? 'negative_space' : null,
        isTech ? 'grid_system' : null,
        isBold ? 'color_contrast' : null,
        isMinimal ? 'typographic_purity' : null,
        isEditorial ? 'typographic_grid' : null,
        'color_block', 'textural_detail'
      ].filter(Boolean),
      referenceQuality: isCinematic || isLuxury || isEditorial ? 0.7 : isMinimal || isTech ? 0.6 : 0.55,
      motionDesignRelevance: isCinematic || isBold || isTech ? 0.8 : isLuxury || isEditorial ? 0.65 : isMinimal ? 0.5 : 0.6,
      _source: 'local'
    }
  }

  _checkCache(key) {
    const cached = this.analysisCache.get(key)
    if (cached && Date.now() - cached.timestamp < this.cacheTtl) return cached.data
    return null
  }

  _cacheResult(key, data) {
    if (this.analysisCache.size > 300) {
      const first = this.analysisCache.keys().next().value
      this.analysisCache.delete(first)
    }
    this.analysisCache.set(key, { data, timestamp: Date.now() })
  }

  destroy() {
    this.analysisCache.clear()
  }
}

module.exports = { VisualReferenceAnalysisEngine }
