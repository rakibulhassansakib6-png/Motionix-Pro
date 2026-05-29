import React from 'react'
import { usePlugin } from '../../contexts/PluginContext'

const STYLE_PRESETS = [
  { id: 'cinematic', label: 'Cinematic', desc: 'Dramatic film look with rich contrast' },
  { id: 'minimal', label: 'Apple Minimal', desc: 'Clean, refined, premium simplicity' },
  { id: 'futuristic', label: 'Futuristic', desc: 'Tech-forward with neon accents' },
  { id: 'luxury', label: 'Luxury', desc: 'Premium gold/black elegance' },
  { id: 'social', label: 'Social Media', desc: 'Vibrant, punchy, fast-paced' },
  { id: 'documentary', label: 'Documentary', desc: 'Natural, authentic storytelling' }
]

const MOTION_STYLES = [
  { id: 'cinematic_weighted', label: 'Cinematic', desc: 'Weighted, dramatic motion' },
  { id: 'precision_slide', label: 'Precision', desc: 'Clean, controlled slides' },
  { id: 'snappy_pop', label: 'Snappy', desc: 'Fast, bouncy animations' },
  { id: 'float_sublime', label: 'Floating', desc: 'Weightless, ethereal movement' },
  { id: 'mechanical', label: 'Mechanical', desc: 'Sharp, precise timing' }
]

export default function StyleControlCenter() {
  const { state, actions } = usePlugin()
  const cs = state.cinematicSettings || {}

  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
    React.createElement('div', { className: 'glass-panel', style: { padding: 14 } },
      React.createElement('span', { style: labelStyle }, 'Style Presets'),
      React.createElement('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 } },
        STYLE_PRESETS.map(p => React.createElement('div', {
          key: p.id,
          onClick: () => {
            actions.updateCinematic('motionStyle', 'cinematic_weighted')
            if (window.__chatSend) window.__chatSend(`Create a ${p.label.toLowerCase()} style cinematic video with ${p.desc}`)
          },
          style: {
            padding: '8px 10px', borderRadius: 6, cursor: 'pointer',
            background: 'rgba(148,163,184,0.03)', border: '1px solid var(--border-default)',
            transition: 'all 0.1s ease'
          },
          onMouseEnter: (e) => { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.borderColor = 'rgba(148,163,184,0.25)' },
          onMouseLeave: (e) => { e.currentTarget.style.background = ''; e.currentTarget.style.borderColor = '' }
        },
          React.createElement('div', { style: { fontSize: 11, color: '#e2e8f0', fontWeight: 500 } }, p.label),
          React.createElement('div', { style: { fontSize: 10, color: '#475569', marginTop: 1 } }, p.desc)
        ))
      )
    ),
    React.createElement('div', { className: 'glass-panel', style: { padding: 14 } },
      React.createElement('span', { style: labelStyle }, 'Motion Language'),
      React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
        MOTION_STYLES.map(ms => React.createElement('div', {
          key: ms.id,
          style: {
            padding: '6px 10px', borderRadius: 4, cursor: 'pointer',
            background: cs.motionStyle === ms.id ? 'rgba(59,130,246,0.1)' : 'transparent',
            color: cs.motionStyle === ms.id ? '#60a5fa' : '#94a3b8',
            border: '1px solid', borderColor: cs.motionStyle === ms.id ? 'rgba(59,130,246,0.25)' : 'transparent',
            fontSize: 11
          },
          onClick: () => actions.updateCinematic('motionStyle', ms.id)
        },
          React.createElement('div', { style: { fontWeight: 500, fontSize: 11 } }, ms.label),
          React.createElement('div', { style: { fontSize: 10, color: '#475569', marginTop: 1 } }, ms.desc)
        ))
      )
    ),
    React.createElement('div', { className: 'glass-panel', style: { padding: 14 } },
      React.createElement('span', { style: labelStyle }, 'Cinematic Controls'),
      React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
        createSlider('Intensity', cs.intensity ?? 0.5, (v) => actions.updateCinematic('intensity', v)),
        createSlider('Energy Level', cs.energyLevel ?? 0.5, (v) => actions.updateCinematic('energyLevel', v)),
        createSlider('Camera Depth', cs.cameraDepth ?? 0.5, (v) => actions.updateCinematic('cameraDepth', v)),
        createSlider('Transition Speed', cs.transitionSpeed ?? 0.5, (v) => actions.updateCinematic('transitionSpeed', v))
      )
    ),
    React.createElement('div', { className: 'glass-panel', style: { padding: 12 } },
      React.createElement('div', {
        style: {
          display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer',
          padding: '4px 0'
        },
        onClick: () => actions.updateCinematic('aiAuto', !cs.aiAuto)
      },
        React.createElement('div', {
          style: {
            width: 36, height: 20, borderRadius: 10,
            background: cs.aiAuto ? 'rgba(59,130,246,0.5)' : 'rgba(71,85,105,0.3)',
            display: 'flex', alignItems: 'center', padding: 2,
            transition: 'background 0.2s'
          }
        },
          React.createElement('div', {
            style: {
              width: 16, height: 16, borderRadius: '50%',
              background: cs.aiAuto ? '#3b82f6' : '#475569',
              marginLeft: cs.aiAuto ? 18 : 2, transition: 'margin 0.2s'
            }
          })
        ),
        React.createElement('div', null,
          React.createElement('div', { style: { fontSize: 12, color: '#e2e8f0' } }, 'AI Auto Mode'),
          React.createElement('div', { style: { fontSize: 10, color: '#475569' } }, 'Let AI choose optimal creative settings')
        )
      )
    ),
    React.createElement('div', { className: 'glass-panel', style: { padding: 12 } },
      React.createElement('span', { style: labelStyle }, 'Typography Direction'),
      React.createElement('div', { style: { display: 'flex', gap: 4 } },
        ['Serif', 'Sans-Serif', 'Monospace', 'Display'].map(f => React.createElement('span', {
          key: f,
          onClick: () => actions.updateCinematic('typography', f.toLowerCase()),
          style: {
            padding: '4px 10px', borderRadius: 4, fontSize: 10,
            background: (cs.typography === f.toLowerCase() ? 'rgba(59,130,246,0.1)' : 'rgba(148,163,184,0.06)'),
            color: cs.typography === f.toLowerCase() ? '#60a5fa' : '#94a3b8',
            border: `1px solid ${cs.typography === f.toLowerCase() ? 'rgba(59,130,246,0.25)' : 'var(--border-default)'}`,
            cursor: 'pointer', transition: 'all 0.1s ease'
          }
        }, f))
      )
    )
  )
}

function createSlider(label, value, onChange) {
  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 2 } },
    React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between' } },
      React.createElement('span', { style: { fontSize: 11, color: '#94a3b8' } }, label),
      React.createElement('span', { style: { fontSize: 10, color: '#475569' } }, `${Math.round(value * 100)}%`)
    ),
    React.createElement('input', {
      type: 'range', min: 0, max: 1, step: 0.05, value,
      onChange: (e) => onChange(parseFloat(e.target.value)),
      style: { width: '100%', accentColor: '#3b82f6', height: 4, cursor: 'pointer' }
    })
  )
}

const labelStyle = { color: '#94a3b8', fontSize: 11, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8, display: 'block' }