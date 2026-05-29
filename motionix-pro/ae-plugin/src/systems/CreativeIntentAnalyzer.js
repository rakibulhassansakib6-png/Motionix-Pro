// CreativeIntentAnalyzer - Analyzes user intent, classifies creative goals, extracts direction from prompts
export class CreativeIntentAnalyzer {
  constructor(plugin) {
    this.plugin = plugin
  }

  async initialize() { return this }

  analyze(prompt, context) {
    const cleaned = (prompt || '').toLowerCase().trim()
    return {
      genre: this._classifyGenre(cleaned, context),
      goals: this._extractGoals(cleaned),
      tone: this._extractTone(cleaned),
      complexity: this._estimateComplexity(cleaned, context),
      constraints: this._extractConstraints(cleaned),
      direction: this._synthesizeDirection(cleaned)
    }
  }

  _classifyGenre(prompt, context) {
    if (/cinematic|film|movie|trailer|epic|theatrical/i.test(prompt)) return 'cinematic'
    if (/product|launch|reveal|showcase|premium|luxury/i.test(prompt)) return 'product_reveal'
    if (/social|instagram|tiktok|reel|story|short/i.test(prompt)) return 'social_media'
    if (/ui|interface|app|dashboard|hud/i.test(prompt)) return 'ui_motion'
    if (/typography|type|text|kinetic|lettering/i.test(prompt)) return 'kinetic_type'
    if (/logo|brand|identity|intro/i.test(prompt)) return 'brand_intro'
    if (/tech|technology|futuristic|sci-fi|digital/i.test(prompt)) return 'tech_futurism'
    if (/minimal|clean|simple|apple|elegant/i.test(prompt)) return 'apple_minimal'
    if (/energy|hype|explosive|intense|impact/i.test(prompt)) return 'high_energy'
    if (/story|narrative|journey|experience/i.test(prompt)) return 'storytelling'
    if (context?.genre) return context.genre
    return 'cinematic'
  }

  _extractGoals(prompt) {
    const goals = []
    if (/introduce|introduction|welcome|opening/i.test(prompt)) goals.push('introduce')
    if (/explain|demonstrate|showcase|highlight/i.test(prompt)) goals.push('demonstrate')
    if (/sell|convert|persuade|convince|cta/i.test(prompt)) goals.push('convert')
    if (/inspire|inspire|emotion|feel|move/i.test(prompt)) goals.push('inspire')
    if (/educate|teach|learn|inform|tutorial/i.test(prompt)) goals.push('educate')
    if (/entertain|fun|exciting|thrill/i.test(prompt)) goals.push('entertain')
    if (goals.length === 0) goals.push('impress')
    return goals
  }

  _extractTone(prompt) {
    return {
      formal: /professional|corporate|formal|serious|official/i.test(prompt) ? 0.8 : 0.2,
      playful: /fun|playful|whimsical|bouncy|cheerful/i.test(prompt) ? 0.8 : 0.2,
      dramatic: /dramatic|intense|epic|powerful|bold/i.test(prompt) ? 0.8 : 0.3,
      elegant: /elegant|luxury|premium|sophisticated|refined/i.test(prompt) ? 0.8 : 0.3,
      minimal: /minimal|clean|simple|subtle|understated/i.test(prompt) ? 0.8 : 0.3,
      futuristic: /futuristic|tech|digital|cyber|neon/i.test(prompt) ? 0.8 : 0.2,
      raw: /raw|gritty|brutal|rough|urban/i.test(prompt) ? 0.7 : 0.1
    }
  }

  _estimateComplexity(prompt, context) {
    const factors = []
    if (/multi|sequence|story|journey|series/i.test(prompt)) factors.push(0.4)
    if (/detailed|complex|elaborate|rich|layered/i.test(prompt)) factors.push(0.3)
    if (/simple|quick|fast|brief|short/i.test(prompt)) factors.push(-0.3)
    if (context?.sceneCount > 3) factors.push(0.3)
    if (context?.layerCount > 10) factors.push(0.2)
    const score = 0.4 + factors.reduce((s, f) => s + f, 0)
    return Math.max(0.1, Math.min(1.0, score))
  }

  _extractConstraints(prompt) {
    const constraints = {}
    const durMatch = prompt.match(/(\d+)\s*(?:second|sec|s)/i)
    if (durMatch) constraints.maxDuration = parseInt(durMatch[1])
    if (/loop|repeat|seamless|infinite/i.test(prompt)) constraints.looping = true
    if (/dark|black/i.test(prompt)) constraints.background = 'dark'
    if (/light|white|bright/i.test(prompt)) constraints.background = 'light'
    if (/vertical|portrait|9:16|phone/i.test(prompt)) constraints.aspect = '9:16'
    if (/square|1:1|instagram\s*post/i.test(prompt)) constraints.aspect = '1:1'
    return constraints
  }

  _synthesizeDirection(prompt) {
    const signals = []
    if (/smooth|flow|fluid|seamless/i.test(prompt)) signals.push('smooth_motion')
    if (/dynamic|energy|fast|rapid/i.test(prompt)) signals.push('dynamic_energy')
    if (/slow|gentle|calm|peaceful/i.test(prompt)) signals.push('gentle_pacing')
    if (/contrast|stark|bold|striking/i.test(prompt)) signals.push('high_contrast')
    if (/gradient|blend|transition/i.test(prompt)) signals.push('gradient_blend')
    if (/depth|3d|parallax|layers/i.test(prompt)) signals.push('depth_layering')
    if (/glow|neon|light|illuminated/i.test(prompt)) signals.push('luminescent')
    if (/grain|texture|noise|organic/i.test(prompt)) signals.push('textured')
    return signals.length > 0 ? signals : ['balanced_default']
  }

  destroy() {}
}