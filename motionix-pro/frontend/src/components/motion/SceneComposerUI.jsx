import React, { useState } from 'react'
import { usePlugin } from '../../contexts/PluginContext'

export default function SceneComposerUI() {
  const { state, actions } = usePlugin()
  const design = state.designPreview
  const scenes = design?.scenes || state.previewCache ? Object.values(state.previewCache).filter(p => p.type === 'design').map(() => ({ purpose: 'scene', duration: 2 })) : []
  const [localScenes, setLocalScenes] = useState(scenes.length > 0 ? scenes : [{ purpose: 'New Scene', duration: 2, motion: 'default' }])

  const handleAddScene = () => {
    const newScene = { purpose: `Scene ${localScenes.length + 1}`, duration: 2, motion: 'default' }
    setLocalScenes(prev => [...prev, newScene])
  }

  const handleRemoveScene = (idx) => {
    setLocalScenes(prev => prev.filter((_, i) => i !== idx))
  }

  const handleAutoStructure = () => {
    const autoScenes = [
      { purpose: 'Opening Hook', duration: 1.5, motion: 'cinematic_weighted' },
      { purpose: 'Main Content', duration: 3.0, motion: 'precision_slide' },
      { purpose: 'Call to Action', duration: 2.0, motion: 'snappy_pop' }
    ]
    setLocalScenes(autoScenes)
  }

  const displayScenes = localScenes.length > 0 ? localScenes : (scenes.length > 0 ? scenes : [])

  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
    React.createElement('div', { className: 'glass-panel', style: { padding: 14 } },
      React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 } },
        React.createElement('span', { style: labelStyle }, 'Scene Structure'),
        React.createElement('div', { style: { display: 'flex', gap: 4 } },
          React.createElement('button', { onClick: handleAddScene, style: btnStyle }, '+ Add Scene'),
          React.createElement('button', { onClick: handleAutoStructure, style: { ...btnStyle, background: 'rgba(148,163,184,0.06)', color: '#94a3b8' } }, 'Auto-Structure')
        )
      ),
      displayScenes.length === 0
        ? React.createElement('div', { style: { padding: 24, textAlign: 'center', color: '#475569', fontSize: 11 } }, 'No scenes yet. Generate creative direction first.')
        : React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
            displayScenes.map((scene, i) => React.createElement(SceneRow, {
              key: i, scene, index: i, total: displayScenes.length,
              onEdit: () => {},
              onRemove: () => handleRemoveScene(i)
            }))
          )
    ),
    React.createElement('div', { className: 'glass-panel', style: { padding: 14 } },
      React.createElement('span', { style: labelStyle }, 'Transition Overview'),
      displayScenes.length <= 1
        ? React.createElement('div', { style: { padding: 16, textAlign: 'center', color: '#475569', fontSize: 11 } }, 'Add multiple scenes to view transitions')
        : React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 3 } },
            displayScenes.slice(0, -1).map((_, i) => React.createElement('div', {
              key: i,
              style: { display: 'flex', alignItems: 'center', gap: 6, padding: '4px 8px', borderRadius: 4, background: 'rgba(148,163,184,0.03)', fontSize: 11, color: '#94a3b8' }
            },
              React.createElement('span', { style: { color: '#475569' } }, `Scene ${i + 1} \u2192 ${i + 2}`),
              React.createElement('span', { style: { flex: 1 } }, 'crossfade'),
              React.createElement('span', { style: { color: '#475569' } }, '0.5s')
            ))
          )
    ),
    React.createElement('div', { className: 'glass-panel', style: { padding: 12, display: 'flex', gap: 8 } },
      React.createElement('button', {
        onClick: () => { actions.updateCinematic('scenes', localScenes) },
        style: { ...btnStyle, flex: 1, background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', color: 'white' }
      }, 'Apply Changes'),
      React.createElement('button', {
        onClick: () => setLocalScenes([{ purpose: 'New Scene', duration: 2, motion: 'default' }]),
        style: { ...btnStyle, flex: 1, background: 'rgba(148,163,184,0.06)', color: '#94a3b8' }
      }, 'Reset')
    )
  )
}

function SceneRow({ scene, index, total, onEdit, onRemove }) {
  return React.createElement('div', {
    style: {
      display: 'flex', alignItems: 'center', gap: 6,
      padding: '6px 8px', borderRadius: 6,
      background: 'rgba(148,163,184,0.03)',
      border: '1px solid var(--border-default)', cursor: 'pointer',
      transition: 'all 0.15s ease'
    }
  },
    React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'center', color: '#475569', fontSize: 9 } },
      index > 0 && React.createElement('span', null, '\u25B2'),
      React.createElement('span', { style: { color: '#64748b' } }, index + 1),
      index < total - 1 && React.createElement('span', null, '\u25BC')
    ),
    React.createElement('div', { style: { flex: 1, fontSize: 11 } },
      React.createElement('div', { style: { color: '#e2e8f0' } }, scene.purpose || 'Untitled'),
      React.createElement('div', { style: { fontSize: 10, color: '#475569' } }, `${scene.duration || 2}s | ${scene.motion || 'default'}`)
    ),
    React.createElement('div', { style: { display: 'flex', gap: 4 } },
      React.createElement('button', { onClick: onEdit, style: iconBtn, title: 'Edit scene' }, '\u270E'),
      React.createElement('button', { onClick: onRemove, style: { ...iconBtn, color: '#ef4444' }, title: 'Remove scene' }, '\u2716')
    )
  )
}

const labelStyle = { color: '#94a3b8', fontSize: 11, textTransform: 'uppercase', letterSpacing: 1, display: 'block' }
const btnStyle = { padding: '6px 12px', borderRadius: 6, border: '1px solid var(--border-default)', cursor: 'pointer', fontSize: 10, fontFamily: 'inherit' }
const iconBtn = { background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: 12, padding: '2px', fontFamily: 'inherit' }