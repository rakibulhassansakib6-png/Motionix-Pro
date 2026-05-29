class CinematicKnowledgeGraph {
  constructor() {
    this.nodes = new Map()
    this.edges = new Map()
    this._initializeBaseKnowledge()
  }

  _initializeBaseKnowledge() {
    this._addNode('style:premium-elegant', 'style', { name: 'Premium Elegant', category: 'luxury', energy: 0.25, pace: 'slow', confidence: 0.9 })
    this._addNode('style:modern-minimal', 'style', { name: 'Modern Minimal', category: 'minimal', energy: 0.15, pace: 'slow', confidence: 0.9 })
    this._addNode('style:dark-atmospheric', 'style', { name: 'Dark Atmospheric', category: 'dark', energy: 0.6, pace: 'slow', confidence: 0.85 })
    this._addNode('style:tech-futuristic', 'style', { name: 'Tech Futuristic', category: 'tech', energy: 0.8, pace: 'fast', confidence: 0.85 })
    this._addNode('style:cinematic-epic', 'style', { name: 'Cinematic Epic', category: 'cinematic', energy: 0.65, pace: 'moderate', confidence: 0.9 })
    this._addNode('style:bold-vibrant', 'style', { name: 'Bold Vibrant', category: 'energetic', energy: 0.9, pace: 'fast', confidence: 0.8 })
    this._addNode('style:organic-natural', 'style', { name: 'Organic Natural', category: 'natural', energy: 0.35, pace: 'moderate', confidence: 0.8 })
    this._addNode('style:editorial-sophisticated', 'style', { name: 'Editorial Sophisticated', category: 'editorial', energy: 0.3, pace: 'moderate', confidence: 0.85 })

    this._addNode('pacing:slow-cinematic', 'pacing', { name: 'Slow Cinematic', duration: '3-6s per scene', feel: 'premium, immersive', confidence: 0.9 })
    this._addNode('pacing:moderate-balanced', 'pacing', { name: 'Moderate Balanced', duration: '2-3s per scene', feel: 'professional, narrative', confidence: 0.9 })
    this._addNode('pacing:fast-dynamic', 'pacing', { name: 'Fast Dynamic', duration: '1-2s per scene', feel: 'energetic, urgent', confidence: 0.85 })
    this._addNode('pacing:rhythmic-pulse', 'pacing', { name: 'Rhythmic Pulse', duration: 'beat-synced', feel: 'musical, engaging', confidence: 0.8 })

    this._addNode('transition:fade', 'transition', { name: 'Fade', energy: 0.2, use: 'emotional, time-passage', confidence: 0.9 })
    this._addNode('transition:dissolve', 'transition', { name: 'Dissolve', energy: 0.25, use: 'soft-blend, continuity', confidence: 0.85 })
    this._addNode('transition:wipe', 'transition', { name: 'Wipe', energy: 0.7, use: 'dynamic, scene-change', confidence: 0.8 })
    this._addNode('transition:morph', 'transition', { name: 'Morph', energy: 0.4, use: 'fluid, transformative', confidence: 0.85 })
    this._addNode('transition:glitch', 'transition', { name: 'Glitch', energy: 0.85, use: 'digital, disruptive', confidence: 0.75 })
    this._addNode('transition:cut', 'transition', { name: 'Hard Cut', energy: 0.5, use: 'direct, decisive', confidence: 0.9 })
    this._addNode('transition:light-leak', 'transition', { name: 'Light Leak', energy: 0.35, use: 'stylized, vintage', confidence: 0.7 })

    this._addNode('motion:cinematic-reveal', 'motion-archetype', { name: 'Cinematic Reveal', energy: 0.4, pace: 'slow', description: 'Slow building reveal with narrative anticipation' })
    this._addNode('motion:energy-burst', 'motion-archetype', { name: 'Energy Burst', energy: 0.9, pace: 'fast', description: 'Explosive high-energy kinetic motion' })
    this._addNode('motion:elegant-float', 'motion-archetype', { name: 'Elegant Float', energy: 0.25, pace: 'slow', description: 'Graceful floating with premium suspended feel' })
    this._addNode('motion:rhythmic-pulse', 'motion-archetype', { name: 'Rhythmic Pulse', energy: 0.7, pace: 'moderate', description: 'Beat-synced motion with musical timing' })
    this._addNode('motion:organic-flow', 'motion-archetype', { name: 'Organic Flow', energy: 0.35, pace: 'moderate', description: 'Nature-inspired fluid continuous motion' })
    this._addNode('motion:technical-precision', 'motion-archetype', { name: 'Technical Precision', energy: 0.6, pace: 'moderate', description: 'Mechanical precise motion with sharp timing' })

    this._addNode('typography:editorial-serif', 'typography', { name: 'Editorial Serif', energy: 0.3, use: 'premium, editorial, luxury', confidence: 0.9 })
    this._addNode('typography:modern-sans', 'typography', { name: 'Modern Sans', energy: 0.5, use: 'corporate, clean, contemporary', confidence: 0.9 })
    this._addNode('typography:dynamic-display', 'typography', { name: 'Dynamic Display', energy: 0.8, use: 'bold, headline, impactful', confidence: 0.85 })
    this._addNode('typography:tech-grotesk', 'typography', { name: 'Tech Grotesk', energy: 0.75, use: 'futuristic, digital, innovative', confidence: 0.8 })
    this._addNode('typography:organic-hand', 'typography', { name: 'Organic Hand', energy: 0.6, use: 'natural, friendly, artisanal', confidence: 0.75 })

    this._addNode('emotion:anticipation', 'emotion', { name: 'Anticipation', intensity: 0.6, energy: 0.4, use: 'build-up, intros' })
    this._addNode('emotion:excitement', 'emotion', { name: 'Excitement', intensity: 0.8, energy: 0.85, use: 'reveals, climax' })
    this._addNode('emotion:calm', 'emotion', { name: 'Calm', intensity: 0.3, energy: 0.15, use: 'resolutions, breathing' })
    this._addNode('emotion:tension', 'emotion', { name: 'Tension', intensity: 0.75, energy: 0.7, use: 'conflict, drama' })
    this._addNode('emotion:wonder', 'emotion', { name: 'Wonder', intensity: 0.7, energy: 0.4, use: 'discovery, reveals' })
    this._addNode('emotion:satisfaction', 'emotion', { name: 'Satisfaction', intensity: 0.6, energy: 0.3, use: 'endings, resolution' })
    this._addNode('emotion:curiosity', 'emotion', { name: 'Curiosity', intensity: 0.5, energy: 0.5, use: 'openings, hooks' })

    this._addNode('camera:push-in', 'camera', { name: 'Push In', psychology: 'focus, importance', energy: 0.5 })
    this._addNode('camera:pull-out', 'camera', { name: 'Pull Out', psychology: 'context, closure', energy: 0.3 })
    this._addNode('camera:pan', 'camera', { name: 'Pan', psychology: 'discovery, expanse', energy: 0.4 })
    this._addNode('camera:orbit', 'camera', { name: 'Orbit', psychology: 'examination, completeness', energy: 0.6 })
    this._addNode('camera:dutch', 'camera', { name: 'Dutch Angle', psychology: 'unease, tension', energy: 0.7 })
    this._addNode('camera:tracking', 'camera', { name: 'Tracking', psychology: 'journey, progression', energy: 0.5 })
    this._addNode('camera:aerial', 'camera', { name: 'Aerial', psychology: 'omniscience, scale', energy: 0.4 })

    this._addNode('brand:apple', 'brand', { name: 'Apple-style', pace: 'slow', energy: 0.2, typography: 'modern-sans', camera: 'slow-pan' })
    this._addNode('brand:nike', 'brand', { name: 'Nike-style', pace: 'dynamic', energy: 0.8, typography: 'dynamic-display', camera: 'fast-pan' })
    this._addNode('brand:mercedes', 'brand', { name: 'Mercedes-style', pace: 'slow', energy: 0.3, typography: 'editorial-serif', camera: 'push-in' })

    this._addRelationships()
  }

  _addRelationships() {
    this._addEdge('style:premium-elegant', 'pacing:slow-cinematic', 'recommends', 0.95)
    this._addEdge('style:premium-elegant', 'typography:editorial-serif', 'recommends', 0.9)
    this._addEdge('style:premium-elegant', 'transition:fade', 'recommends', 0.85)
    this._addEdge('style:premium-elegant', 'motion:elegant-float', 'recommends', 0.9)
    this._addEdge('style:premium-elegant', 'camera:push-in', 'recommends', 0.8)
    this._addEdge('style:premium-elegant', 'camera:pull-out', 'recommends', 0.75)
    this._addEdge('style:premium-elegant', 'emotion:calm', 'recommends', 0.7)

    this._addEdge('style:modern-minimal', 'pacing:slow-cinematic', 'recommends', 0.8)
    this._addEdge('style:modern-minimal', 'typography:modern-sans', 'recommends', 0.95)
    this._addEdge('style:modern-minimal', 'transition:fade', 'recommends', 0.85)
    this._addEdge('style:modern-minimal', 'camera:pan', 'recommends', 0.7)

    this._addEdge('style:cinematic-epic', 'pacing:moderate-balanced', 'recommends', 0.7)
    this._addEdge('style:cinematic-epic', 'pacing:slow-cinematic', 'recommends', 0.65)
    this._addEdge('style:cinematic-epic', 'typography:dynamic-display', 'recommends', 0.8)
    this._addEdge('style:cinematic-epic', 'transition:morph', 'recommends', 0.75)
    this._addEdge('style:cinematic-epic', 'transition:dissolve', 'recommends', 0.8)
    this._addEdge('style:cinematic-epic', 'motion:cinematic-reveal', 'recommends', 0.95)
    this._addEdge('style:cinematic-epic', 'camera:push-in', 'recommends', 0.85)
    this._addEdge('style:cinematic-epic', 'camera:aerial', 'recommends', 0.7)
    this._addEdge('style:cinematic-epic', 'emotion:wonder', 'recommends', 0.85)
    this._addEdge('style:cinematic-epic', 'emotion:excitement', 'recommends', 0.8)
    this._addEdge('style:cinematic-epic', 'emotion:anticipation', 'recommends', 0.75)

    this._addEdge('style:tech-futuristic', 'pacing:fast-dynamic', 'recommends', 0.9)
    this._addEdge('style:tech-futuristic', 'typography:tech-grotesk', 'recommends', 0.9)
    this._addEdge('style:tech-futuristic', 'transition:glitch', 'recommends', 0.85)
    this._addEdge('style:tech-futuristic', 'transition:morph', 'recommends', 0.7)
    this._addEdge('style:tech-futuristic', 'motion:energy-burst', 'recommends', 0.8)
    this._addEdge('style:tech-futuristic', 'motion:technical-precision', 'recommends', 0.85)
    this._addEdge('style:tech-futuristic', 'camera:dutch', 'recommends', 0.7)

    this._addEdge('style:bold-vibrant', 'pacing:fast-dynamic', 'recommends', 0.85)
    this._addEdge('style:bold-vibrant', 'pacing:rhythmic-pulse', 'recommends', 0.75)
    this._addEdge('style:bold-vibrant', 'typography:dynamic-display', 'recommends', 0.9)
    this._addEdge('style:bold-vibrant', 'transition:wipe', 'recommends', 0.8)
    this._addEdge('style:bold-vibrant', 'motion:energy-burst', 'recommends', 0.9)
    this._addEdge('style:bold-vibrant', 'emotion:excitement', 'recommends', 0.9)

    this._addEdge('style:dark-atmospheric', 'pacing:slow-cinematic', 'recommends', 0.85)
    this._addEdge('style:dark-atmospheric', 'typography:modern-sans', 'recommends', 0.7)
    this._addEdge('style:dark-atmospheric', 'transition:dissolve', 'recommends', 0.8)
    this._addEdge('style:dark-atmospheric', 'transition:fade', 'recommends', 0.75)
    this._addEdge('style:dark-atmospheric', 'camera:dutch', 'recommends', 0.85)
    this._addEdge('style:dark-atmospheric', 'emotion:tension', 'recommends', 0.85)

    this._addEdge('style:organic-natural', 'pacing:moderate-balanced', 'recommends', 0.8)
    this._addEdge('style:organic-natural', 'typography:organic-hand', 'recommends', 0.85)
    this._addEdge('style:organic-natural', 'transition:morph', 'recommends', 0.85)
    this._addEdge('style:organic-natural', 'motion:organic-flow', 'recommends', 0.95)
    this._addEdge('style:organic-natural', 'emotion:calm', 'recommends', 0.85)

    this._addEdge('style:editorial-sophisticated', 'pacing:moderate-balanced', 'recommends', 0.85)
    this._addEdge('style:editorial-sophisticated', 'typography:editorial-serif', 'recommends', 0.95)
    this._addEdge('style:editorial-sophisticated', 'transition:dissolve', 'recommends', 0.7)
    this._addEdge('style:editorial-sophisticated', 'emotion:curiosity', 'recommends', 0.7)

    this._addEdge('brand:apple', 'style:modern-minimal', 'aligns', 0.95)
    this._addEdge('brand:apple', 'pacing:slow-cinematic', 'aligns', 0.9)
    this._addEdge('brand:apple', 'camera:push-in', 'aligns', 0.7)
    this._addEdge('brand:apple', 'typography:modern-sans', 'aligns', 0.9)

    this._addEdge('brand:nike', 'style:bold-vibrant', 'aligns', 0.9)
    this._addEdge('brand:nike', 'pacing:fast-dynamic', 'aligns', 0.85)
    this._addEdge('brand:nike', 'motion:energy-burst', 'aligns', 0.85)

    this._addEdge('brand:mercedes', 'style:premium-elegant', 'aligns', 0.9)
    this._addEdge('brand:mercedes', 'pacing:slow-cinematic', 'aligns', 0.85)
    this._addEdge('brand:mercedes', 'typography:editorial-serif', 'aligns', 0.85)

    this._addEdge('emotion:anticipation', 'camera:push-in', 'enhances', 0.8)
    this._addEdge('emotion:excitement', 'motion:energy-burst', 'enhances', 0.9)
    this._addEdge('emotion:calm', 'motion:elegant-float', 'enhances', 0.85)
    this._addEdge('emotion:tension', 'camera:dutch', 'enhances', 0.85)
    this._addEdge('emotion:wonder', 'camera:push-in', 'enhances', 0.75)
    this._addEdge('emotion:wonder', 'transition:morph', 'enhances', 0.7)
    this._addEdge('emotion:satisfaction', 'pacing:slow-cinematic', 'enhances', 0.8)
    this._addEdge('emotion:curiosity', 'camera:pan', 'enhances', 0.75)
  }

  _addNode(id, type, data) {
    this.nodes.set(id, { id, type, data, relationships: [] })
  }

  _addEdge(sourceId, targetId, relationship, weight = 0.5) {
    const source = this.nodes.get(sourceId)
    const target = this.nodes.get(targetId)
    if (!source || !target) return

    if (!this.edges.has(sourceId)) this.edges.set(sourceId, [])
    this.edges.get(sourceId).push({ target: targetId, relationship, weight })

    if (!this.edges.has(targetId)) this.edges.set(targetId, [])
    this.edges.get(targetId).push({ target: sourceId, relationship, weight })
  }

  async reason(query, context = {}) {
    const { style, pacing, typography, emotion, camera, transition, brand, motionArchetype } = query

    const activatedNodes = new Map()
    const reasoningPaths = []

    if (style) this._activateNode(activatedNodes, `style:${style}`, 1.0)
    if (pacing) this._activateNode(activatedNodes, `pacing:${pacing}`, 1.0)
    if (typography) this._activateNode(activatedNodes, `typography:${typography}`, 1.0)
    if (emotion) this._activateNode(activatedNodes, `emotion:${emotion}`, 1.0)
    if (camera) this._activateNode(activatedNodes, `camera:${camera}`, 1.0)
    if (transition) this._activateNode(activatedNodes, `transition:${transition}`, 1.0)
    if (brand) this._activateNode(activatedNodes, `brand:${brand}`, 1.0)
    if (motionArchetype) this._activateNode(activatedNodes, `motion:${motionArchetype}`, 1.0)

    for (const [nodeId, activation] of activatedNodes) {
      const edges = this.edges.get(nodeId) || []
      for (const edge of edges) {
        const propagated = activation * edge.weight
        this._activateNode(activatedNodes, edge.target, propagated)

        const targetNode = this.nodes.get(edge.target)
        if (targetNode && propagated > 0.3) {
          reasoningPaths.push({
            from: this.nodes.get(nodeId)?.data?.name || nodeId,
            to: targetNode.data?.name || edge.target,
            relationship: edge.relationship,
            confidence: Math.round(propagated * 100) / 100
          })
        }
      }
    }

    activatedNodes.delete(query.style ? `style:${query.style}` : '')
    activatedNodes.delete(query.pacing ? `pacing:${query.pacing}` : '')
    activatedNodes.delete(query.typography ? `typography:${query.typography}` : '')

    const recommendations = this._extractRecommendations(activatedNodes, reasoningPaths, query)
    const naturalLanguage = this._generateNaturalReasoning(reasoningPaths, recommendations)

    return {
      query,
      reasoningPaths: reasoningPaths.slice(0, 15),
      recommendations,
      naturalLanguageInsight: naturalLanguage,
      nodeCount: this.nodes.size,
      edgeCount: [...this.edges.values()].reduce((s, e) => s + e.length, 0) / 2
    }
  }

  _activateNode(activatedNodes, nodeId, activation) {
    if (!this.nodes.has(nodeId)) return
    const existing = activatedNodes.get(nodeId) || 0
    activatedNodes.set(nodeId, Math.max(existing, activation))
  }

  _extractRecommendations(activatedNodes, paths, query) {
    const recs = []
    const styles = new Map()
    const pacings = new Map()
    const transitions = new Map()
    const typographies = new Map()
    const emotions = new Map()
    const cameras = new Map()
    const motions = new Map()

    for (const [nodeId, activation] of activatedNodes) {
      if (activation < 0.2) continue
      const node = this.nodes.get(nodeId)
      if (!node) continue

      if (node.type === 'style') styles.set(nodeId, activation)
      else if (node.type === 'pacing') pacings.set(nodeId, activation)
      else if (node.type === 'transition') transitions.set(nodeId, activation)
      else if (node.type === 'typography') typographies.set(nodeId, activation)
      else if (node.type === 'emotion') emotions.set(nodeId, activation)
      else if (node.type === 'camera') cameras.set(nodeId, activation)
      else if (node.type === 'motion-archetype') motions.set(nodeId, activation)
    }

    const bestOf = (map) => [...map.entries()].sort((a, b) => b[1] - a[1])[0]

    if (styles.size > 0) {
      const best = bestOf(styles)
      recs.push({ type: 'style', id: best[0], name: this.nodes.get(best[0])?.data?.name, confidence: Math.round(best[1] * 100) / 100 })
    }
    if (pacings.size > 0) {
      const best = bestOf(pacings)
      recs.push({ type: 'pacing', id: best[0], name: this.nodes.get(best[0])?.data?.name, confidence: Math.round(best[1] * 100) / 100 })
    }
    if (transitions.size > 0) {
      const best = bestOf(transitions)
      recs.push({ type: 'transition', id: best[0], name: this.nodes.get(best[0])?.data?.name, confidence: Math.round(best[1] * 100) / 100 })
    }
    if (typographies.size > 0) {
      const best = bestOf(typographies)
      recs.push({ type: 'typography', id: best[0], name: this.nodes.get(best[0])?.data?.name, confidence: Math.round(best[1] * 100) / 100 })
    }
    if (emotions.size > 0) {
      const best = bestOf(emotions)
      recs.push({ type: 'emotion', id: best[0], name: this.nodes.get(best[0])?.data?.name, confidence: Math.round(best[1] * 100) / 100 })
    }
    if (cameras.size > 0) {
      const best = bestOf(cameras)
      recs.push({ type: 'camera', id: best[0], name: this.nodes.get(best[0])?.data?.name, confidence: Math.round(best[1] * 100) / 100 })
    }
    if (motions.size > 0) {
      const best = bestOf(motions)
      recs.push({ type: 'motion-archetype', id: best[0], name: this.nodes.get(best[0])?.data?.name, confidence: Math.round(best[1] * 100) / 100 })
    }

    return recs
  }

  _generateNaturalReasoning(paths, recommendations) {
    if (paths.length === 0) return 'No significant cinematic relationships found for the given query.'

    const styleRec = recommendations.find(r => r.type === 'style')
    const pacingRec = recommendations.find(r => r.type === 'pacing')
    const transitionRec = recommendations.find(r => r.type === 'transition')
    const typographyRec = recommendations.find(r => r.type === 'typography')
    const cameraRec = recommendations.find(r => r.type === 'camera')
    const motionRec = recommendations.find(r => r.type === 'motion-archetype')

    const parts = []
    if (styleRec && pacingRec) {
      parts.push(`${styleRec.name} pacing works well with ${pacingRec.name} — extended duration allows premium visual breathing.`)
    }
    if (styleRec && typographyRec) {
      parts.push(`${styleRec.name} typography pairs naturally with ${typographyRec.name} — the refined character supports the aesthetic.`)
    }
    if (styleRec && transitionRec) {
      parts.push(`${transitionRec.name} transitions complement ${styleRec.name} by maintaining appropriate energy flow.`)
    }
    if (styleRec && cameraRec) {
      parts.push(`${cameraRec.name} camera technique aligns with ${styleRec.name} — the psychological effect reinforces the intended viewer relationship.`)
    }
    if (styleRec && motionRec) {
      parts.push(`${motionRec.name} motion archetype matches ${styleRec.name} — energy and pace are naturally synchronized.`)
    }
    if (styleRec && cameraRec && pacingRec) {
      parts.push(`${styleRec.name} style works best with ${pacingRec.name} and ${cameraRec.name} camera to create ${styleRec.name === 'Premium Elegant' ? 'intimate, deliberate viewing experiences' : 'coherent cinematic language'}.`)
    }

    return parts.join(' ') || 'Connected cinematic elements identified across style, pacing, and motion dimensions.'
  }

  getNode(id) {
    return this.nodes.get(id) || null
  }

  getNodesByType(type) {
    return [...this.nodes.values()].filter(n => n.type === type).map(n => ({ id: n.id, name: n.data.name, data: n.data }))
  }

  getNodeTypes() {
    return [...new Set([...this.nodes.values()].map(n => n.type))]
  }

  getNodeCount() {
    return this.nodes.size
  }

  query(query) {
    if (query.type) return this.getNodesByType(query.type)
    if (query.id) return this.getNode(query.id)
    return null
  }

  destroy() {
    this.nodes.clear()
    this.edges.clear()
  }
}

module.exports = { CinematicKnowledgeGraph }
