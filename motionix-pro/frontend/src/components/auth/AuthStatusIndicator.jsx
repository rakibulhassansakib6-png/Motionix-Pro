import React from 'react'
import { useAuth } from '../../contexts/AuthContext'

export default function AuthStatusIndicator() {
  const { runtimeState, providers } = useAuth()

  const connectedProviders = providers.filter(p => p.connected).length
  const totalProviders = providers.length
  const runtime = runtimeState

  let dotColor = '#475569'
  let label = 'No providers'
  let showPulse = false

  if (runtime.inferenceReady) {
    dotColor = '#22d3ee'
    label = 'Runtime ready'
  } else if (runtime.cliDetected && runtime.sessionDetected) {
    dotColor = '#f59e0b'
    label = 'Connecting runtime...'
    showPulse = true
  } else if (runtime.cliDetected) {
    dotColor = '#f59e0b'
    label = 'No CLI session'
  } else if (connectedProviders > 0) {
    dotColor = '#22c55e'
    label = `${connectedProviders} provider${connectedProviders > 1 ? 's' : ''}`
  } else if (totalProviders > 0) {
    dotColor = '#475569'
    label = `${totalProviders} provider${totalProviders > 1 ? 's' : ''}`
  }

  return React.createElement('div', {
    title: runtime.error || '',
    style: { display: 'flex', alignItems: 'center', gap: 6, cursor: 'default' }
  },
    React.createElement('div', {
      style: {
        width: 8, height: 8, borderRadius: '50%',
        background: dotColor,
        boxShadow: `0 0 6px ${dotColor}40`,
        animation: showPulse ? 'pulse 2s infinite' : 'none'
      }
    }),
    React.createElement('span', { style: { fontSize: 10, color: '#475569' } }, label)
  )
}
