import React, { useState } from 'react'
import { useWorkflowStore } from '../../stores/useWorkflowStore'

const ASPECT_OPTIONS = [
  { id: '16:9', label: '16:9', w: 16, h: 9 },
  { id: '9:16', label: '9:16', w: 9, h: 16 },
  { id: '4:3', label: '4:3', w: 4, h: 3 },
  { id: '1:1', label: '1:1', w: 1, h: 1 },
  { id: '21:9', label: '21:9', w: 21, h: 9 }
]

export default function CompositionViewer() {
  const scenes = useWorkflowStore(s => s.scenes)
  const activeSceneId = useWorkflowStore(s => s.activeSceneId)
  const compositionAspect = useWorkflowStore(s => s.compositionAspect)
  const zoomLevel = useWorkflowStore(s => s.zoomLevel)
  const showSafeFrames = useWorkflowStore(s => s.showSafeFrames)
  const playPreview = useWorkflowStore(s => s.playPreview)
  const setCompositionAspect = useWorkflowStore(s => s.setCompositionAspect)
  const setZoomLevel = useWorkflowStore(s => s.setZoomLevel)
  const setShowSafeFrames = useWorkflowStore(s => s.setShowSafeFrames)
  const togglePlayPreview = useWorkflowStore(s => s.togglePlayPreview)

  const activeScene = scenes.find(s => s.id === activeSceneId)
  const [showAspectMenu, setShowAspectMenu] = useState(false)

  const aspect = ASPECT_OPTIONS.find(a => a.id === compositionAspect) || ASPECT_OPTIONS[0]
  const aspectRatio = aspect.w / aspect.h

  const canvasWidth = 480
  const canvasHeight = Math.round(canvasWidth / aspectRatio)

  return React.createElement('div', {
    style: {
      display: 'flex', flexDirection: 'column', height: '100%',
      background: 'rgba(6,6,18,0.6)',
      overflow: 'hidden'
    }
  },
    React.createElement('div', {
      style: {
        display: 'flex', alignItems: 'center', gap: 4,
        padding: '4px 10px', borderBottom: '1px solid var(--border-default)',
        background: 'rgba(12,12,34,0.4)', flexShrink: 0
      }
    },
      React.createElement(ToolBtn, {
        active: playPreview,
        onClick: togglePlayPreview,
        title: playPreview ? 'Stop Preview' : 'Play Preview'
      }, playPreview ? '\u25A0' : '\u25B6'),
      React.createElement('div', { style: { width: 1, height: 14, background: 'var(--border-default)', margin: '0 4px' } }),
      React.createElement(ToolBtn, {
        onClick: () => setZoomLevel(Math.min(2, zoomLevel + 0.25)),
        title: 'Zoom In'
      }, '+'),
      React.createElement('span', { style: { fontSize: 9, color: '#475569', minWidth: 30, textAlign: 'center' } },
        `${Math.round(zoomLevel * 100)}%`
      ),
      React.createElement(ToolBtn, {
        onClick: () => setZoomLevel(Math.max(0.25, zoomLevel - 0.25)),
        title: 'Zoom Out'
      }, '\u2212'),
      React.createElement('div', { style: { width: 1, height: 14, background: 'var(--border-default)', margin: '0 4px' } }),
      React.createElement('div', { style: { position: 'relative' } },
        React.createElement(ToolBtn, {
          onClick: () => setShowAspectMenu(!showAspectMenu),
          title: 'Aspect Ratio'
        }, compositionAspect),
        showAspectMenu && React.createElement('div', {
          style: {
            position: 'absolute', top: '100%', left: 0, zIndex: 20,
            background: 'rgba(22,22,56,0.98)', backdropFilter: 'blur(16px)',
            border: '1px solid var(--border-default)', borderRadius: 6,
            padding: 4, display: 'flex', flexDirection: 'column', gap: 2,
            minWidth: 60
          }
        },
          ASPECT_OPTIONS.map(a => React.createElement('button', {
            key: a.id,
            onClick: () => { setCompositionAspect(a.id); setShowAspectMenu(false) },
            style: {
              padding: '3px 8px', borderRadius: 4, border: 'none',
              background: a.id === compositionAspect ? 'rgba(59,130,246,0.12)' : 'transparent',
              color: a.id === compositionAspect ? '#60a5fa' : '#94a3b8',
              cursor: 'pointer', fontSize: 9, fontFamily: 'inherit', textAlign: 'left'
            }
          }, a.label))
        )
      ),
      React.createElement('div', { style: { flex: 1 } }),
      React.createElement(ToolBtn, {
        active: showSafeFrames,
        onClick: () => setShowSafeFrames(!showSafeFrames),
        title: 'Toggle Safe Frames'
      }, '\u25A2'),
      React.createElement('span', { style: { fontSize: 9, color: '#475569' } },
        `${canvasWidth}\u00D7${canvasHeight}`
      )
    ),
    React.createElement('div', {
      style: {
        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
        overflow: 'auto', padding: 12,
        background: 'radial-gradient(ellipse at center, rgba(59,130,246,0.03) 0%, transparent 70%)'
      }
    },
      React.createElement('div', {
        style: {
          position: 'relative',
          width: canvasWidth * zoomLevel,
          height: canvasHeight * zoomLevel,
          background: 'rgba(12,12,34,0.9)',
          borderRadius: 4,
          border: '1px solid rgba(148,163,184,0.15)',
          boxShadow: '0 0 40px rgba(0,0,0,0.4), 0 0 80px rgba(59,130,246,0.06)',
          overflow: 'hidden',
          flexShrink: 0
        }
      },
        showSafeFrames && React.createElement(React.Fragment, null,
          React.createElement('div', {
            style: {
              position: 'absolute', inset: '5%', border: '1px solid rgba(148,163,184,0.1)',
              borderRadius: 2, pointerEvents: 'none', zIndex: 5
            }
          }),
          React.createElement('div', {
            style: {
              position: 'absolute', inset: '10%', border: '1px solid rgba(148,163,184,0.08)',
              borderRadius: 2, pointerEvents: 'none', zIndex: 5
            }
          }),
          React.createElement('div', {
            style: {
              position: 'absolute', left: '50%', top: 0, bottom: 0,
              width: 1, background: 'rgba(148,163,184,0.05)',
              pointerEvents: 'none', zIndex: 5
            }
          }),
          React.createElement('div', {
            style: {
              position: 'absolute', top: '50%', left: 0, right: 0,
              height: 1, background: 'rgba(148,163,184,0.05)',
              pointerEvents: 'none', zIndex: 5
            }
          }),
          React.createElement('div', {
            style: {
              position: 'absolute', left: 0, top: 0, right: 0, bottom: 0,
              background: 'repeating-linear-gradient(0deg, transparent, transparent 40px, rgba(148,163,184,0.03) 40px, rgba(148,163,184,0.03) 41px), repeating-linear-gradient(90deg, transparent, transparent 40px, rgba(148,163,184,0.03) 40px, rgba(148,163,184,0.03) 41px)',
              pointerEvents: 'none', zIndex: 4
            }
          })
        ),
        React.createElement('div', {
          style: {
            position: 'absolute', inset: 0, display: 'flex',
            flexDirection: 'column', alignItems: 'center',
            justifyContent: 'center', padding: '8%',
            zIndex: 3
          }
        },
          activeScene && activeScene.layers && activeScene.layers.map((layer, i) =>
            React.createElement(CanvasLayer, {
              key: layer.id || i, layer, index: i,
              total: activeScene.layers?.length || 0
            })
          ),
          !activeScene?.layers?.length && React.createElement('div', {
            style: { color: '#334155', fontSize: 11, textAlign: 'center' }
          }, 'No layers in this scene')
        ),
        React.createElement('div', {
          style: {
            position: 'absolute', bottom: 6, left: '50%', transform: 'translateX(-50%)',
            padding: '2px 10px', borderRadius: 4,
            background: 'rgba(0,0,0,0.6)', fontSize: 8, color: '#475569',
            zIndex: 10, whiteSpace: 'nowrap'
          }
        },
          `${activeScene?.name || 'Untitled'} \u00B7 ${(activeScene?.duration || 2).toFixed(1)}s`
        ),
        playPreview && React.createElement('div', {
          style: {
            position: 'absolute', top: 6, right: 6, zIndex: 10,
            width: 6, height: 6, borderRadius: '50%',
            background: '#ef4444', boxShadow: '0 0 8px rgba(239,68,68,0.5)',
            animation: 'pulse 0.8s infinite'
          }
        })
      )
    )
  )
}

function ToolBtn({ children, onClick, active, title }) {
  const [hover, setHover] = useState(false)
  return React.createElement('button', {
    onClick, title,
    onMouseEnter: () => setHover(true),
    onMouseLeave: () => setHover(false),
    style: {
      padding: '2px 6px', borderRadius: 3, border: 'none',
      background: active ? 'rgba(59,130,246,0.15)' : hover ? 'var(--bg-hover)' : 'transparent',
      color: active ? '#60a5fa' : hover ? '#cbd5e1' : '#475569',
      cursor: 'pointer', fontSize: 9, fontFamily: 'inherit',
      lineHeight: 1.4, transition: 'all 0.1s ease'
    }
  }, children)
}

function CanvasLayer({ layer, index, total }) {
  const isText = layer.type === 'text'
  const baseFontSize = layer.fontSize || (total > 2 ? 24 : 36)
  const isMain = index === 0
  const yOffset = isMain ? 0 : 50

  return React.createElement('div', {
    style: {
      position: 'absolute',
      left: '50%',
      top: `calc(50% + ${yOffset}px)`,
      transform: 'translate(-50%, -50%)',
      color: '#e2e8f0',
      fontSize: baseFontSize,
      fontWeight: isMain ? 700 : 400,
      textAlign: 'center',
      whiteSpace: 'nowrap',
      fontFamily: "'Inter', sans-serif",
      letterSpacing: isMain ? '0.02em' : '0.05em',
      textShadow: '0 0 30px rgba(0,0,0,0.5), 0 2px 4px rgba(0,0,0,0.3)',
      opacity: 0.7
    }
  }, isText ? (layer.label || 'Text Layer') : '\u25A0 Placeholder')
}
