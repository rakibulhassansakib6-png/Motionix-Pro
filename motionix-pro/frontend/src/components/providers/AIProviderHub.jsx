import React, { useState } from 'react'
import { usePlugin } from '../../contexts/PluginContext'
import { useAuth } from '../../contexts/AuthContext'

const STATE_LABELS = {
  'connected': 'Connected',
  'unauthorized': 'Unauthorized',
  'expired': 'Expired',
  'degraded': 'Degraded',
  'unverified': 'Unverified',
  'unreachable': 'Unreachable',
  'pending-verification': 'Verifying...',
  'disconnected': 'Disconnected',
  'unknown': 'Unknown'
}

const STATE_COLORS = {
  'connected': '#22c55e',
  'unauthorized': '#ef4444',
  'expired': '#f59e0b',
  'degraded': '#f59e0b',
  'unverified': '#94a3b8',
  'unreachable': '#ef4444',
  'pending-verification': '#a78bfa',
  'disconnected': '#475569',
  'unknown': '#475569'
}

const PROVIDER_CONFIGS = [
  { id: 'openai', label: 'OpenAI', models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-3.5-turbo'], color: '#10a37f', icon: 'O' },
  { id: 'anthropic', label: 'Anthropic', models: ['claude-3-5-sonnet', 'claude-3-opus', 'claude-3-haiku'], color: '#d97706', icon: 'C' },
  { id: 'google', label: 'Gemini', models: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-3.1-pro', 'gemini-2.0-flash'], color: '#4285f4', icon: 'G' },
  { id: 'deepseek', label: 'DeepSeek', models: ['deepseek-chat', 'deepseek-reasoner'], color: '#4f46e5', icon: 'D' },
  { id: 'ollama', label: 'Ollama (Local)', models: ['llama3', 'mistral', 'codellama'], color: '#64748b', icon: 'O' }
]

export default function AIProviderHub({ onSelectProvider }) {
  const { state, actions } = usePlugin()
  const { providers, runtimeState } = useAuth()
  const [expanded, setExpanded] = useState(null)

  const currentProvider = state.providerSettings?.activeProvider || 'google'
  const currentModel = state.providerSettings?.activeModel || 'gemini-2.5-flash'

  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 8, padding: 6 } },
    React.createElement('div', { style: { fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: 1.2, padding: '2px 8px 4px' } }, 'AI Providers'),
    PROVIDER_CONFIGS.map(p => {
      const providerInfo = providers.find(pr => pr.id === p.id)
      const pStatus = providerInfo?.status || 'disconnected'
      const isConnected = pStatus === 'connected'
      const stateColor = STATE_COLORS[pStatus] || '#475569'
      const stateLabel = STATE_LABELS[pStatus] || pStatus
      const isCurrent = currentProvider === p.id
      const isGeminiCli = p.id === 'google' && runtimeState.inferenceReady

      return React.createElement('div', {
        key: p.id,
        style: {
          padding: '10px 12px', cursor: 'pointer',
          border: `1px solid ${isCurrent ? 'var(--border-active)' : isConnected ? 'rgba(34,197,94,0.25)' : 'var(--border-default)'}`,
          borderRadius: 8,
          background: isCurrent ? 'rgba(30,30,68,0.75)' : 'rgba(22,22,56,0.6)',
          backdropFilter: 'blur(16px)',
          transition: 'all 0.2s ease',
          opacity: pStatus === 'disconnected' ? 0.6 : 1
        },
        onClick: () => {
          setExpanded(expanded === p.id ? null : p.id)
          if (onSelectProvider) onSelectProvider(p.id)
        }
      },
        React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
          React.createElement('div', {
            style: {
              width: 26, height: 26, borderRadius: 6,
              background: `${p.color}18`, border: `1px solid ${p.color}35`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 10, fontWeight: 700, color: p.color
            }
          }, p.icon),
          React.createElement('div', { style: { flex: 1, minWidth: 0 } },
            React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 4 } },
              React.createElement('span', { style: { fontSize: 11, color: '#e2e8f0', fontWeight: 500 } }, p.label),
              isCurrent && React.createElement('span', { style: { fontSize: 8, color: '#60a5fa', background: 'rgba(59,130,246,0.12)', padding: '1px 5px', borderRadius: 3, letterSpacing: 0.3 } }, 'ACTIVE'),
              isGeminiCli && React.createElement('span', { style: { fontSize: 8, color: '#22d3ee', background: 'rgba(34,211,238,0.12)', padding: '1px 5px', borderRadius: 3, letterSpacing: 0.3 } }, 'CLI')
            ),
            React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 } },
              React.createElement('div', {
                style: {
                  width: 5, height: 5, borderRadius: '50%',
                  background: stateColor,
                  boxShadow: isConnected ? '0 0 6px rgba(34,197,94,0.4)' : 'none'
                }
              }),
              React.createElement('span', { style: { fontSize: 9, color: isConnected ? '#86efac' : '#64748b' } },
                isGeminiCli ? 'CLI Runtime' : stateLabel
              )
            ),
            providerInfo?.latency && React.createElement('div', { style: { fontSize: 7, color: '#475569', marginTop: 1 } },
              `${providerInfo.latency}ms latency`
            )
          )
        ),
        expanded === p.id && React.createElement('div', { style: { marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border-default)' } },
          React.createElement('div', { style: { fontSize: 9, color: '#64748b', marginBottom: 2, textTransform: 'uppercase', letterSpacing: 0.8 } }, 'Models'),
          p.models.map(m => React.createElement('div', {
            key: m,
            style: {
              padding: '5px 10px', borderRadius: 4, fontSize: 10, cursor: 'pointer',
              background: currentModel === m ? 'rgba(59,130,246,0.12)' : 'transparent',
              color: currentModel === m ? '#60a5fa' : '#94a3b8',
              border: '1px solid', borderColor: currentModel === m ? 'rgba(59,130,246,0.3)' : 'transparent',
              transition: 'all 0.1s ease'
            },
            onClick: (e) => { e.stopPropagation(); actions.updateProvider('activeModel', m) }
          }, m))
        ),
        expanded === p.id && React.createElement('div', { style: { marginTop: 6, display: 'flex', gap: 4 } },
          React.createElement('button', {
            onClick: () => actions.updateProvider('activeProvider', providerInfo?.id || p.id),
            style: {
              flex: 1, padding: '3px 8px', borderRadius: 4, fontSize: 9,
              border: '1px solid var(--border-default)', cursor: 'pointer', fontFamily: 'inherit',
              background: isCurrent ? 'rgba(59,130,246,0.15)' : 'rgba(148,163,184,0.06)',
              color: isCurrent ? '#60a5fa' : '#94a3b8',
              transition: 'all 0.1s ease'
            }
          }, 'Activate')
        )
      )
    })
  )
}
