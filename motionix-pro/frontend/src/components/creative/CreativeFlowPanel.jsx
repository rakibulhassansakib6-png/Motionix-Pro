import React from 'react'
import { usePlugin } from '../../contexts/PluginContext'

const FLOW_STAGES = [
  { id: 'prompt', label: 'Prompt', icon: '\u270D', desc: 'Creative brief input' },
  { id: 'direction', label: 'Direction', icon: '\uD83E\uDDED', desc: 'Creative direction & analysis' },
  { id: 'planning', label: 'Planning', icon: '\uD83D\uDCCB', desc: 'Scene & motion planning' },
  { id: 'motion', label: 'Motion', icon: '\u25B6', desc: 'Motion generation' },
  { id: 'preview', label: 'Preview', icon: '\uD83D\uDC41', desc: 'Preview & review' },
  { id: 'execute', label: 'Execute', icon: '\u26A1', desc: 'AE execution' }
]

export default function CreativeFlowPanel() {
  const { state } = usePlugin()
  const stage = state.stage || 1

  const currentFlowIdx = Math.min(stage - 1, FLOW_STAGES.length - 1)

  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
    React.createElement('div', { className: 'glass-panel', style: { padding: 14 } },
      React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
        FLOW_STAGES.map((fs, i) => {
          const isActive = i === currentFlowIdx
          const isDone = i < currentFlowIdx
          const isPending = i > currentFlowIdx
          return React.createElement('div', {
            key: fs.id,
            style: {
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '8px 10px', borderRadius: 6,
              background: isActive ? 'rgba(59,130,246,0.1)' : 'transparent',
              border: `1px solid ${isActive ? 'rgba(59,130,246,0.2)' : 'transparent'}`,
              opacity: isPending ? 0.4 : 1,
              transition: 'all 0.2s ease'
            }
          },
            React.createElement('div', {
              style: {
                width: 24, height: 24, borderRadius: 6,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 12,
                background: isDone ? 'rgba(34,211,238,0.15)' : isActive ? 'rgba(59,130,246,0.2)' : 'rgba(71,85,105,0.15)',
                color: isDone ? '#22d3ee' : isActive ? '#60a5fa' : '#475569'
              }
            }, isDone ? '\u2713' : fs.icon),
            React.createElement('div', { style: { flex: 1 } },
              React.createElement('div', { style: { fontSize: 11, color: '#e2e8f0', fontWeight: isActive ? 600 : 400 } }, fs.label),
              React.createElement('div', { style: { fontSize: 10, color: '#475569' } }, fs.desc)
            ),
            isActive && React.createElement('div', { style: { width: 6, height: 6, borderRadius: '50%', background: '#3b82f6', boxShadow: '0 0 8px rgba(59,130,246,0.5)', animation: 'pulse 1.5s infinite' } })
          )
        })
      )
    ),
    React.createElement('div', { className: 'glass-panel', style: { padding: 12 } },
      React.createElement('div', { style: { fontSize: 11, color: '#475569', marginBottom: 6 } }, 'Pipeline Progress'),
      React.createElement(PipelineBar, { progress: state.pipelineProgress || {} })
    )
  )
}

function PipelineBar({ progress }) {
  const stages = ['reference_collection', 'design_research', 'motion_planning', 'preview_generation', 'timeline_build']
  const labels = ['Refs', 'Design', 'Motion', 'Preview', 'Timeline']
  const colors = { pending: '#475569', running: '#3b82f6', completed: '#22d3ee', error: '#ef4444', skipped: '#6b7280' }

  return React.createElement('div', { style: { display: 'flex', gap: 4, alignItems: 'center' } },
    stages.map((s, i) => {
      const status = progress[s] || 'pending'
      return React.createElement(React.Fragment, { key: s },
        i > 0 && React.createElement('div', { style: { flex: 1, height: 2, background: status === 'pending' ? 'rgba(71,85,105,0.3)' : colors[status] || '#475569', borderRadius: 1 } }),
        React.createElement('div', {
          style: {
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2
          }
        },
          React.createElement('div', {
            style: {
              width: 8, height: 8, borderRadius: '50%',
              background: colors[status] || '#475569',
              boxShadow: status === 'running' ? '0 0 8px rgba(59,130,246,0.5)' : 'none',
              animation: status === 'running' ? 'pulse 1s infinite' : 'none'
            }
          }),
          React.createElement('div', { style: { fontSize: 8, color: '#475569' } }, labels[i])
        )
      )
    })
  )
}