import React, { useState } from 'react'
import { useWorkflowStore } from '../../stores/useWorkflowStore'

const MOTION_TYPES = [
  { id: 'cinematic_weighted', label: 'Cinematic' },
  { id: 'precision_slide', label: 'Precision' },
  { id: 'snappy_pop', label: 'Snappy' },
  { id: 'float_sublime', label: 'Floating' },
  { id: 'mechanical', label: 'Mechanical' }
]

const TRANSITION_TYPES = [
  { id: 'crossfade', label: 'Crossfade' },
  { id: 'dissolve', label: 'Dissolve' },
  { id: 'slide', label: 'Slide' },
  { id: 'zoom', label: 'Zoom' },
  { id: 'wipe', label: 'Wipe' },
  { id: 'push', label: 'Push' }
]

const EASING_PRESETS = [
  { id: 'ease_in_out', label: 'Ease In/Out' },
  { id: 'ease_out', label: 'Ease Out' },
  { id: 'ease_in', label: 'Ease In' },
  { id: 'linear', label: 'Linear' },
  { id: 'ease_out_back', label: 'Overshoot' },
  { id: 'elastic', label: 'Elastic' }
]

const FONT_CATEGORIES = [
  { id: 'sans-serif', label: 'Sans-Serif' },
  { id: 'serif', label: 'Serif' },
  { id: 'monospace', label: 'Monospace' },
  { id: 'display', label: 'Display' },
  { id: 'script', label: 'Script' }
]

const CINEMATIC_PRESETS = [
  { id: 'cinematic', label: 'Cinematic' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'futuristic', label: 'Futuristic' },
  { id: 'luxury', label: 'Luxury' },
  { id: 'social', label: 'Social' },
  { id: 'documentary', label: 'Doc' }
]

export default function PropertiesPanel() {
  const scenes = useWorkflowStore(s => s.scenes)
  const activeSceneId = useWorkflowStore(s => s.activeSceneId)
  const updateActiveScene = useWorkflowStore(s => s.updateActiveScene)
  const [expandedSections, setExpandedSections] = useState({
    motion: true, camera: true, layer: true, typography: true
  })

  const toggleSection = (key) => setExpandedSections(prev => ({
    ...prev, [key]: !prev[key]
  }))

  const scene = scenes.find(s => s.id === activeSceneId) || scenes[0]
  if (!scene) return null

  const Section = ({ id, title, children }) => React.createElement('div', {
    style: {
      borderBottom: '1px solid var(--border-default)'
    }
  },
    React.createElement('div', {
      onClick: () => toggleSection(id),
      style: {
        display: 'flex', alignItems: 'center', gap: 6,
        padding: '7px 10px', cursor: 'pointer',
        color: '#64748b', fontSize: 9, textTransform: 'uppercase',
        letterSpacing: 0.6, userSelect: 'none'
      }
    },
      React.createElement('span', {
        style: { fontSize: 7, transition: 'transform 0.15s', transform: expandedSections[id] ? 'rotate(90deg)' : 'rotate(0deg)' }
      }, '\u25B6'),
      title
    ),
    expandedSections[id] && React.createElement('div', {
      style: { padding: '6px 10px 10px' }
    }, children)
  )

  const Slider = ({ label, value, onChange, min = 0, max = 1, step = 0.05 }) =>
    React.createElement('div', { style: { marginBottom: 4 } },
      React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', marginBottom: 1 } },
        React.createElement('span', { style: { fontSize: 9, color: '#94a3b8' } }, label),
        React.createElement('span', { style: { fontSize: 8, color: '#475569' } },
          typeof value === 'number' ? `${Math.round(value * 100)}%` : value
        )
      ),
      React.createElement('input', {
        type: 'range', min, max, step,
        value: value ?? 0.5,
        onChange: (e) => onChange(parseFloat(e.target.value)),
        style: { width: '100%', height: 3, accentColor: '#3b82f6', cursor: 'pointer' }
      })
    )

  const Chip = ({ label, active, onClick }) =>
    React.createElement('button', {
      onClick,
      style: {
        padding: '2px 8px', borderRadius: 3, border: '1px solid',
        fontSize: 8, cursor: 'pointer', fontFamily: 'inherit', lineHeight: 1.5,
        background: active ? 'rgba(59,130,246,0.1)' : 'rgba(148,163,184,0.04)',
        borderColor: active ? 'rgba(59,130,246,0.3)' : 'var(--border-default)',
        color: active ? '#60a5fa' : '#94a3b8',
        transition: 'all 0.1s ease', whiteSpace: 'nowrap'
      }
    }, label)

  return React.createElement('div', {
    style: {
      display: 'flex', flexDirection: 'column', height: '100%',
      background: 'rgba(12,12,34,0.4)',
      borderLeft: '1px solid var(--border-default)',
      overflow: 'auto'
    }
  },
    React.createElement('div', {
      style: {
        padding: '7px 10px', borderBottom: '1px solid var(--border-default)',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        flexShrink: 0
      }
    },
      React.createElement('span', { style: { fontSize: 9, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.6 } },
        'Properties'
      ),
      React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 4 } },
        React.createElement('div', {
          style: { width: 4, height: 4, borderRadius: '50%', background: 'rgba(59,130,246,0.4)' }
        }),
        React.createElement('span', { style: { fontSize: 9, color: '#475569' } }, scene.name)
      )
    ),

    React.createElement(Section, { id: 'motion', title: 'Motion Controls' },
      React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 2 } },
        React.createElement(Slider, {
          label: 'Speed', value: scene.speed, min: 0, max: 2, step: 0.1,
          onChange: (v) => updateActiveScene({ speed: v })
        }),
        React.createElement(Slider, {
          label: 'Intensity', value: scene.intensity,
          onChange: (v) => updateActiveScene({ intensity: v })
        }),
        React.createElement('div', { style: { marginBottom: 4 } },
          React.createElement('span', { style: { fontSize: 8, color: '#475569', display: 'block', marginBottom: 2 } }, 'Easing')
        ),
        React.createElement('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 2, marginBottom: 4 } },
          EASING_PRESETS.slice(0, 4).map(ep =>
            React.createElement(Chip, {
              key: ep.id, label: ep.label, active: (scene.easing || 'ease_in_out') === ep.id,
              onClick: () => updateActiveScene({ easing: ep.id })
            })
          )
        ),
        React.createElement('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 2, marginBottom: 4 } },
          EASING_PRESETS.slice(4).map(ep =>
            React.createElement(Chip, {
              key: ep.id, label: ep.label, active: (scene.easing || 'ease_in_out') === ep.id,
              onClick: () => updateActiveScene({ easing: ep.id })
            })
          )
        ),
        React.createElement('span', { style: { fontSize: 8, color: '#475569', display: 'block', marginBottom: 2 } }, 'Motion Type'),
        React.createElement('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 2, marginBottom: 4 } },
          MOTION_TYPES.map(mt =>
            React.createElement(Chip, {
              key: mt.id, label: mt.label, active: (scene.motionType || 'cinematic_weighted') === mt.id,
              onClick: () => updateActiveScene({ motionType: mt.id })
            })
          )
        ),
        React.createElement('span', { style: { fontSize: 8, color: '#475569', display: 'block', marginBottom: 2 } }, 'Transition Type'),
        React.createElement('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 2 } },
          TRANSITION_TYPES.map(tt =>
            React.createElement(Chip, {
              key: tt.id, label: tt.label, active: (scene.transitionType || 'crossfade') === tt.id,
              onClick: () => updateActiveScene({ transitionType: tt.id })
            })
          )
        )
      )
    ),

    React.createElement(Section, { id: 'camera', title: 'Camera Controls' },
      React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 2 } },
        React.createElement(Slider, {
          label: 'Zoom', value: scene.cameraZoom || 0, min: -1, max: 1, step: 0.05,
          onChange: (v) => updateActiveScene({ cameraZoom: v })
        }),
        React.createElement(Slider, {
          label: 'Pan', value: scene.cameraPan || 0, min: -1, max: 1, step: 0.05,
          onChange: (v) => updateActiveScene({ cameraPan: v })
        }),
        React.createElement(Slider, {
          label: 'Depth', value: scene.cameraDepth || 0.5,
          onChange: (v) => updateActiveScene({ cameraDepth: v })
        }),
        React.createElement(Slider, {
          label: 'Shake', value: scene.cameraShake || 0,
          onChange: (v) => updateActiveScene({ cameraShake: v })
        }),
        React.createElement(Slider, {
          label: 'Cinematic Intensity', value: scene.cinematicIntensity || 0.5,
          onChange: (v) => updateActiveScene({ cinematicIntensity: v })
        })
      )
    ),

    React.createElement(Section, { id: 'layer', title: 'Layer Controls' },
      React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 2 } },
        React.createElement(Slider, {
          label: 'Opacity', value: scene.opacity ?? 1,
          onChange: (v) => updateActiveScene({ opacity: v })
        }),
        React.createElement(Slider, {
          label: 'Scale', value: scene.scale ?? 1, min: 0.1, max: 3, step: 0.05,
          onChange: (v) => updateActiveScene({ scale: v })
        }),
        React.createElement(Slider, {
          label: 'Blur', value: scene.blur || 0, max: 20, step: 1,
          onChange: (v) => updateActiveScene({ blur: v })
        }),
        React.createElement(Slider, {
          label: 'Position X', value: scene.positionX || 0, min: -500, max: 500, step: 10,
          onChange: (v) => updateActiveScene({ positionX: v })
        }),
        React.createElement(Slider, {
          label: 'Position Y', value: scene.positionY || 0, min: -500, max: 500, step: 10,
          onChange: (v) => updateActiveScene({ positionY: v })
        }),
        React.createElement(Slider, {
          label: 'Timing Offset', value: scene.timingOffset || 0, min: -2, max: 2, step: 0.1,
          onChange: (v) => updateActiveScene({ timingOffset: v })
        })
      )
    ),

    React.createElement(Section, { id: 'typography', title: 'Typography' },
      React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 2 } },
        React.createElement('span', { style: { fontSize: 8, color: '#475569', display: 'block', marginBottom: 2 } }, 'Font Category'),
        React.createElement('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 2, marginBottom: 4 } },
          FONT_CATEGORIES.map(fc =>
            React.createElement(Chip, {
              key: fc.id, label: fc.label, active: (scene.fontCategory || 'sans-serif') === fc.id,
              onClick: () => updateActiveScene({ fontCategory: fc.id })
            })
          )
        ),
        React.createElement(Slider, {
          label: 'Weight', value: (scene.fontWeight || 600), min: 100, max: 900, step: 100,
          onChange: (v) => updateActiveScene({ fontWeight: v })
        }),
        React.createElement(Slider, {
          label: 'Tracking', value: scene.tracking || 0, min: -5, max: 20, step: 1,
          onChange: (v) => updateActiveScene({ tracking: v })
        }),
        React.createElement('span', { style: { fontSize: 8, color: '#475569', display: 'block', marginBottom: 2 } }, 'Cinematic Presets'),
        React.createElement('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 2 } },
          CINEMATIC_PRESETS.map(cp =>
            React.createElement(Chip, {
              key: cp.id, label: cp.label, active: (scene.cinematicPreset || 'cinematic') === cp.id,
              onClick: () => updateActiveScene({ cinematicPreset: cp.id })
            })
          )
        )
      )
    )
  )
}
