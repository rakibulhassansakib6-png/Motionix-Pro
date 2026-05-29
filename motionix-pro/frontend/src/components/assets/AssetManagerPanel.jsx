import React, { useState } from 'react'
import { usePlugin } from '../../contexts/PluginContext'

export default function AssetManagerPanel() {
  const { state } = usePlugin()
  const [tab, setTab] = useState('references')

  const references = state.references || []
  const previews = Object.keys(state.previewCache || {})

  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 10, height: '100%' } },
    React.createElement('div', { style: { display: 'flex', gap: 4, padding: '0 4px' } },
      ['references', 'cached', 'history'].map(t => React.createElement('button', {
        key: t, onClick: () => setTab(t),
        style: {
          flex: 1, padding: '5px 0', borderRadius: 6, border: '1px solid',
          cursor: 'pointer', fontSize: 10, fontFamily: 'inherit', textTransform: 'capitalize',
          background: tab === t ? 'rgba(59,130,246,0.12)' : 'transparent',
          color: tab === t ? '#60a5fa' : '#94a3b8',
          borderColor: tab === t ? 'rgba(59,130,246,0.3)' : 'var(--border-default)'
        }
      }, t))
    ),
    tab === 'references' && React.createElement(ReferenceAssets, { references }),
    tab === 'cached' && React.createElement(CachedPreviews, { previews }),
    tab === 'history' && React.createElement(GenerationHistory, { state })
  )
}

function ReferenceAssets({ references }) {
  return React.createElement('div', { className: 'glass-panel', style: { flex: 1, padding: 12, overflow: 'auto' } },
    references.length === 0
      ? React.createElement('div', { style: { padding: 24, textAlign: 'center', color: '#475569', fontSize: 11 } }, 'No reference assets')
      : React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
          references.map((ref, i) => React.createElement('div', {
            key: i,
            style: { display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderRadius: 6, background: 'rgba(148,163,184,0.03)', border: '1px solid var(--border-default)', fontSize: 11 }
          },
            React.createElement('div', { style: { width: 8, height: 8, borderRadius: '50%', background: ref.type === 'image' ? '#3b82f6' : ref.type === 'video' ? '#8b5cf6' : '#475569' } }),
            React.createElement('div', { style: { flex: 1, color: '#94a3b8' } }, ref.name || `Reference ${i + 1}`),
            React.createElement('span', { style: { fontSize: 9, color: '#475569' } }, ref.type || 'unknown')
          ))
        )
  )
}

function CachedPreviews({ previews }) {
  return React.createElement('div', { className: 'glass-panel', style: { flex: 1, padding: 12, overflow: 'auto' } },
    previews.length === 0
      ? React.createElement('div', { style: { padding: 24, textAlign: 'center', color: '#475569', fontSize: 11 } }, 'No cached previews')
      : React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
          previews.map((key, i) => React.createElement('div', {
            key: i,
            style: { display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderRadius: 6, background: 'rgba(148,163,184,0.03)', border: '1px solid var(--border-default)', fontSize: 11 }
          },
            React.createElement('span', { style: { color: '#22d3ee', fontSize: 14 } }, '\uD83D\uDC41'),
            React.createElement('div', { style: { flex: 1, color: '#94a3b8' } }, key),
            React.createElement('span', { style: { fontSize: 9, color: '#475569' } }, 'cached')
          ))
        )
  )
}

function GenerationHistory({ state }) {
  const history = state.stageHistory || []
  return React.createElement('div', { className: 'glass-panel', style: { flex: 1, padding: 12, overflow: 'auto' } },
    history.length === 0
      ? React.createElement('div', { style: { padding: 24, textAlign: 'center', color: '#475569', fontSize: 11 } }, 'No generation history yet')
      : React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
          history.map((h, i) => React.createElement('div', {
            key: i,
            style: { display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderRadius: 6, background: 'rgba(148,163,184,0.03)', border: '1px solid var(--border-default)', fontSize: 11 }
          },
            React.createElement('span', { style: { color: '#475569', width: 16, fontSize: 10 } }, `S${h.stage}`),
            React.createElement('div', { style: { flex: 1, color: '#94a3b8' } }, `Stage ${h.stage} checkpoint`),
            React.createElement('span', { style: { fontSize: 9, color: '#475569' } }, h.designPreview ? 'design' : h.motionPreview ? 'motion' : 'empty')
          ))
        )
  )
}