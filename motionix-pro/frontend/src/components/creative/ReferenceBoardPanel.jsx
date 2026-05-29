import React, { useState, useCallback, useEffect } from 'react'
import { usePlugin } from '../../contexts/PluginContext'
import { useNotifications } from '../../contexts/NotificationContext'

const BACKEND_URL = 'http://localhost:3001'

export default function ReferenceBoardPanel({ compact }) {
  const { state, actions } = usePlugin()
  const { notify } = useNotifications()
  const [dragOver, setDragOver] = useState(false)
  const [localReferences, setLocalReferences] = useState(state.references || [])
  const [urlInput, setUrlInput] = useState('')
  const [analyzing, setAnalyzing] = useState(false)
  const [selectedRef, setSelectedRef] = useState(null)

  useEffect(() => {
    setLocalReferences(state.references || [])
  }, [state.references])

  useEffect(() => {
    if (state.references && state.references.length > 0 && !state.referenceAnalysis) {
      analyzeReferences()
    }
  }, [state.references])

  const analyzeReferences = useCallback(async () => {
    const refs = state.references || localReferences
    if (refs.length === 0) return
    setAnalyzing(true)
    try {
      const res = await fetch(`${BACKEND_URL}/api/ai/references/cinematic-analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ references: refs.map(r => ({ url: r.url, name: r.name, type: r.type, caption: r.caption, tags: r.tags })) })
      })
      const data = await res.json()
      if (data.success) {
        actions.setCinematicReferenceAnalysis(data)
        actions.setReferenceAnalysis(data.synthesis || data)
      }
    } catch {}
    setAnalyzing(false)
  }, [state.references, localReferences, actions, state.referenceAnalysis])

  const handleDrop = useCallback((e) => {
    e.preventDefault()
    setDragOver(false)
    const files = Array.from(e.dataTransfer.files).filter(f => /image|video|svg/.test(f.type))
    if (files.length > 0) {
      const newRefs = files.map(f => ({ id: `ref_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, name: f.name, type: f.type.startsWith('video') ? 'video' : 'image', file: f, url: URL.createObjectURL(f) }))
      setLocalReferences(prev => [...prev, ...newRefs])
      actions.addReferences(newRefs)
      notify.success(`${files.length} reference${files.length > 1 ? 's' : ''} added`)
    }
  }, [actions, notify])

  const handleUrlAdd = useCallback(() => {
    if (!urlInput.trim()) return
    const newRef = { id: `url_${Date.now()}`, name: urlInput.split('/').pop() || urlInput.slice(0, 30), type: 'url', url: urlInput }
    setLocalReferences(prev => [...prev, newRef])
    actions.addReferences([newRef])
    setUrlInput('')
    notify.info('URL reference added')
  }, [urlInput, actions, notify])

  const removeRef = useCallback((id) => {
    const idx = localReferences.findIndex(r => r.id === id)
    if (idx >= 0) {
      setLocalReferences(prev => prev.filter(r => r.id !== id))
      actions.removeReference(idx)
    }
  }, [localReferences, actions])

  const addPlaceholder = useCallback((type) => {
    const placeholders = {
      moodboard: { id: `ref_${Date.now()}`, name: 'Moodboard Reference', type: 'placeholder', kind: 'moodboard' },
      style: { id: `ref_${Date.now()}`, name: 'Style Frame', type: 'placeholder', kind: 'style' },
      color: { id: `ref_${Date.now()}`, name: 'Color Palette', type: 'placeholder', kind: 'color' }
    }
    const ref = placeholders[type]
    if (ref) {
      setLocalReferences(prev => [...prev, ref])
      actions.addReferences([ref])
    }
  }, [actions])

  const analysis = state.cinematicReferenceAnalysis
  const synthesis = analysis?.synthesis

  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 8, maxHeight: compact ? 200 : 420 } },
    React.createElement('div', {
      onDragOver: (e) => { e.preventDefault(); setDragOver(true) },
      onDragLeave: () => setDragOver(false),
      onDrop: handleDrop,
      style: {
        border: `2px dashed ${dragOver ? 'rgba(59,130,246,0.5)' : 'var(--border-default)'}`,
        borderRadius: 10, padding: 16, textAlign: 'center', cursor: 'pointer',
        background: dragOver ? 'rgba(59,130,246,0.08)' : 'transparent',
        transition: 'all 0.2s ease'
      }
    },
      React.createElement('div', { style: { fontSize: 11, color: '#64748b' } }, 'Drop images, videos, or references here'),
      React.createElement('div', { style: { fontSize: 9, color: 'var(--text-tertiary)', marginTop: 3 } }, 'PNG, JPG, WEBP, SVG, MP4, MOV')
    ),
    React.createElement('div', { style: { display: 'flex', gap: 6 } },
      React.createElement('input', {
        type: 'text', value: urlInput,
        onChange: (e) => setUrlInput(e.target.value),
        onKeyDown: (e) => { if (e.key === 'Enter') handleUrlAdd() },
        placeholder: 'Paste image/video URL...',
        style: {
          flex: 1, padding: '6px 10px', borderRadius: 6,
          background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-default)',
          color: '#e2e8f0', fontSize: 10, fontFamily: 'inherit', outline: 'none'
        }
      }),
      React.createElement('button', { onClick: handleUrlAdd, style: { ...btnStyle } }, 'Add URL')
    ),
    React.createElement('div', { style: { display: 'flex', gap: 4 } },
      ['moodboard', 'style', 'color'].map(type => React.createElement('button', {
        key: type, onClick: () => addPlaceholder(type),
        style: { ...chipsStyle }
      }, `+ ${type.charAt(0).toUpperCase() + type.slice(1)}`)),
      localReferences.length > 0 && !analyzing && React.createElement('button', {
        onClick: analyzeReferences,
        style: { ...chipsStyle, borderColor: 'rgba(59,130,246,0.3)', color: '#60a5fa' }
      }, 'Analyze')
    ),
    localReferences.length > 0 && analyzing && React.createElement('div', {
      style: { padding: '6px 10px', borderRadius: 6, background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.15)', fontSize: 9, color: '#60a5fa', display: 'flex', gap: 6, alignItems: 'center' }
    },
      React.createElement('div', { style: { width: 10, height: 10, border: '2px solid rgba(59,130,246,0.2)', borderTopColor: '#3b82f6', borderRadius: '50%', animation: 'spin 0.6s linear infinite' } }),
      'Analyzing cinematic attributes...'
    ),
    synthesis && React.createElement('div', {
      style: { padding: 8, borderRadius: 6, background: 'rgba(139,92,246,0.06)', border: '1px solid rgba(139,92,246,0.15)' }
    },
      React.createElement('div', { style: { fontSize: 9, color: '#a78bfa', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 4 } }, 'Cinematic Analysis'),
      React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 3 } },
        React.createElement(AnalysisRow, { label: 'Style', value: synthesis.dominantStyle }),
        React.createElement(AnalysisRow, { label: 'Pacing', value: synthesis.dominantPacing }),
        React.createElement(AnalysisRow, { label: 'Tone', value: synthesis.dominantTone }),
        synthesis.cinematicLanguage && React.createElement(AnalysisRow, {
          label: 'Language',
          value: synthesis.cinematicLanguage.slice(0, 3).join(', ')
        })
      )
    ),
    analysis && !synthesis && analysis.references && React.createElement('div', {
      style: { padding: 8, borderRadius: 6, background: 'rgba(139,92,246,0.06)', border: '1px solid rgba(139,92,246,0.15)' }
    },
      React.createElement('div', { style: { fontSize: 9, color: '#a78bfa', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 4 } }, 'Reference Analysis'),
      React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
        analysis.references.slice(0, 3).map((ref, i) =>
          React.createElement('div', {
            key: i,
            style: { fontSize: 9, color: '#94a3b8', cursor: 'pointer', padding: '4px 6px', borderRadius: 4, background: selectedRef === i ? 'rgba(139,92,246,0.1)' : 'transparent' },
            onClick: () => setSelectedRef(selectedRef === i ? null : i)
          },
            React.createElement('div', { style: { color: '#e2e8f0', fontWeight: 500, marginBottom: 2 } }, ref.style || 'Reference'),
            selectedRef === i && React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 2, marginTop: 4 } },
              React.createElement(AnalysisRow, { label: 'Typography', value: ref.typographyStyle }),
              React.createElement(AnalysisRow, { label: 'Camera', value: ref.cameraMovementStyle }),
              React.createElement(AnalysisRow, { label: 'Pacing', value: ref.cinematicPacing }),
              React.createElement(AnalysisRow, { label: 'Emotion', value: ref.emotionalTone }),
              ref.colorPalette && React.createElement('div', { style: { display: 'flex', gap: 4, marginTop: 2 } },
                ref.colorPalette.primary && React.createElement(ColorDot, { color: ref.colorPalette.primary }),
                ref.colorPalette.secondary && React.createElement(ColorDot, { color: ref.colorPalette.secondary }),
                ref.colorPalette.accent && React.createElement(ColorDot, { color: ref.colorPalette.accent })
              )
            )
          )
        )
      )
    ),
    React.createElement('div', { style: { flex: 1, overflow: 'auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 6, alignContent: 'start' } },
      localReferences.length === 0 && !synthesis
        ? React.createElement('div', { style: { gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center', justifyContent: 'center', padding: '16px 12px' } },
            React.createElement('div', { style: { fontSize: 20, opacity: 0.2 } }, '\uD83D\uDDBC'),
            React.createElement('div', { style: { fontSize: 10, color: '#64748b', textAlign: 'center' } }, 'No references yet'),
            React.createElement('div', { style: { fontSize: 9, color: 'var(--text-tertiary)', textAlign: 'center', maxWidth: 220, lineHeight: 1.5 } },
              'AI can still generate creative direction automatically from your text brief'
            )
          )
        : localReferences.map(ref => React.createElement(ReferenceCard, { key: ref.id, ref, onRemove: removeRef, onSelect: setSelectedRef }))
    )
  )
}

function AnalysisRow({ label, value }) {
  return React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: 9 } },
    React.createElement('span', { style: { color: '#64748b' } }, label),
    React.createElement('span', { style: { color: '#c4b5fd', textAlign: 'right', maxWidth: '60%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, value || '-')
  )
}

function ColorDot({ color }) {
  const isValidColor = /^#[0-9A-Fa-f]{6}$|^#[0-9A-Fa-f]{3}$/.test(color)
  return React.createElement('div', {
    style: {
      width: 14, height: 14, borderRadius: '50%',
      background: isValidColor ? color : 'linear-gradient(135deg, #667eea, #764ba2)',
      border: '1px solid rgba(255,255,255,0.1)'
    }
  })
}

const btnStyle = {
  padding: '8px 14px', borderRadius: 6, border: 'none',
  cursor: 'pointer', fontFamily: 'inherit', fontSize: 11,
  background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', color: 'white', fontWeight: 500
}

const chipsStyle = {
  padding: '4px 10px', borderRadius: 6, border: '1px solid var(--border-default)',
  cursor: 'pointer', fontSize: 10, fontFamily: 'inherit',
  background: 'rgba(148,163,184,0.06)', color: '#94a3b8'
}

function ReferenceCard({ ref, onRemove, onSelect }) {
  return React.createElement('div', {
    style: {
      background: 'rgba(20,20,48,0.6)', backdropFilter: 'blur(16px)', borderRadius: 12,
      border: '1px solid rgba(148,163,184,0.1)',
      padding: 8, position: 'relative',
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
      cursor: 'pointer', transition: 'all 0.15s ease'
    }
  },
    React.createElement('div', {
      style: {
        width: '100%', aspectRatio: '16/10', borderRadius: 6,
        background: 'rgba(0,0,0,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center',
        border: '1px solid var(--border-default)', overflow: 'hidden',
        fontSize: 24, color: '#334155'
      }
    },
      ref.kind === 'moodboard' ? '\uD83D\uDCCB' : ref.kind === 'style' ? '\u2728' : ref.kind === 'color' ? '\uD83C\uDFA8' : ref.type === 'image' ? '\uD83D\uDDBC' : ref.type === 'video' ? '\uD83C\uDFA5' : '\uD83D\uDD17'
    ),
    React.createElement('div', { style: { fontSize: 10, color: '#94a3b8', textAlign: 'center', wordBreak: 'break-all', lineHeight: 1.3 } },
      ref.name.length > 24 ? ref.name.slice(0, 24) + '...' : ref.name
    ),
    React.createElement('button', {
      onClick: (e) => { e.stopPropagation(); onRemove(ref.id) },
      style: {
        position: 'absolute', top: 4, right: 4, width: 18, height: 18,
        borderRadius: '50%', border: 'none', cursor: 'pointer',
        background: 'rgba(239,68,68,0.2)', color: '#ef4444',
        fontSize: 10, display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: 'inherit'
      }
    }, '\u00D7')
  )
}
