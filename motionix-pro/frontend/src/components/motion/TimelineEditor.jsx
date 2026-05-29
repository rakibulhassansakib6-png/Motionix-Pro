import React, { useState } from 'react'
import { useWorkflowStore } from '../../stores/useWorkflowStore'

const TRACK_COLORS = {
  scene: '#3b82f6',
  text: '#22d3ee',
  camera: '#8b5cf6',
  transition: '#f59e0b',
  effect: '#ef4444'
}

export default function TimelineEditor() {
  const scenes = useWorkflowStore(s => s.scenes)
  const timelineDuration = useWorkflowStore(s => s.timelineDuration)
  const timelineCurrentTime = useWorkflowStore(s => s.timelineCurrentTime)
  const timelineTracks = useWorkflowStore(s => s.timelineTracks)
  const snapEnabled = useWorkflowStore(s => s.snapEnabled)
  const autoPacing = useWorkflowStore(s => s.autoPacing)
  const rippleTiming = useWorkflowStore(s => s.rippleTiming)
  const cinematicPacing = useWorkflowStore(s => s.cinematicPacing)
  const setTimelineDuration = useWorkflowStore(s => s.setTimelineDuration)
  const setTimelineCurrentTime = useWorkflowStore(s => s.setTimelineCurrentTime)
  const setSnapEnabled = useWorkflowStore(s => s.setSnapEnabled)
  const setAutoPacing = useWorkflowStore(s => s.setAutoPacing)
  const setRippleTiming = useWorkflowStore(s => s.setRippleTiming)
  const setCinematicPacing = useWorkflowStore(s => s.setCinematicPacing)

  const [draggingBlock, setDraggingBlock] = useState(null)
  const [resizingBlock, setResizingBlock] = useState(null)
  const pixelsPerSecond = 60
  const rulerHeight = 22
  const trackHeight = 36

  const sceneClips = scenes.map((scene, i) => ({
    id: `scene_${scene.id}`,
    label: scene.name,
    start: scenes.slice(0, i).reduce((sum, s) => sum + (s.duration || 2), 0),
    duration: scene.duration || 2,
    trackType: 'scene',
    sceneId: scene.id
  }))

  const totalWidth = Math.max(pixelsPerSecond * timelineDuration, 400)

  const timeToX = (t) => t * pixelsPerSecond
  const xToTime = (x) => x / pixelsPerSecond

  const handleRulerClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    setTimelineCurrentTime(Math.max(0, Math.min(timelineDuration, xToTime(x))))
  }

  const handleBlockDragStart = (clipId, e) => {
    e.stopPropagation()
    setDraggingBlock({ clipId, startX: e.clientX, origStart: sceneClips.find(c => c.id === clipId)?.start || 0 })
  }

  const handleResizeStart = (clipId, e) => {
    e.stopPropagation()
    const clip = sceneClips.find(c => c.id === clipId)
    setResizingBlock({ clipId, startX: e.clientX, origDuration: clip?.duration || 2 })
  }

  const currentTimeX = timeToX(timelineCurrentTime)

  return React.createElement('div', {
    style: {
      display: 'flex', flexDirection: 'column', height: '100%',
      background: 'rgba(6,6,18,0.5)',
      overflow: 'hidden'
    }
  },
    React.createElement('div', {
      style: {
        display: 'flex', alignItems: 'center', gap: 6,
        padding: '4px 10px', borderBottom: '1px solid var(--border-default)',
        background: 'rgba(12,12,34,0.4)', flexShrink: 0
      }
    },
      React.createElement('span', { style: { fontSize: 9, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.6 } },
        'Timeline'
      ),
      React.createElement('span', { style: { fontSize: 9, color: '#475569' } },
        `${scenes.reduce((s, sc) => s + (sc.duration || 2), 0).toFixed(1)}s`
      ),
      React.createElement('div', { style: { flex: 1 } }),
      React.createElement('span', { style: { fontSize: 9, color: '#475569' } },
        `${timelineCurrentTime.toFixed(1)}s`
      ),
      React.createElement('input', {
        type: 'range', min: 0.25, max: 3, step: 0.25,
        value: 1,
        onChange: (e) => {},
        style: { width: 50, height: 2, accentColor: '#3b82f6', cursor: 'pointer' }
      })
    ),
    React.createElement('div', { style: { flex: 1, overflow: 'auto', position: 'relative' } },
      React.createElement('div', { style: { minWidth: totalWidth, position: 'relative' } },
        React.createElement('div', {
          onClick: handleRulerClick,
          style: {
            height: rulerHeight,
            background: 'rgba(12,12,34,0.6)',
            borderBottom: '1px solid var(--border-default)',
            position: 'sticky', top: 0, zIndex: 5,
            display: 'flex', alignItems: 'flex-end',
            cursor: 'pointer'
          }
        },
          Array.from({ length: Math.ceil(timelineDuration) + 1 }, (_, i) =>
            React.createElement('div', {
              key: i,
              style: {
                position: 'absolute',
                left: timeToX(i) - 12,
                bottom: 0,
                width: 24, textAlign: 'center',
                fontSize: 8, color: '#475569',
                borderLeft: '1px solid rgba(148,163,184,0.15)',
                paddingTop: 2
              }
            },
              React.createElement('span', { style: { display: 'block', marginBottom: 2 } }, `${i}s`),
              i < Math.ceil(timelineDuration) && React.createElement('div', {
                style: { height: 4, borderRight: '1px solid rgba(148,163,184,0.08)' }
              })
            )
          )
        ),
        React.createElement('div', {
          style: {
            position: 'absolute', top: 0, bottom: 0,
            left: currentTimeX, width: 1,
            background: '#ef4444',
            zIndex: 10, pointerEvents: 'none',
            boxShadow: '0 0 4px rgba(239,68,68,0.4)'
          }
        }),
        React.createElement('div', {
          style: {
            position: 'absolute', top: rulerHeight - 4, left: currentTimeX - 4,
            width: 8, height: 8, borderRadius: '50%',
            background: '#ef4444', zIndex: 11, pointerEvents: 'none'
          }
        }),
        timelineTracks.map((track, trackIdx) =>
          React.createElement(TimelineTrack, {
            key: track.id,
            track, trackIdx, trackHeight, scenes,
            sceneClips, pixelsPerSecond, timelineDuration,
            timeToX, handleBlockDragStart, handleResizeStart,
            draggingBlock, resizingBlock
          })
        )
      )
    ),
    React.createElement('div', {
      style: {
        display: 'flex', alignItems: 'center', gap: 4,
        padding: '5px 10px', borderTop: '1px solid var(--border-default)',
        background: 'rgba(12,12,34,0.5)', flexShrink: 0
      }
    },
      React.createElement(ToggleChip, {
        label: 'Snap', active: snapEnabled,
        onClick: () => setSnapEnabled(!snapEnabled)
      }),
      React.createElement(ToggleChip, {
        label: 'Auto Pacing', active: autoPacing,
        onClick: () => setAutoPacing(!autoPacing)
      }),
      React.createElement(ToggleChip, {
        label: 'Ripple', active: rippleTiming,
        onClick: () => setRippleTiming(!rippleTiming)
      }),
      React.createElement(ToggleChip, {
        label: 'Cinematic', active: cinematicPacing,
        onClick: () => setCinematicPacing(!cinematicPacing)
      })
    )
  )
}

function TimelineTrack({ track, trackIdx, trackHeight, scenes, sceneClips, pixelsPerSecond, timelineDuration, timeToX, handleBlockDragStart, handleResizeStart, draggingBlock, resizingBlock }) {
  const trackColor = TRACK_COLORS[track.type] || '#475569'
  const isScene = track.type === 'scene'

  return React.createElement('div', {
    style: {
      height: trackHeight,
      borderBottom: '1px solid rgba(148,163,184,0.06)',
      position: 'relative',
      background: trackIdx % 2 === 0 ? 'rgba(148,163,184,0.02)' : 'transparent'
    }
  },
    React.createElement('div', {
      style: {
        position: 'absolute', left: 0, top: 0, bottom: 0,
        width: 60, display: 'flex', alignItems: 'center',
        padding: '0 6px', zIndex: 2,
        background: 'rgba(12,12,34,0.7)',
        borderRight: '1px solid var(--border-default)',
        fontSize: 8, color: '#64748b', textTransform: 'uppercase',
        letterSpacing: 0.4
      }
    }, track.label),
    React.createElement('div', {
      style: {
        marginLeft: 60,
        height: '100%', position: 'relative'
      }
    },
      isScene && sceneClips.map((clip, i) => {
        const x = timeToX(clip.start)
        const w = Math.max(clip.duration * pixelsPerSecond, 4)
        return React.createElement(ClipBlock, {
          key: clip.id, clip, x, w, trackColor,
          onMouseDown: (e) => handleBlockDragStart(clip.id, e),
          onResizeMouseDown: (e) => handleResizeStart(clip.id, e),
          height: trackHeight - 8
        })
      })
    )
  )
}

function ClipBlock({ clip, x, w, trackColor, onMouseDown, onResizeMouseDown, height }) {
  return React.createElement('div', {
    onMouseDown,
    style: {
      position: 'absolute',
      left: x, top: 4, width: w, height: height,
      borderRadius: 3,
      background: `rgba(59,130,246,0.15)`,
      border: '1px solid rgba(59,130,246,0.3)',
      cursor: 'grab',
      display: 'flex', alignItems: 'center',
      padding: '0 6px',
      fontSize: 9, color: '#e2e8f0',
      overflow: 'hidden',
      whiteSpace: 'nowrap',
      textOverflow: 'ellipsis',
      transition: 'box-shadow 0.1s',
      zIndex: 3,
      userSelect: 'none'
    },
    onMouseEnter: (e) => { e.currentTarget.style.boxShadow = '0 0 8px rgba(59,130,246,0.2)' },
    onMouseLeave: (e) => { e.currentTarget.style.boxShadow = '' }
  },
    React.createElement('span', { style: { fontSize: 8, opacity: 0.7 } }, clip.label),
    React.createElement('div', { style: { flex: 1 } }),
    React.createElement('div', {
      onMouseDown: onResizeMouseDown,
      style: {
        width: 4, height: '100%', cursor: 'ew-resize',
        background: 'rgba(148,163,184,0.15)',
        borderRadius: 2, flexShrink: 0
      }
    })
  )
}

function ToggleChip({ label, active, onClick }) {
  const [hover, setHover] = useState(false)
  return React.createElement('button', {
    onClick,
    onMouseEnter: () => setHover(true),
    onMouseLeave: () => setHover(false),
    style: {
      padding: '2px 8px', borderRadius: 3, border: '1px solid',
      fontSize: 8, cursor: 'pointer', fontFamily: 'inherit',
      background: active ? 'rgba(59,130,246,0.1)' : hover ? 'var(--bg-hover)' : 'transparent',
      borderColor: active ? 'rgba(59,130,246,0.3)' : 'var(--border-default)',
      color: active ? '#60a5fa' : '#94a3b8',
      transition: 'all 0.1s ease'
    }
  }, label)
}
