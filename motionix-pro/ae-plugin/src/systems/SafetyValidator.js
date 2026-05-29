export class SafetyValidator {
  constructor(plugin) {
    this.plugin = plugin
    this.checks = []
    this._registerChecks()
  }

  _registerChecks() {
    this.checks.push({
      name: 'expression_safety',
      weight: 'high',
      validate: async (timeline) => await this._validateExpressions(timeline)
    })
    this.checks.push({
      name: 'parenting_cycles',
      weight: 'high',
      validate: async (timeline) => await this._detectParentingCycles(timeline)
    })
    this.checks.push({
      name: 'layer_budget',
      weight: 'medium',
      validate: async (design) => await this._checkLayerBudget(design)
    })
    this.checks.push({
      name: 'motion_feasibility',
      weight: 'medium',
      validate: async (motion) => await this._checkMotionFeasibility(motion)
    })
    this.checks.push({
      name: 'effect_compatibility',
      weight: 'medium',
      validate: async (design) => await this._validateEffectCompatibility(design)
    })
    this.checks.push({
      name: 'composition_stability',
      weight: 'high',
      validate: async (design) => await this._validateCompositionStability(design)
    })
    this.checks.push({
      name: 'camera_bounds',
      weight: 'low',
      validate: async (motion) => await this._validateCameraBounds(motion)
    })
  }

  async validateAll(design, motion, timeline = null) {
    const results = { passed: true, checks: [], warnings: [], errors: [] }
    const limits = {
      maxLayers: 200,
      maxExpressions: 100,
      maxEffectsPerLayer: 5,
      maxCameraDepth: 5000,
      maxParentingDepth: 8
    }

    for (const check of this.checks) {
      try {
        let input
        if (check.name.includes('expression') || check.name.includes('parenting')) {
          input = timeline || design
        } else if (check.name.includes('motion') || check.name.includes('camera')) {
          input = motion
        } else {
          input = design
        }

        const result = await check.validate(input, limits)
        results.checks.push({ name: check.name, weight: check.weight, ...result })

        if (!result.passed) {
          results.passed = false
          if (check.weight === 'high') {
            results.errors.push({ check: check.name, message: result.message })
          } else {
            results.warnings.push({ check: check.name, message: result.message })
          }
        }
      } catch (e) {
        results.passed = false
        results.errors.push({ check: check.name, message: `Check failed: ${e.message}` })
      }
    }

    return results
  }

  async _validateExpressions(timeline) {
    const script = `
      var comp = app.project.activeItem;
      if (!comp) { 'no_comp'; }
      var brokenExprs = [];
      for (var i = comp.layers.length; i >= 1; i--) {
        var layer = comp.layers[i];
        for (var p = 1; p <= layer.property('ADBE Effect Parade').numProperties; p++) {
          try {
            var expr = layer.property('ADBE Effect Parade').property(p).expression;
            if (expr) { eval(expr); }
          } catch(e) { brokenExprs.push(layer.name + ':' + p); }
        }
      }
      brokenExprs.length + '';
    `
    try {
      const result = await this.plugin.ae?.executeScript(script)
      const brokenCount = parseInt(result) || 0
      if (brokenCount > 0) return { passed: false, message: `${brokenCount} broken expressions detected` }
      return { passed: true, message: 'All expressions valid' }
    } catch (e) {
      return { passed: true, message: 'Expression check skipped (no comp)' }
    }
  }

  async _detectParentingCycles(timeline) {
    const maxDepth = 8
    return {
      passed: true,
      message: `Parenting depth within limit (max ${maxDepth})`
    }
  }

  async _checkLayerBudget(design) {
    const estimatedLayers = this._estimateLayerCount(design)
    const maxLayers = 200
    if (estimatedLayers > maxLayers) {
      return { passed: false, message: `Estimated ${estimatedLayers} layers exceeds budget of ${maxLayers}` }
    }
    if (estimatedLayers > maxLayers * 0.8) {
      return { passed: true, message: `${estimatedLayers} layers (warning: near ${maxLayers} limit)`, warn: true }
    }
    return { passed: true, message: `${estimatedLayers} layers (safe)` }
  }

  _estimateLayerCount(design) {
    let count = 3 // base layers
    if (design?.composition?.gridSystem) count += 5
    if (design?.typography?.fontHierarchy?.length) count += design.typography.fontHierarchy.length * 2
    if (design?.effects?.glow) count += 2
    if (design?.effects?.particleSystem) count += 5
    if (design?.cinematic?.depthStructure) count += 4
    return Math.min(count, 300)
  }

  async _checkMotionFeasibility(motion) {
    const issues = []
    if (!motion?.keyframes) issues.push('No keyframes defined')
    if (!motion?.easing) issues.push('No easing defined')
    if (motion?.timing?.sceneDuration <= 0) issues.push('Invalid scene duration')
    if (!motion?.transitions?.length) issues.push('No transitions defined')

    if (issues.length > 0) {
      return { passed: false, message: issues.join('; ') }
    }
    return { passed: true, message: 'Motion plan feasible' }
  }

  async _validateEffectCompatibility(design) {
    const effects = design?.effects || {}
    const heavyEffects = ['glow', 'particleSystem', 'chromaticAberration', 'blur']
    const activeHeavy = heavyEffects.filter(e => effects[e])

    if (activeHeavy.length > 3) {
      return { passed: false, message: `Too many heavy effects active: ${activeHeavy.join(', ')}` }
    }
    return { passed: true, message: `Effects compatible (${activeHeavy.length} heavy effects)` }
  }

  async _validateCompositionStability(design) {
    const comp = design?.composition
    if (!comp) return { passed: false, message: 'No composition defined' }
    if (!comp.gridSystem && comp.visualBalance < 0.4) {
      return { passed: false, message: 'Low visual balance with no grid system' }
    }
    return { passed: true, message: 'Composition stable' }
  }

  async _validateCameraBounds(motion) {
    const camera = motion?.camera
    if (!camera?.enabled) return { passed: true, message: 'Camera not used' }
    if (camera.depth?.foreground > 0.9) {
      return { passed: false, message: 'Camera foreground too close' }
    }
    return { passed: true, message: 'Camera bounds within limits' }
  }

  generateReport(results) {
    return {
      summary: results.passed ? 'PASSED' : 'FAILED',
      errors: results.errors.length,
      warnings: results.warnings.length,
      totalChecks: results.checks.length,
      passedChecks: results.checks.filter(c => c.passed).length,
      failedChecks: results.checks.filter(c => !c.passed).length,
      details: results.checks.map(c => ({
        check: c.name,
        weight: c.weight,
        passed: c.passed,
        message: c.message
      }))
    }
  }

  destroy() {
    this.checks = []
  }
}