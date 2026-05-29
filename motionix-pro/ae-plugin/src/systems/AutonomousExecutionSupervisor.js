export class AutonomousExecutionSupervisor {
  constructor(plugin) {
    this.plugin = plugin
  }
  async initialize() { return this }

  validate(package_) {
    if (!package_) return { valid: false, errors: ['No package provided'] }
    const errors = []
    const warnings = []

    if (package_._fallback) {
      warnings.push({ type: 'fallback_execution', message: 'Executing fallback plan quality may be reduced' })
    }

    if (!package_.direction && !package_.narrative) {
      errors.push({ type: 'missing_direction', message: 'No creative direction in execution package' })
    }

    if (package_.scenes && package_.scenes.length > 0) {
      for (let i = 0; i < package_.scenes.length; i++) {
        const s = package_.scenes[i]
        if (!s.duration || s.duration <= 0) {
          errors.push({ type: 'invalid_scene_duration', message: `Scene ${i} has invalid duration: ${s.duration}` })
        }
        if (!s.purpose) {
          warnings.push({ type: 'missing_purpose', message: `Scene ${i} has no purpose defined` })
        }
      }
    }

    if (package_.transitionMap?.transitions) {
      for (let i = 0; i < package_.transitionMap.transitions.length; i++) {
        const t = package_.transitionMap.transitions[i]
        if (!t.type) errors.push({ type: 'invalid_transition', message: `Transition ${i} has no type` })
      }
    }

    const valid = errors.length === 0
    return {
      valid,
      errors: valid ? [] : errors,
      warnings,
      safeToExecute: valid,
      score: valid ? 1.0 - warnings.length * 0.1 : 0
    }
  }

  async preExecutionCheck(package_, compId) {
    const validation = this.validate(package_)
    if (!validation.valid) return { allowed: false, validation }
    const execValidation = this.plugin.getSystem('ExecutionValidationLayer')
    if (execValidation && compId) {
      const compCheck = await execValidation.validateCompExists(compId)
      if (!compCheck.exists) {
        return { allowed: false, reason: `Composition ${compId} not found in AE` }
      }
    }
    return { allowed: true, validation }
  }

  destroy() {}
}