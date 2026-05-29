// VisualHierarchyPlanner - Plans visual hierarchy and attention flow across scenes
export class VisualHierarchyPlanner {
  constructor(plugin) { this.plugin = plugin }
  async initialize() { return this }

  plan(scenes, analysis) {
    const hierarchy = { zones: this._defineZones(), attentionFlow: [], sceneHierarchies: [] }
    for (const scene of scenes.scenes || []) {
      hierarchy.sceneHierarchies.push(this._planSceneHierarchy(scene, analysis))
      hierarchy.attentionFlow.push(this._attentionPath(scene))
    }
    return hierarchy
  }

  _defineZones() {
    return {
      hero: { x: 0.5, y: 0.35, width: 0.4, height: 0.4, priority: 1, label: 'primary focus' },
      actionSafe: { x: 0.5, y: 0.5, width: 0.8, height: 0.8, priority: 2, label: 'secondary content' },
      titleSafe: { x: 0.5, y: 0.5, width: 0.9, height: 0.9, priority: 3, label: 'safe area' },
      background: { x: 0.5, y: 0.5, width: 1, height: 1, priority: 4, label: 'background' }
    }
  }

  _planSceneHierarchy(scene, analysis) {
    const isReveal = scene.purpose === 'climax_moment' || scene.purpose === 'reveal'
    const isIntro = scene.purpose === 'grab_attention' || scene.purpose === 'establish_context'
    return {
      scenePurpose: scene.purpose,
      primaryElement: isReveal ? { zone: 'hero', type: 'hero_product', scale: 1.0, timing: 'center_stage', duration: scene.duration * 0.6 } : isIntro ? { zone: 'hero', type: 'hero_title', scale: 0.8, timing: 'early_entrance', duration: scene.duration * 0.4 } : { zone: 'actionSafe', type: 'context', scale: 0.7, timing: 'stagger', duration: scene.duration * 0.5 },
      secondaryElements: isReveal ? [{ zone: 'actionSafe', type: 'support_text', opacity: 0.4, delay: 0.3 }] : isIntro ? [{ zone: 'actionSafe', type: 'brand', opacity: 0.3, delay: 0.5 }, { zone: 'titleSafe', type: 'decor', opacity: 0.2, delay: 0.7 }] : [{ zone: 'actionSafe', type: 'detail', opacity: 0.5, delay: 0.2 }],
      depthOrder: ['background', 'titleSafe', 'actionSafe', 'hero']
    }
  }

  _attentionPath(scene) {
    if (scene.purpose === 'climax_moment') return ['center', 'expand', 'hold']
    if (scene.purpose === 'reveal') return ['blur', 'focus', 'reveal']
    if (scene.purpose === 'grab_attention') return ['flash', 'center', 'settle']
    return ['enter', 'scan', 'settle']
  }

  getZoneByName(name) { const zones = this._defineZones(); return zones[name] || zones.actionSafe }

  destroy() {}
}