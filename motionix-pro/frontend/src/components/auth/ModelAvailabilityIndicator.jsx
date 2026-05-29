import React from 'react'
import { useAuth } from '../../contexts/AuthContext'

export default function ModelAvailabilityIndicator({ provider, models, activeModel }) {
  const { entitlements } = useAuth()
  const entitlement = entitlements[provider]

  if (!entitlement) {
    return React.createElement('span', { style: { fontSize: 9, color: '#475569' } }, 'Loading availability...')
  }

  const availableModels = entitlement.availableModels || []
  const unavailableModels = models ? models.filter(m => !availableModels.includes(m)) : []
  const hasUnavailable = unavailableModels.length > 0 && availableModels.length > 0
  const noAccess = availableModels.length === 0

  if (noAccess) {
    return React.createElement('span', {
      style: {
        display: 'inline-flex', alignItems: 'center', gap: 4,
        padding: '2px 6px', borderRadius: 4,
        fontSize: 9, color: '#ef4444',
        background: 'rgba(239,68,68,0.06)',
        border: '1px solid rgba(239,68,68,0.15)'
      }
    },
      React.createElement('span', { style: { width: 4, height: 4, borderRadius: '50%', background: '#ef4444' } }),
      'No models available'
    )
  }

  return React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' } },
    React.createElement('span', {
      style: { fontSize: 9, color: '#22c55e', fontWeight: 500 }
    }, `${availableModels.length} models`),
    hasUnavailable && React.createElement('span', {
      style: {
        padding: '1px 5px', borderRadius: 3,
        fontSize: 8, color: '#f59e0b',
        background: 'rgba(245,158,11,0.08)',
        border: '1px solid rgba(245,158,11,0.15)'
      }
    }, `${unavailableModels.length} unavailable`),
    activeModel && !availableModels.includes(activeModel) && React.createElement('span', {
      style: {
        padding: '1px 5px', borderRadius: 3,
        fontSize: 8, color: '#ef4444',
        background: 'rgba(239,68,68,0.08)',
        border: '1px solid rgba(239,68,68,0.15)'
      }
    }, 'Active model unavailable')
  )
}
