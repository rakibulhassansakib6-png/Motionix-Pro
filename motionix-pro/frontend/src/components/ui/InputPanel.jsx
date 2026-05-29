import React, { useCallback } from 'react'
import { usePlugin } from '../../contexts/PluginContext'

export default function InputPanel() {
  const { state, actions } = usePlugin()

  const cinematicPresets = [
    'Cinematic', 'Motion Graphics', 'Trailer', 'Luxury', 'Tech',
    'Minimal', 'Social Edit', 'Futuristic', 'Documentary', 'Experimental'
  ]

  const permissionItems = [
    { key: 'internetAccess', label: 'Internet Access', desc: 'Allow AI to fetch online references' },
    { key: 'websiteScraping', label: 'Website Analysis', desc: 'Allow reference search and trend collection' },
    { key: 'fileSystemAccess', label: 'File System', desc: 'Access to project folders' },
    { key: 'aiAutonomy', label: 'AI Autonomy', desc: 'Level of AI creative freedom' },
    { key: 'autoDownload', label: 'Auto-Download', desc: 'Allow automatic asset downloads' }
  ]

  return React.createElement('div', { style: { display: 'flex', gap: 12, height: '100%', padding: 16 } },
    React.createElement('div', { style: { flex: 2, display: 'flex', flexDirection: 'column', gap: 12, overflow: 'auto' } },
      React.createElement('div', { className: 'glass-panel', style: { padding: 16, position: 'relative' } },
        React.createElement('label', { style: { color: '#94a3b8', fontSize: 11, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8, display: 'block' } }, 'Creative Brief'),
        React.createElement('textarea', {
          placeholder: 'Describe your cinematic vision, motion style, design language, and creative direction...\n\nExample: "Create a futuristic cinematic fintech app promo with metallic UI, glowing edges, smooth camera movement, premium typography, and modern motion graphics."',
          value: state.prompt,
          onChange: (e) => actions.updatePrompt(e.target.value),
          style: {
            width: '100%', minHeight: 140, background: 'rgba(0,0,0,0.3)',
            border: '1px solid rgba(148,163,184,0.2)', borderRadius: 8, padding: 12,
            color: '#e2e8f0', fontSize: 13, lineHeight: 1.6, resize: 'vertical',
            fontFamily: 'inherit'
          }
        })
      ),
      React.createElement('div', { className: 'glass-panel', style: { padding: 16 } },
        React.createElement('label', { style: { color: '#94a3b8', fontSize: 11, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8, display: 'block' } }, 'References'),
        React.createElement('div', {
          style: {
            border: '2px dashed rgba(148,163,184,0.2)', borderRadius: 8, padding: 24,
            textAlign: 'center', color: '#475569', cursor: 'pointer', transition: 'border-color 0.2s'
          }
        },
          React.createElement('p', { style: { margin: 0, fontSize: 12 } }, 'Drag & drop references, images, or URLs here'),
          React.createElement('p', { style: { margin: '4px 0 0', fontSize: 10, color: '#334155' } }, 'PNG, JPG, WEBP, SVG, MP4, MOV supported')
        ),
        state.references.length > 0
          ? React.createElement('div', { style: { marginTop: 8 } },
            ...state.references.map((ref, i) =>
              React.createElement('div', {
                key: i,
                style: { display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid rgba(148,163,184,0.08)', fontSize: 12, color: '#94a3b8' }
              }, ref.name || `Reference ${i + 1}`, React.createElement('button', {
                onClick: () => actions.removeReference(i),
                style: { background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: 16 }
              }, '\u00D7'))
            )
          )
          : null
      ),
      React.createElement('div', { className: 'glass-panel', style: { padding: 16 } },
        React.createElement('label', { style: { color: '#94a3b8', fontSize: 11, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8, display: 'block' } }, 'URL References'),
        React.createElement('input', {
          type: 'text',
          placeholder: 'Paste Dribbble, Behance, Pinterest, Vimeo, Figma, or Instagram links...',
          style: {
            width: '100%', background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(148,163,184,0.2)',
            borderRadius: 8, padding: '10px 12px', color: '#e2e8f0', fontSize: 12, fontFamily: 'inherit'
          }
        })
      )
    ),
    React.createElement('div', { style: { flex: 1, display: 'flex', flexDirection: 'column', gap: 12, overflow: 'auto' } },
      React.createElement('div', { className: 'glass-panel', style: { padding: 16 } },
        React.createElement('label', { style: { color: '#94a3b8', fontSize: 11, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12, display: 'block' } }, 'Cinematic Preset'),
        React.createElement('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 } },
          ...cinematicPresets.map((preset) =>
            React.createElement('div', {
              key: preset,
              style: {
                padding: '6px 10px', borderRadius: 6, fontSize: 11, cursor: 'pointer',
                background: state.cinematicSettings?.intensity === 0.5 ? 'rgba(59,130,246,0.15)' : 'rgba(148,163,184,0.06)',
                border: '1px solid rgba(148,163,184,0.1)', color: '#94a3b8', textAlign: 'center'
              }
            }, preset)
          )
        ),
        React.createElement('div', { style: { marginTop: 12 } },
          React.createElement('label', { style: { display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' } },
            React.createElement('input', {
              type: 'checkbox',
              checked: state.cinematicSettings?.aiAuto || false,
              onChange: (e) => actions.updateCinematic('aiAuto', e.target.checked),
              style: { accentColor: '#3b82f6' }
            }),
            React.createElement('span', { style: { fontSize: 12, color: '#22d3ee' } }, 'AI Auto Mode - Let AI choose best settings')
          )
        )
      ),
      React.createElement('div', { className: 'glass-panel', style: { padding: 16 } },
        React.createElement('label', { style: { color: '#94a3b8', fontSize: 11, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12, display: 'block' } }, 'Controls'),
        React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
          ['Motion Intensity', 'Camera Movement', 'Transition Speed', 'Energy Level', 'Cinematic Depth'].map((label) =>
            React.createElement('div', { key: label, style: { display: 'flex', flexDirection: 'column', gap: 2 } },
              React.createElement('span', { style: { fontSize: 11, color: '#94a3b8' } }, label),
              React.createElement('input', {
                type: 'range', min: 0, max: 100, defaultValue: 50,
                style: { width: '100%', accentColor: '#3b82f6', height: 4 }
              })
            )
          )
        )
      ),
      React.createElement('div', { className: 'glass-panel', style: { padding: 16 } },
        React.createElement('label', { style: { color: '#94a3b8', fontSize: 11, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12, display: 'block' } }, 'Permissions'),
        React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
          ...permissionItems.map(({ key, label, desc }) =>
            React.createElement('div', { key: key, style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
              React.createElement('div', null,
                React.createElement('div', { style: { fontSize: 12, color: '#e2e8f0' } }, label),
                React.createElement('div', { style: { fontSize: 10, color: '#475569' } }, desc)
              ),
              React.createElement('div', {
                onClick: () => {},
                style: {
                  width: 36, height: 20, borderRadius: 10, cursor: 'pointer',
                  background: 'rgba(59,130,246,0.4)', display: 'flex', alignItems: 'center', padding: 2,
                  transition: 'background 0.2s'
                }
              },
                React.createElement('div', {
                  style: {
                    width: 16, height: 16, borderRadius: '50%',
                    background: '#3b82f6', marginLeft: 16, transition: 'margin 0.2s'
                  }
                })
              )
            )
          )
        )
      )
    )
  )
}