import React, { useState } from 'react'
import { useWorkflowStore } from '../../stores/useWorkflowStore'

export default function SceneStackPanel() {
  const scenes = useWorkflowStore(s => s.scenes)
  const activeSceneId = useWorkflowStore(s => s.activeSceneId)
  const setActiveScene = useWorkflowStore(s => s.setActiveScene)
  const addScene = useWorkflowStore(s => s.addScene)
  const removeScene = useWorkflowStore(s => s.removeScene)
  const reorderScene = useWorkflowStore(s => s.reorderScene)
  const updateScene = useWorkflowStore(s => s.updateScene)
  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')

  const handleStartRename = (scene) => {
    setEditingId(scene.id)
    setEditName(scene.name)
  }

  const handleFinishRename = () => {
    if (editingId && editName.trim()) {
      updateScene(editingId, { name: editName.trim() })
    }
    setEditingId(null)
  }

  const handleMoveUp = (idx) => {
    if (idx > 0) reorderScene(idx, idx - 1)
  }

  const handleMoveDown = (idx) => {
    if (idx < scenes.length - 1) reorderScene(idx, idx + 1)
  }

  const totalDuration = scenes.reduce((sum, s) => sum + (s.duration || 2), 0)

  return React.createElement('div', {
    style: {
      display: 'flex', flexDirection: 'column', height: '100%',
      background: 'rgba(12,12,34,0.5)',
      borderRight: '1px solid var(--border-default)',
      overflow: 'hidden'
    }
  },
    React.createElement('div', {
      style: {
        padding: '8px 10px', borderBottom: '1px solid var(--border-default)',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        flexShrink: 0
      }
    },
      React.createElement('span', { style: { fontSize: 9, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.6 } },
        `Scenes (${scenes.length})`
      ),
      React.createElement('span', { style: { fontSize: 9, color: '#475569' } },
        `${totalDuration.toFixed(1)}s`
      )
    ),
    React.createElement('div', { style: { flex: 1, overflow: 'auto', padding: '4px 6px' } },
      scenes.length === 0
        ? React.createElement('div', { style: { padding: 20, textAlign: 'center', color: '#475569', fontSize: 10 } },
            'No scenes yet'
          )
        : React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 3 } },
            scenes.map((scene, idx) =>
              React.createElement(SceneCard, {
                key: scene.id, scene, idx, total: scenes.length,
                isActive: scene.id === activeSceneId,
                isEditing: editingId === scene.id,
                editName,
                onSelect: () => setActiveScene(scene.id),
                onStartRename: () => handleStartRename(scene),
                setEditName,
                onFinishRename: handleFinishRename,
                onMoveUp: () => handleMoveUp(idx),
                onMoveDown: () => handleMoveDown(idx),
                onRemove: () => removeScene(scene.id),
                onDurationChange: (val) => updateScene(scene.id, { duration: Math.max(0.5, parseFloat(val) || 2) })
              })
            )
          )
    ),
    React.createElement('div', {
      style: {
        padding: '6px 8px', borderTop: '1px solid var(--border-default)',
        display: 'flex', gap: 4, flexShrink: 0
      }
    },
      React.createElement('button', {
        onClick: addScene,
        style: {
          flex: 1, padding: '5px 0', borderRadius: 4, border: '1px dashed var(--border-default)',
          background: 'transparent', color: '#64748b', cursor: 'pointer',
          fontSize: 9, fontFamily: 'inherit', transition: 'all 0.12s ease'
        },
        onMouseEnter: (e) => { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.color = '#94a3b8' },
        onMouseLeave: (e) => { e.currentTarget.style.background = ''; e.currentTarget.style.color = '' }
      }, '+ Add Scene')
    )
  )
}

function SceneCard({ scene, idx, total, isActive, isEditing, editName, onSelect, onStartRename, setEditName, onFinishRename, onMoveUp, onMoveDown, onRemove, onDurationChange }) {
  return React.createElement('div', {
    onClick: onSelect,
    style: {
      padding: '6px 8px', borderRadius: 5, cursor: 'pointer',
      background: isActive ? 'rgba(59,130,246,0.1)' : 'rgba(148,163,184,0.03)',
      border: `1px solid ${isActive ? 'rgba(59,130,246,0.3)' : 'var(--border-default)'}`,
      boxShadow: isActive ? '0 0 12px rgba(59,130,246,0.12), inset 0 0 20px rgba(59,130,246,0.04)' : 'none',
      transition: 'all 0.15s ease',
      position: 'relative'
    },
    onMouseEnter: (e) => { if (!isActive) { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.borderColor = 'var(--border-hover)' } },
    onMouseLeave: (e) => { if (!isActive) { e.currentTarget.style.background = ''; e.currentTarget.style.borderColor = '' } }
  },
    React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 5 } },
      React.createElement('div', {
        style: {
          display: 'flex', flexDirection: 'column', gap: 1, alignItems: 'center',
          color: '#475569', fontSize: 8
        }
      },
        idx > 0 && React.createElement('span', {
          onClick: (e) => { e.stopPropagation(); onMoveUp() },
          style: { cursor: 'pointer', lineHeight: 1 }
        }, '\u25B2'),
        React.createElement('span', { style: { fontSize: 9, color: isActive ? '#60a5fa' : '#64748b', fontWeight: 600 } }, idx + 1),
        idx < total - 1 && React.createElement('span', {
          onClick: (e) => { e.stopPropagation(); onMoveDown() },
          style: { cursor: 'pointer', lineHeight: 1 }
        }, '\u25BC')
      ),
      React.createElement('div', { style: { flex: 1, minWidth: 0 } },
        isEditing
          ? React.createElement('input', {
            autoFocus: true,
            value: editName,
            onChange: (e) => setEditName(e.target.value),
            onBlur: onFinishRename,
            onKeyDown: (e) => { if (e.key === 'Enter') onFinishRename() },
            onClick: (e) => e.stopPropagation(),
            style: {
              width: '100%', padding: '1px 4px', borderRadius: 3,
              border: '1px solid rgba(59,130,246,0.4)',
              background: 'rgba(0,0,0,0.3)', color: '#e2e8f0',
              fontSize: 10, fontFamily: 'inherit', outline: 'none'
            }
          })
          : React.createElement('div', {
            onDoubleClick: (e) => { e.stopPropagation(); onStartRename() },
            style: { fontSize: 10, color: isActive ? '#e2e8f0' : '#94a3b8', fontWeight: isActive ? 500 : 400, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }
          }, scene.name)
      ),
      React.createElement('button', {
        onClick: (e) => { e.stopPropagation(); onRemove() },
        style: {
          background: 'none', border: 'none', color: '#475569', cursor: 'pointer',
          fontSize: 10, padding: '1px 3px', fontFamily: 'inherit', lineHeight: 1,
          opacity: isActive ? 1 : 0.3
        },
        onMouseEnter: (e) => { e.currentTarget.style.color = '#ef4444' },
        onMouseLeave: (e) => { e.currentTarget.style.color = '#475569' }
      }, '\u00D7')
    ),
    React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 4, marginTop: 3 } },
      React.createElement('input', {
        type: 'range', min: 0.5, max: 10, step: 0.5,
        value: scene.duration || 2,
        onClick: (e) => e.stopPropagation(),
        onChange: (e) => onDurationChange(e.target.value),
        style: { flex: 1, height: 2, accentColor: '#3b82f6', cursor: 'pointer' }
      }),
      React.createElement('span', { style: { fontSize: 8, color: '#475569', minWidth: 28, textAlign: 'right' } },
        `${(scene.duration || 2).toFixed(1)}s`
      )
    )
  )
}
