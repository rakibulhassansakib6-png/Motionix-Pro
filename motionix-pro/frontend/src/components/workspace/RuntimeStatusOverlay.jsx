import React from 'react'
import { usePlugin } from '../../contexts/PluginContext'
import { useAuth } from '../../contexts/AuthContext'
import { useWorkflowStore } from '../../stores/useWorkflowStore'

const STATUS_LABELS = [
  { label: 'Creative engine', activeLabel: 'ready', inactiveLabel: 'standby', minStage: 1 },
  { label: 'Style analysis', activeLabel: 'locked', inactiveLabel: 'pending', minStage: 2 },
  { label: 'Motion graph', activeLabel: 'stabilized', inactiveLabel: 'idle', minStage: 3 },
  { label: 'Preview pipeline', activeLabel: 'active', inactiveLabel: 'waiting', minStage: 4 },
  { label: 'Scene assembly', activeLabel: 'optimized', inactiveLabel: 'queued', minStage: 5 }
]

export default function RuntimeStatusOverlay({ providerStatus, totalProviders }) {
  const { state } = usePlugin()
  const { providers, health } = useAuth()
  const { aeSnapshotUrl, aeLayerCount, previewReady } = useWorkflowStore()
  const currentStage = state.stage || 1
  const activeStatus = STATUS_LABELS.find(s => s.minStage === currentStage) || STATUS_LABELS[currentStage - 1] || STATUS_LABELS[0]
  const isStageActive = currentStage >= activeStatus.minStage
  const aeBridgeActive = state.isConnected && !state.mockMode && state.executionAllowed
  const aeBridgeColor = state.mockMode ? '#f59e0b' : aeBridgeActive ? '#22c55e' : '#475569'
  const aeBridgeLabel = state.mockMode ? 'AE Bridge (Preview)' : 'AE Bridge'

  const degradedCount = providers.filter(p => p.status === 'degraded' || p._degraded).length
  const unreachableCount = providers.filter(p => p.status === 'unreachable').length
  const reconnectCount = providers.filter(p => p.reconnectRequired || p.providerReconnectRequired).length
  const hasIssues = degradedCount > 0 || unreachableCount > 0 || reconnectCount > 0

  const providerColor = hasIssues ? '#f59e0b' : providerStatus > 0 ? '#22c55e' : '#475569'
  const providerDetail = `${providerStatus}/${totalProviders}` +
    (degradedCount > 0 ? ` ${degradedCount}D` : '') +
    (unreachableCount > 0 ? ` ${unreachableCount}U` : '') +
    (reconnectCount > 0 ? ` ${reconnectCount}R` : '')

  return React.createElement('div', {
    style: {
      display: 'flex', alignItems: 'center', gap: 12,
      padding: '5px 14px', borderTop: '1px solid var(--border-default)',
      background: 'rgba(12,12,34,0.7)', fontSize: 9,
      color: '#64748b', minHeight: 26, flexShrink: 0
    }
  },
    React.createElement(StatusDot, { label: aeBridgeLabel, active: aeBridgeActive || state.mockMode, color: aeBridgeColor }),
    React.createElement(StatusDot, {
      label: 'Providers',
      active: providerStatus > 0,
      color: providerColor,
      detail: providerDetail,
      pulse: hasIssues
    }),
    React.createElement(StatusDot, { label: 'Generate', active: state.isGenerating, color: state.isGenerating ? '#3b82f6' : '#475569' }),
    React.createElement(StatusDot, { label: 'Preview', active: previewReady || !!aeSnapshotUrl, color: previewReady || !!aeSnapshotUrl ? '#22d3ee' : '#475569', detail: previewReady ? `${aeLayerCount}L` : '' }),
    state.mockMode && React.createElement('span', { style: { color: '#f59e0b', fontWeight: 600, fontSize: 8 } }, 'PREVIEW MODE'),
    React.createElement('div', { style: { width: 1, height: 12, background: 'var(--border-default)' } }),
    React.createElement('span', { style: { color: isStageActive ? '#94a3b8' : '#475569' } },
      `${activeStatus.label} ${isStageActive ? activeStatus.activeLabel : activeStatus.inactiveLabel}`
    ),
    React.createElement('div', { style: { flex: 1 } }),
    hasIssues && React.createElement('span', { style: { color: '#f59e0b', fontSize: 8 } },
      `${degradedCount > 0 ? `${degradedCount} degraded` : ''}${degradedCount > 0 && unreachableCount > 0 ? ', ' : ''}${unreachableCount > 0 ? `${unreachableCount} unreachable` : ''}${reconnectCount > 0 ? ` ${reconnectCount} reconnect` : ''}`
    ),
    React.createElement('span', { style: { color: '#475569' } }, `Stage ${state.stage}/5`),
    state.prompt ? React.createElement('span', { style: { color: 'var(--text-tertiary)', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, state.prompt.slice(0, 36)) : null
  )
}

function StatusDot({ label, active, color, detail, pulse }) {
  return React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 4 } },
    React.createElement('div', {
      style: {
        width: 6, height: 6, borderRadius: '50%',
        background: color, opacity: active ? 1 : 0.4,
        boxShadow: active ? `0 0 6px ${color}40` : 'none',
        transition: 'all 0.3s ease',
        animation: pulse ? 'pulse 1.5s infinite' : 'none'
      }
    }),
    React.createElement('span', null, label),
    detail ? React.createElement('span', { style: { color: '#64748b' } }, detail) : null
  )
}
