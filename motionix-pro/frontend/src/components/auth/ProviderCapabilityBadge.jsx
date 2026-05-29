import React from 'react'

export default function ProviderCapabilityBadge({ capability, available, label }) {
  const isAvailable = available === true

  return React.createElement('span', {
    style: {
      display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: '2px 6px', borderRadius: 4,
      fontSize: 9, fontWeight: 500,
      color: isAvailable ? '#22c55e' : '#64748b',
      background: isAvailable ? 'rgba(34,197,94,0.06)' : 'rgba(100,116,139,0.06)',
      border: `1px solid ${isAvailable ? 'rgba(34,197,94,0.2)' : 'rgba(100,116,139,0.15)'}`
    }
  },
    React.createElement('span', {
      style: {
        width: 4, height: 4, borderRadius: '50%',
        background: isAvailable ? '#22c55e' : '#64748b'
      }
    }),
    label || capability
  )
}
