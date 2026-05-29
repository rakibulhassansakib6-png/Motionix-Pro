export class AutonomousRepairSystem {
  constructor(plugin) { this.plugin = plugin }
  async initialize() { return this }

  repair(plan, brief) {
    if (!plan) return null
    const issues = plan.critique?.issues || []
    if (issues.length === 0) return plan
    const repaired = JSON.parse(JSON.stringify(plan))
    let didRepair = false
    for (const issue of issues) {
      switch (issue.type) {
        case 'timing_conflict':
          didRepair = this._fixTimingConflict(repaired, issue) || didRepair
          break
        case 'hierarchy_inconsistency':
          didRepair = this._fixHierarchyInconsistency(repaired, issue) || didRepair
          break
        case 'motion_overload':
          didRepair = this._fixMotionOverload(repaired, issue) || didRepair
          break
        case 'empty_pacing':
          didRepair = this._fixEmptyPacing(repaired, issue) || didRepair
          break
        case 'emotional_discontinuity':
          didRepair = this._fixEmotionalDiscontinuity(repaired, issue) || didRepair
          break
        case 'duration_imbalance':
          didRepair = this._fixDurationImbalance(repaired, issue) || didRepair
          break
        case 'overload':
          didRepair = this._fixSceneOverload(repaired, issue) || didRepair
          break
      }
    }
    if (didRepair) repaired._repaired = true
    return didRepair ? repaired : plan
  }

  _fixTimingConflict(repaired, issue) {
    if (repaired.scenes) {
      for (const scene of repaired.scenes) {
        if (scene.duration < 0.5) { scene.duration = 1.0; return true }
      }
    }
    return false
  }

  _fixHierarchyInconsistency(repaired, issue) {
    if (repaired.visualHierarchy?.sceneHierarchies) {
      for (const h of repaired.visualHierarchy.sceneHierarchies) {
        if (!h.depthOrder || h.depthOrder.length === 0) {
          h.depthOrder = ['background', 'titleSafe', 'actionSafe', 'hero']
          return true
        }
      }
    }
    return false
  }

  _fixMotionOverload(repaired, issue) {
    if (repaired.direction?.motion) {
      const m = repaired.direction.motion
      if (m.overshoot > 0.3) { m.overshoot = 0.15; return true }
      if (m.style === 'aggressive' || m.style === 'explosive') { m.style = 'balanced'; return true }
    }
    return false
  }

  _fixEmptyPacing(repaired, issue) {
    if (repaired.scenes) {
      for (const scene of repaired.scenes) {
        if (!scene.motion || scene.motion === 'static' || scene.motion === 'none') {
          scene.motion = 'gentle_fade'
          return true
        }
      }
    }
    return false
  }

  _fixEmotionalDiscontinuity(repaired, issue) {
    if (repaired.narrative?.acts) {
      for (let i = 1; i < repaired.narrative.acts.length; i++) {
        const prev = repaired.narrative.acts[i - 1].intensity || 0.5
        const curr = repaired.narrative.acts[i].intensity || 0.5
        if (Math.abs(curr - prev) > 0.7) {
          repaired.narrative.acts[i].intensity = prev + 0.3
          return true
        }
      }
    }
    return false
  }

  _fixDurationImbalance(repaired, issue) {
    if (repaired.scenes) {
      const durs = repaired.scenes.map(s => s.duration || 1)
      const avg = durs.reduce((s, d) => s + d, 0) / durs.length
      for (const scene of repaired.scenes) {
        const d = scene.duration || 1
        if (d > avg * 2) { scene.duration = avg * 1.2; return true }
        if (d < avg * 0.3) { scene.duration = avg * 0.7; return true }
      }
    }
    return false
  }

  _fixSceneOverload(repaired, issue) {
    for (const scene of repaired.scenes || []) {
      if (scene.layerFocus === 'full' && scene.duration > 3) {
        scene.duration = 2.5
        return true
      }
    }
    return false
  }

  destroy() {}
}