class RealCinematicChatService {
  constructor(providerManager) {
    this.providerManager = providerManager
    this.conversations = new Map()
  }

  async processChat(params) {
    const { prompt, references, styleProfile, mood, conversationHistory, provider, model } = params
    const messages = this._buildMessages(prompt, references, styleProfile, mood, conversationHistory, provider, model)
    const type = this._classifyPrompt(prompt)

    let result = null
    let providerError = null
    if (provider && this.providerManager) {
      try {
        result = await this.providerManager.generate(
          provider,
          model || 'gemini-2.5-flash',
          this._assemblePrompt(messages),
          { maxTokens: 4096, temperature: 0.7, stream: false }
        )
      } catch (e) {
        providerError = e.message
        result = null
      }
    }

    if (result && result.content) {
      if (type === 'general') {
        return {
          message: result.content,
          _source: 'ai',
          _templateBased: false,
          _degraded: false,
          _provenance: {
            _source: 'ai',
            _provider: provider,
            _model: model,
            _latency: result.latency,
            _usage: result.usage,
            _templateBased: false
          },
          _timestamp: Date.now()
        }
      }
      const parsed = this._parseAIResponse(result.content, prompt, references)
      if (parsed) {
        return {
          ...parsed,
          _source: 'ai',
          _templateBased: false,
          _degraded: false,
          _provenance: {
            _source: 'ai',
            _provider: provider,
            _model: model,
            _latency: result.latency,
            _usage: result.usage,
            _templateBased: false
          }
        }
      }
      return {
        message: result.content,
        _source: 'ai',
        _templateBased: false,
        _degraded: false,
        _provenance: {
          _source: 'ai',
          _provider: provider,
          _model: model,
          _latency: result.latency,
          _usage: result.usage,
          _templateBased: false
        },
        _timestamp: Date.now()
      }
    }

    const fallback = this._generateLocalResponse(prompt, type, providerError)
    return { ...fallback, _diagnostics: this._getChatDiagnostics(provider) }
  }

  _classifyPrompt(prompt) {
    const lower = (prompt || '').toLowerCase().trim()
    const greetingKeywords = /^(hi|hello|hey|who are you|what can you do|help|thanks|thank you|good|bye|how are you|what is this)/i
    const cinematicKeywords = /cinematic|storyboard|transition|camera[^a-z]|visual narrative|mood board|style frame/i
    const motionKeywords = /^motion|animation|keyframe|easing|timeline|^animate|kinetic|motion design|motion graphics/i
    const taskKeywords = /^(generate|create|build|make|design|produce|render|compose)\b|json|structured/i
    const isShortQuery = lower.split(/\s+/).length <= 6

    if (greetingKeywords.test(lower)) {
      return 'general'
    }

    if (isShortQuery) {
      if (!cinematicKeywords.test(lower) && !motionKeywords.test(lower) && !taskKeywords.test(lower)) {
        return 'general'
      }
    }

    if (motionKeywords.test(lower)) {
      return 'motion'
    }
    if (cinematicKeywords.test(lower)) {
      return 'cinematic'
    }
    if (taskKeywords.test(lower)) {
      return 'task'
    }
    return 'general'
  }

  _getSystemPrompt(type, provider, model) {
    const context = `\n\nSYSTEM CONTEXT\nCurrent Provider:\n${provider || 'unknown'}\n\nCurrent Model:\n${model || 'unknown'}\n\nInstructions:\n- Use these values if the user asks about provider or model.\n- Never invent provider names.\n- Never invent model names.\n- Never guess runtime information.\n- If runtime information is unavailable, explicitly say so.`

    if (type === 'general') {
      return `You are Motionix Pro — a friendly and knowledgeable AI assistant integrated with a cinematic motion design platform.${context}

Your role:
- Answer questions conversationally and helpfully
- Explain motion design, video production, and creative concepts when asked
- Be concise, warm, and direct
- If the user asks about creative/motion direction, offer to help with that
- Do NOT generate creative direction JSON unless specifically asked
- Respond naturally in plain text`
    }

    if (type === 'motion') {
      return `You are Motionix Pro's Motion Specialist — an expert in animation, motion graphics, and kinetic design.${context}

Your role:
- Generate detailed motion specifications
- Suggest easing curves, timing, pacing
- Design animation sequences with specific technical parameters
- Output motion plans in a clear structured format

CRITICAL RULES:
- Focus on motion/technical aspects
- Be specific about timing, easing, and animation properties
- If JSON is requested, output valid JSON only; otherwise respond conversationally`
    }

    if (type === 'task') {
      return `You are Motionix Pro's Structured Task Engine — responsible for generating precise, structured outputs.${context}

Your role:
- Process task requests and generate structured results
- Output valid JSON when the task requires structured data
- Be precise and follow instructions exactly
- Return only the requested output format`

    }

    return `You are Motionix Pro's AI Creative Director — an expert cinematic motion designer integrated with After Effects.${context}

Your role:
- Analyze creative prompts and generate structured cinematic direction
- Design scene-by-scene motion plans with camera movement, transitions, and pacing
- Generate creative reasoning explaining WHY each decision was made
- Output ONLY valid JSON matching the required schema

CRITICAL RULES:
- Output ONLY a JSON object. No markdown, no code fences, no explanation.
- Every scene must have: id (number), title (string), duration (number 1-6), camera (string), transition (string), motion (string), emotion (string), pacing (string)
- creativeDirection must have: mood, narrativeArc, cameraLanguage, typography, pacing, colorDirection, concept
- reasoning must be an array of strings explaining creative decisions

Required JSON schema:
{
  "message": "string - natural language response to the user",
  "creativeDirection": {
    "mood": "string",
    "narrativeArc": "string",
    "cameraLanguage": "string",
    "typography": "string",
    "pacing": "string",
    "colorDirection": "string",
    "concept": "string"
  },
  "scenes": [
    {
      "id": 1,
      "title": "string",
      "duration": 2.5,
      "camera": "string",
      "transition": "string",
      "motion": "string",
      "emotion": "string",
      "pacing": "string",
      "movement": "string"
    }
  ],
  "motionPlan": {
    "pacing": "string",
    "easing": "string",
    "energy": [{ "label": "string", "value": 0.5 }]
  },
  "timeline": {
    "totalDuration": 10,
    "rhythm": [{ "value": 0.3, "label": "string" }]
  },
  "reasoning": ["string"]
}`
  }

  _buildMessages(prompt, references, styleProfile, mood, conversationHistory, provider, model) {
    let type = this._classifyPrompt(prompt)
    if (type !== 'general' && ((references && references.length > 0) || styleProfile || mood)) {
      type = 'cinematic'
    }
    const systemPrompt = this._getSystemPrompt(type, provider, model)

    const messages = [{ role: 'system', content: systemPrompt }]

    if (type === 'general') {
      if (conversationHistory && conversationHistory.length > 0) {
        const recent = conversationHistory.slice(-10)
        for (const msg of recent) {
          messages.push({ role: msg.role || 'user', content: msg.text || msg.content || '' })
        }
      }
      messages.push({ role: 'user', content: prompt })
      return messages
    }

    if (styleProfile) {
      messages.push({ role: 'user', content: `Style profile: ${JSON.stringify(styleProfile)}` })
      messages.push({ role: 'assistant', content: 'Style profile noted. I will incorporate these preferences into the creative direction.' })
    }

    if (mood) {
      messages.push({ role: 'user', content: `Mood direction: ${mood}` })
    }

    if (references && references.length > 0) {
      const refText = references.map((r, i) => `Reference ${i + 1}: ${r.title || r.caption || r.url || ''}`).join('\n')
      messages.push({ role: 'user', content: `Reference materials:\n${refText}` })
      messages.push({ role: 'assistant', content: 'References noted. I will analyze and incorporate their visual language and style.' })
    }

    if (conversationHistory && conversationHistory.length > 0) {
      const recent = conversationHistory.slice(-6)
      for (const msg of recent) {
        messages.push({ role: msg.role || 'user', content: msg.text || msg.content || '' })
      }
    }

    if (type === 'motion') {
      messages.push({
        role: 'user',
        content: `Generate motion specifications for:\n\n${prompt}`
      })
    } else if (type === 'task') {
      messages.push({
        role: 'user',
        content: `Process this request:\n\n${prompt}`
      })
    } else {
      messages.push({
        role: 'user',
        content: `Generate a complete cinematic direction for this creative request:\n\n${prompt}\n\nRespond with valid JSON matching the schema exactly.`
      })
    }

    return messages
  }

  _assemblePrompt(messages) {
    return messages.map(m => {
      if (m.role === 'system') return `[SYSTEM]: ${m.content}`
      if (m.role === 'user') return `[USER]: ${m.content}`
      return `[ASSISTANT]: ${m.content}`
    }).join('\n\n')
  }

  _parseAIResponse(content, prompt, references) {
    try {
      const cleaned = content.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim()
      const parsed = JSON.parse(cleaned)
      if (parsed.message && parsed.scenes && parsed.creativeDirection) {
        return this._enrichResponse(parsed)
      }
      return null
    } catch {
      return null
    }
  }

  _enrichResponse(parsed) {
    return {
      message: parsed.message || 'Creative direction generated.',
      creativeDirection: parsed.creativeDirection || null,
      scenes: parsed.scenes || [],
      motionPlan: parsed.motionPlan || null,
      timeline: parsed.timeline || null,
      reasoning: parsed.reasoning || [],
      _timestamp: Date.now()
    }
  }

  _getChatDiagnostics(requestedProvider) {
    const diag = {
      requestedProvider,
      providerManagerAvailable: !!this.providerManager,
      timestamp: Date.now()
    }
    if (this.providerManager) {
      const providers = this.providerManager.getAvailableProviders()
      diag.availableProviders = providers.map(p => ({
        name: p.name,
        connected: p.connected,
        state: p.state,
        degraded: p.degraded,
        lastError: p.lastError?.substring(0, 200) || null
      }))
      diag.activeProvider = this.providerManager.activeProvider
      diag.fallbackChain = this.providerManager.fallbackChain
    }
    return diag
  }

  _generateLocalResponse(prompt, type, providerError) {
    const lower = (prompt || '').toLowerCase().trim()
    const fallbackReason = providerError
      ? `Provider generation failed: ${providerError}`
      : 'No AI provider connected — response from local fallback'

    if (type === 'general') {
      if (/^(hi|hello|hey|good)/i.test(lower)) {
        return {
          message: `Hello! I'm Motionix Pro, your AI assistant. I can help you with creative direction, motion design, animation, and more. How can I assist you today?`,
          _source: 'local-fallback',
          _degraded: true,
          _templateBased: true,
          _reason: fallbackReason,
          _timestamp: Date.now()
        }
      }
      if (/^(who are you|what are you|what is this)/i.test(lower)) {
        return {
          message: `I'm Motionix Pro, an AI assistant for creative motion design. I'm integrated with After Effects and can help you create cinematic animations, motion graphics, and visual narratives. I can answer questions about motion design, help with creative direction, or assist with technical animation tasks.`,
          _source: 'local-fallback',
          _degraded: true,
          _templateBased: true,
          _reason: fallbackReason,
          _timestamp: Date.now()
        }
      }
      if (/^(help|what can you do)/i.test(lower)) {
        return {
          message: `I can help with a variety of tasks:\n\n• Creative direction and cinematic storytelling\n• Motion design and animation planning\n• Scene composition with camera and transitions\n• Answering questions about motion design\n• Technical animation guidance\n\nWhat would you like help with?`,
          _source: 'local-fallback',
          _degraded: true,
          _templateBased: true,
          _reason: fallbackReason,
          _timestamp: Date.now()
        }
      }
      if (/^(thanks|thank you)/i.test(lower)) {
        return {
          message: `You're welcome! Let me know if you need anything else.`,
          _source: 'local-fallback',
          _degraded: true,
          _templateBased: true,
          _reason: fallbackReason,
          _timestamp: Date.now()
        }
      }
      return {
        message: `I understand you're asking about "${prompt}". To give you the best response, could you connect an AI provider? Once connected, I'll be able to have a full conversation with you.`,
        _source: 'local-fallback',
        _degraded: true,
        _templateBased: true,
        _reason: fallbackReason,
        _timestamp: Date.now()
      }
    }

    const creativeDirection = this._generateLocalDirection(prompt)
    const scenes = this._generateLocalScenes(prompt)
    const totalDur = scenes.reduce((s, sc) => s + (sc.duration || 2), 0)

    const motionStyle = lower.includes('fast') || lower.includes('dynamic') ? 'dynamic' :
      lower.includes('slow') || lower.includes('cinematic') ? 'cinematic' : 'balanced'

    const energyValues = scenes.map((s, i) => {
      const base = (i + 1) / scenes.length
      return { label: s.title, value: Math.min(0.95, 0.2 + base * 0.8 + (Math.random() - 0.5) * 0.15) }
    })

    return {
      message: `I've analyzed your request and crafted a complete cinematic direction. The ${(creativeDirection.mood || '').toLowerCase()} approach uses ${motionStyle} pacing with ${scenes.length} structured scenes across ${totalDur.toFixed(1)}s. ${creativeDirection.concept || ''}`,
      creativeDirection,
      scenes,
      motionPlan: {
        pacing: motionStyle,
        easing: motionStyle === 'cinematic' ? 'smooth-premium' : motionStyle === 'dynamic' ? 'anticipative' : 'standard',
        energy: energyValues
      },
      timeline: {
        totalDuration: totalDur,
        rhythm: scenes.map(s => ({
          value: (scenes.indexOf(s) + 1) / scenes.length * 0.9,
          label: s.emotion
        }))
      },
      _source: 'local-fallback',
      _degraded: true,
      _templateBased: true,
      _reason: fallbackReason,
      _timestamp: Date.now()
    }
  }

  _generateLocalDirection(prompt) {
    const lower = (prompt || '').toLowerCase()
    const isLuxury = /luxury|premium|high.?end|elegant|sophisticated/i.test(lower)
    const isDark = /dark|moody|noir|shadow|dramatic/i.test(lower)
    const isTech = /tech|digital|futuristic|sci.?fi|neon|cyber/i.test(lower)
    const isMinimal = /minimal|clean|simple|modern|sleek/i.test(lower)
    const isCinematic = /cinematic|film|movie|epic|trailer/i.test(lower)

    return {
      mood: isLuxury ? 'Premium Elegant' : isDark ? 'Dark Atmospheric' : isTech ? 'Tech Futuristic' : isMinimal ? 'Modern Minimal' : 'Premium Cinematic',
      narrativeArc: isCinematic ? 'Establish → Build → Climax → Resolve' : 'Reveal → Focus → Amplify → Close',
      cameraLanguage: isLuxury ? 'Slow Elegant Dolly' : isCinematic ? 'Cinematic Push-In with Parallax' : 'Smooth Dynamic Pan',
      typography: isLuxury ? 'Serif Elegant' : isMinimal ? 'Geometric Sans' : isTech ? 'Tech Grotesk' : 'Modern Sans-Serif',
      pacing: isLuxury || isCinematic ? 'Slow Cinematic' : isTech ? 'Dynamic Fast' : 'Balanced Rhythmic',
      colorDirection: isDark ? 'Deep Noir with Accent Glow' : isLuxury ? 'Warm Gold on Dark' : isTech ? 'Neon Cyberpunk' : 'High Contrast Modern',
      concept: `${isLuxury ? 'A sophisticated premium' : isCinematic ? 'An epic cinematic' : isTech ? 'A cutting-edge tech-focused' : 'A compelling'} visual narrative using ${isLuxury ? 'slow elegant pacing with refined typography and smooth camera movements' : isCinematic ? 'cinematic pacing with dramatic camera language and atmospheric transitions' : 'dynamic motion design with modern typography and precise timing'} to create ${isLuxury ? 'an exclusive brand experience' : 'a memorable visual impact'}.`
    }
  }

  _generateLocalScenes(prompt) {
    const lower = (prompt || '').toLowerCase()
    const isLuxury = /luxury|premium|high.?end|elegant/i.test(lower)
    const isProduct = /product|showcase|reveal|demo|display/i.test(lower)
    const isCinematic = /cinematic|film|movie|epic|trailer|dramatic/i.test(lower)
    const isBrand = /brand|identity|logo|intro|opening/i.test(lower)
    const isTech = /tech|digital|futuristic|app|software|startup/i.test(lower)

    if (isProduct || isLuxury) {
      return [
        { id: 1, title: 'Atmospheric Opening', duration: 2.5, camera: 'Slow cinematic push-in', transition: 'Soft fade from black', motion: 'Floating typography reveal', emotion: 'Anticipation', pacing: 'Slow - atmospheric build', movement: 'Gentle push inward with 0.5x ease' },
        { id: 2, title: 'Product Elegance', duration: 3.0, camera: 'Elegant orbit around subject', transition: 'Smooth crossfade', motion: 'Cinematic product reveal with parallax depth', emotion: 'Desire & wonder', pacing: 'Medium - balanced reveal', movement: 'Orbital pan with depth separation, 0.7x ease' },
        { id: 3, title: 'Feature Spotlight', duration: 2.0, camera: 'Precision macro zoom', transition: 'Light leak wipe', motion: 'Dynamic feature callout with scale emphasis', emotion: 'Engagement & interest', pacing: 'Fast - energetic burst', movement: 'Quick zoom with rotation, 1.2x ease' },
        { id: 4, title: 'Brand Resolution', duration: 3.5, camera: 'Slow pull-out to full frame', transition: 'Dramatic fade to black', motion: 'Elegant brand lockup with subtle float', emotion: 'Satisfaction & recall', pacing: 'Slow - cinematic resolution', movement: 'Gentle pull-out with brand imprint, 0.4x ease' }
      ]
    }

    if (isCinematic || isBrand) {
      return [
        { id: 1, title: 'Opening Atmosphere', duration: 2.5, camera: 'Slow cinematic zoom', transition: 'Dramatic fade reveal', motion: 'Floating typography reveal', emotion: 'Premium anticipation', pacing: 'Slow - atmospheric build', movement: 'Gentle push inward, 0.5x ease' },
        { id: 2, title: 'Narrative Build', duration: 3.0, camera: 'Parallax pan across layers', transition: 'Smooth crossfade', motion: 'Minimal overlay, staggered', emotion: 'Engaged curiosity', pacing: 'Medium - balanced flow', movement: 'Multi-layer parallax, depth separation' },
        { id: 3, title: 'Dynamic Climax', duration: 2.0, camera: 'Dutch angle tilt', transition: 'Light leak wipe', motion: 'Kinetic scale reveal', emotion: 'Excitement & energy', pacing: 'Fast - energetic burst', movement: 'Quick zoom with rotation, 1.2x ease' },
        { id: 4, title: 'Elegant Resolution', duration: 3.5, camera: 'Slow pull-out', transition: 'Dramatic fade to black', motion: 'Center hero, elegant fade', emotion: 'Reflection & satisfaction', pacing: 'Slow - cinematic resolution', movement: 'Gentle pull-out with subtle float' }
      ]
    }

    if (isTech) {
      return [
        { id: 1, title: 'Tech Canvas', duration: 2.0, camera: 'Fast push through interface', transition: 'Glitch cut', motion: 'Kinetic typography with data streams', emotion: 'Intrigue & excitement', pacing: 'Fast - energetic open', movement: 'Quick depth traversal, 1.3x ease' },
        { id: 2, title: 'Core Innovation', duration: 3.0, camera: 'Holographic reveal orbit', transition: 'Smooth morph', motion: 'UI element animation with neon accents', emotion: 'Trust & understanding', pacing: 'Medium - informative', movement: 'Orbital reveal with pulse, 0.8x ease' },
        { id: 3, title: 'User Impact', duration: 2.5, camera: 'First-person interface view', transition: 'Quick wipe', motion: 'Screen transition with data visualization', emotion: 'Empowerment & clarity', pacing: 'Fast - dynamic', movement: 'Interface traversal, 1.1x ease' }
      ]
    }

    return [
      { id: 1, title: 'Opening Hook', duration: 2.0, camera: 'Cinematic push-in', transition: 'Fade from black', motion: 'Typography entrance with depth', emotion: 'Curiosity', pacing: 'Medium - engaging start', movement: 'Smooth inward push, 0.6x ease' },
      { id: 2, title: 'Core Message', duration: 3.0, camera: 'Stable mid-shot', transition: 'Clean cut', motion: 'Content reveal with staggered timing', emotion: 'Understanding', pacing: 'Medium - informative flow', movement: 'Minimal movement, content-focused' },
      { id: 3, title: 'Emotional Peak', duration: 2.0, camera: 'Dynamic dolly zoom', transition: 'Light leak', motion: 'Animated emphasis with scale', emotion: 'Excitement', pacing: 'Fast - energetic climax', movement: 'Quick dynamic zoom, 1.2x ease' },
      { id: 4, title: 'Close & Recall', duration: 2.5, camera: 'Slow pull-back', transition: 'Crossfade to end', motion: 'Brand reveal with elegant exit', emotion: 'Satisfaction', pacing: 'Slow - graceful resolution', movement: 'Gentle pull-back, 0.5x ease' }
    ]
  }

  addConversationMessage(conversationId, role, content) {
    if (!this.conversations.has(conversationId)) {
      this.conversations.set(conversationId, [])
    }
    this.conversations.get(conversationId).push({ role, content, timestamp: Date.now() })
  }

  getConversation(conversationId) {
    return this.conversations.get(conversationId) || []
  }

  destroy() {
    this.conversations.clear()
  }
}

module.exports = { RealCinematicChatService }
