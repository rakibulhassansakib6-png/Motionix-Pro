import React from 'react'
import { usePlugin } from '../../contexts/PluginContext'

export default function TimelineVisualizationPanel({ compact }) {
  const { state } = usePlugin()
  const design = state.designPreview
  const motion = state.motionPreview

  const scenes = (design?.scenes || motion?.scenes || []).map((s, i) => ({
    id: i + 1,
    label: s.purpose || `Scene ${i + 1}`,
    duration: s.duration || (motion?.timing?.sceneDuration || 2),
    intensity: s.intensity || (motion?.pacing?.energy || 0.5),
    motion: s.motion || 'default'
  }))

  const totalDuration = scenes.reduce((s, sc) => s + sc.duration, 0)

  if (scenes.length === 0) {
    return React.createElement('div', { style: { padding: 20, textAlign: 'center', color: '#475569', fontSize: 10, display: 'flex', flexDirection: 'column', gap: 6 } },
      React.createElement('div', { style: { fontSize: 20, opacity: 0.3 } }, '\u23F1'),
      React.createElement('div', { style: { fontSize: 11, color: '#64748b' } }, 'Timeline will appear here'),
      React.createElement('div', { style: { fontSize: 9, color: '#334155', maxWidth: 240, margin: '0 auto' } }, 'Generate creative direction to preview scene pacing and timing')
    )
  }

  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: compact ? 4 : 6 } },
    React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 8, padding: '0 2px', marginBottom: 2 } },
      React.createElement('span', { style: { fontSize: 9, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5 } }, 'Timeline'),
      React.createElement('span', { style: { fontSize: 9, color: '#475569' } }, `${scenes.length} scenes \u00B7 ${totalDuration.toFixed(1)}s`),
      React.createElement('div', { style: { flex: 1 } }),
      React.createElement(TimelineRuler, { scenes, totalDuration })
    ),
    React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 3 } },
      scenes.map(sc => React.createElement(SceneStrip, { key: sc.id, scene: sc, index: sc.id, compact }))
    ),
    React.createElement('div', { style: { display: 'flex', alignItems: 'flex-end', gap: 2, height: 28, padding: '2px 0' } },
      scenes.map((sc, i) => React.createElement('div', {
        key: sc.id,
        style: {
          flex: sc.duration, height: `${Math.max(10, sc.intensity * 28)}px`,
          borderRadius: '2px 2px 0 0',
          background: `rgba(59,130,246,${0.3 + sc.intensity * 0.5})`,
          transition: 'all 0.2s ease',
          position: 'relative',
          cursor: 'pointer'
        },
        title: `${sc.label}: ${Math.round(sc.intensity * 100)}% intensity`,
        onMouseEnter: (e) => { e.currentTarget.style.background = 'rgba(59,130,246,0.7)'; e.currentTarget.style.height = `${Math.max(14, sc.intensity * 32)}px`; },
        onMouseLeave: (e) => { e.currentTarget.style.background = ''; e.currentTarget.style.height = ''; }
      },
        React.createElement('div', { style: { position: 'absolute', top: -14, left: '50%', transform: 'translateX(-50%)', fontSize: 8, color: '#475569', whiteSpace: 'nowrap' } }, sc.id)
      ))
    )
  )
}

function TimelineRuler({ scenes, totalDuration }) {
  return React.createElement('div', { style: { display: 'flex', gap: 2, height: 5, borderRadius: 2, overflow: 'hidden', width: '100%', maxWidth: 200 } },
    scenes.map((sc, i) => React.createElement('div', {
      key: sc.id,
      style: {
        flex: sc.duration,
        background: `rgba(59,130,246,${0.3 + sc.intensity * 0.5})`,
        borderRight: '1px solid rgba(0,0,0,0.3)',
        animation: scenes.length > 0 ? 'stripPulse 2s ease infinite' : 'none',
        animationDelay: `${sc.id * 0.3}s`,
        transition: 'opacity 0.2s',
        cursor: 'pointer'
      },
      title: `${sc.label}: ${sc.duration.toFixed(1)}s`
    }))
  )
}

function SceneStrip({ scene, index, compact, selected }) {
  return React.createElement('div', {
    style: {
      display: 'flex', alignItems: 'center', gap: 6,
      padding: compact ? '4px 6px' : '5px 8px',
      borderRadius: 4,
      cursor: 'pointer',
      background: selected ? 'rgba(59,130,246,0.12)' : `rgba(59,130,246,${0.04 + scene.intensity * 0.08})`,
      borderLeft: `2px solid ${selected ? 'rgba(59,130,246,0.7)' : scene.intensity > 0.7 ? 'rgba(239,68,68,0.5)' : scene.intensity > 0.4 ? 'rgba(245,158,11,0.5)' : 'rgba(59,130,246,0.3)'}`,
      boxShadow: selected ? '0 0 12px rgba(59,130,246,0.15)' : 'none',
      fontSize: 10,
      transition: 'all 0.15s ease'
    },
    onMouseEnter: (e) => { e.currentTarget.style.background = 'rgba(59,130,246,0.15)'; e.currentTarget.style.borderLeftColor = 'rgba(59,130,246,0.6)'; },
    onMouseLeave: (e) => { if (!selected) { e.currentTarget.style.background = ''; e.currentTarget.style.borderLeftColor = ''; } }
  },
    React.createElement('span', {
      style: {
        width: 14, height: 14, borderRadius: 3,
        background: 'rgba(59,130,246,0.12)', color: '#60a5fa',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 8, fontWeight: 600, flexShrink: 0
      }
    }, index),
    React.createElement('div', { style: { flex: 1, minWidth: 0 } },
      React.createElement('div', { style: { color: '#e2e8f0', fontSize: 10, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, scene.label),
      React.createElement('div', { style: { color: '#475569', fontSize: 9 } }, `${scene.duration.toFixed(1)}s \u00B7 ${scene.motion}`)
    ),
    React.createElement('div', {
      style: {
        padding: '1px 6px', borderRadius: 3, fontSize: 8,
        background: scene.intensity > 0.7 ? 'rgba(239,68,68,0.12)' : scene.intensity > 0.4 ? 'rgba(245,158,11,0.12)' : 'rgba(34,211,238,0.08)',
        color: scene.intensity > 0.7 ? '#fca5a5' : scene.intensity > 0.4 ? '#fde68a' : '#67e8f9',
        flexShrink: 0
      }
    }, `${Math.round(scene.intensity * 100)}%`)
  )
}