// PropertyMappingSystem - Maps high-level properties to After Effects property paths
const PROPERTY_MAP = {
  position: 'Position',
  scale: 'Scale',
  rotation: 'Rotation',
  opacity: 'Opacity',
  anchorPoint: 'Anchor Point',
  anchor: 'Anchor Point',
  'anchor point': 'Anchor Point',
  xPosition: 'Position',
  yPosition: 'Position',
  xScale: 'Scale',
  yScale: 'Scale',
  xRotation: 'X Rotation',
  yRotation: 'Y Rotation',
  zRotation: 'Rotation',
  'audio levels': 'Audio Levels',
  'audio waveform': 'Audio Waveform',
  'time remap': 'Time Remap'
}

const TRANSFORM_GROUP = 'Transform'

export class PropertyMappingSystem {
  constructor(plugin) {
    this.plugin = plugin
    this.ae = this.plugin.ae
    this.customMappings = new Map()
  }

  async initialize() {
    return this
  }

  resolve(name) {
    const lower = name.toLowerCase().trim()
    if (this.customMappings.has(lower)) {
      return this.customMappings.get(lower)
    }
    return PROPERTY_MAP[lower] || name
  }

  registerMapping(alias, propertyPath) {
    this.customMappings.set(alias.toLowerCase().trim(), propertyPath)
  }

  getTransformPath(propertyName) {
    const resolved = this.resolve(propertyName)
    if (resolved === propertyName && !PROPERTY_MAP[propertyName.toLowerCase()]) {
      return resolved
    }
    return `${TRANSFORM_GROUP}.${resolved}`
  }

  getEffectPropertyPath(effectIndex, propertyName) {
    return `Effects.Effect(${effectIndex}).${propertyName}`
  }

  getMaskPropertyPath(maskIndex, propertyName) {
    return `mask.mask(${maskIndex}).${propertyName}`
  }

  getSupportedProperties() {
    return Object.keys(PROPERTY_MAP)
  }

  async destroy() {
    this.customMappings.clear()
  }
}
