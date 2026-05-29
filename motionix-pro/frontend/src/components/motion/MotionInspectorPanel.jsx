import React, { useState } from 'react'
import { usePlugin } from '../../contexts/PluginContext'

const EASING_PRESETS = [
  { id: 'ease_in_out', label: 'In/Out' },
  { id: 'ease_out', label: 'Ease Out' },
  { id: 'ease_in', label: 'Ease In' },
  { id: 'linear', label: 'Linear' },
  { id: 'ease_out_back', label: 'Overshoot' },
  { id: 'elastic', label: 'Elastic' }
]

export default function MotionInspectorPanel({ compact }) {
  const { state, actions } = usePlugin()
  const cs = state.cinematicSettings || {}
  const [showAdvanced, setShowAdvanced] = useState(false)

  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: compact ? 4 : 6 } },
    React.createElement('div', { style: sectionStyle },
      React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 } },
        React.createElement('span', { style: labelStyle }, compact ? 'Controls' : 'Basic Controls'),
        React.createElement('span', { style: { fontSize: 9, color: '#475569', background: 'rgba(59,130,246,0.1)', padding: '1px 6px', borderRadius: 3 } }, cs.motionStyle || 'balanced')
      ),
      React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: compact ? 2 : 3 } },
        compact
          ? React.createElement('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 } },
              createSlider('Intensity', cs.intensity || 0.5, (v) => actions.updateCinematic('intensity', v), true),
              createSlider('Energy', cs.energyLevel || 0.5, (v) => actions.updateCinematic('energyLevel', v), true)
            )
          : React.createElement(React.Fragment, null,
              createSlider('Motion Intensity', cs.intensity || 0.5, (v) => actions.updateCinematic('intensity', v)),
              createSlider('Energy Level', cs.energyLevel || 0.5, (v) => actions.updateCinematic('energyLevel', v)),
              createSlider('Camera Depth', cs.cameraDepth ?? 0.5, (v) => actions.updateCinematic('cameraDepth', v)),
              createSlider('Transition Speed', cs.transitionSpeed ?? 0.5, (v) => actions.updateCinematic('transitionSpeed', v))
            )
      )
    ),
    React.createElement('div', { style: sectionStyle },
      React.createElement('span', { style: { ...labelStyle, marginBottom: 4 } }, 'Easing'),
      React.createElement('div', { style: { display: 'flex', gap: 2, flexWrap: 'wrap' } },
        EASING_PRESETS.map(ep => React.createElement('div', {
          key: ep.id,
          onClick: () => actions.updateCinematic('easing', ep.id),
          style: {
            padding: compact ? '2px 6px' : '3px 8px', borderRadius: 3, cursor: 'pointer',
            fontSize: compact ? 8 : 9,
            background: (cs.easing === ep.id) ? 'rgba(59,130,246,0.1)' : 'rgba(148,163,184,0.04)',
            border: `1px solid ${cs.easing === ep.id ? 'rgba(59,130,246,0.25)' : 'var(--border-default)'}`,
            color: cs.easing === ep.id ? '#60a5fa' : '#94a3b8',
            transition: 'all 0.1s ease'
          }
        }, ep.label))
      )
    ),
    React.createElement('button', {
      onClick: () => setShowAdvanced(prev => !prev),
      style: {
        background: 'none', border: '1px solid var(--border-default)', borderRadius: 4,
        padding: '3px 8px', cursor: 'pointer', fontSize: 9, color: '#475569',
        fontFamily: 'inherit', textAlign: 'center'
      }
    }, showAdvanced ? '\u25B2 Hide Advanced' : '\u25BC Advanced Settings'),
    showAdvanced && React.createElement('div', { style: sectionStyle },
      React.createElement('span', { style: { ...labelStyle, marginBottom: 4 } }, 'Advanced'),
      React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: compact ? 2 : 3 } },
        ['Depth', 'Complexity', 'Randomness'].map(label => createSlider(label, 0.5, (v) => actions.updateCinematic(label.toLowerCase(), v), compact))
      )
    )
  )
}

function createSlider(label, value, onChange, compact) {
  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 1 } },
    React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between' } },
      React.createElement('span', { style: { fontSize: compact ? 8 : 9, color: '#94a3b8' } }, label),
      React.createElement('span', { style: { fontSize: compact ? 8 : 9, color: '#475569' } }, `${Math.round((value || 0.5) * 100)}%`)
    ),
    React.createElement('input', {
      type: 'range', min: 0, max: 1, step: 0.05,
      value: value || 0.5,
      onChange: (e) => onChange && onChange(parseFloat(e.target.value)),
      style: { width: '100%', accentColor: '#3b82f6', height: 3, cursor: 'pointer' }
    })
  )
}

const sectionStyle = {
  padding: '8px 10px', borderRadius: 6,
  background: 'rgba(20,20,48,0.5)', border: '1px solid var(--border-default)'
}

const labelStyle = { color: '#475569', fontSize: 9, textTransform: 'uppercase', letterSpacing: 0.5, display: 'block' }