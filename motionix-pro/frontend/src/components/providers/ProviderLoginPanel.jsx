import React, { useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useNotifications } from '../../contexts/NotificationContext'

const PROVIDER_LOGIN_CONFIGS = [
  {
    id: 'openai', label: 'OpenAI', color: '#10a37f',
    methods: [
      { id: 'api_key', label: 'API Key', fields: [{ key: 'apiKey', label: 'API Key', type: 'password', placeholder: 'sk-...' }] }
    ]
  },
  {
    id: 'anthropic', label: 'Claude', color: '#d97706',
    methods: [
      { id: 'api_key', label: 'API Key', fields: [{ key: 'apiKey', label: 'API Key', type: 'password', placeholder: 'sk-ant-...' }] }
    ]
  },
  {
    id: 'google', label: 'Gemini', color: '#4285f4',
    methods: [
      { id: 'api_key', label: 'API Key', fields: [{ key: 'apiKey', label: 'API Key', type: 'password', placeholder: 'AIza...' }] },
      { id: 'cli', label: 'CLI Runtime', fields: [], description: 'Use gemini CLI' }
    ]
  },
  {
    id: 'deepseek', label: 'DeepSeek', color: '#4f46e5',
    methods: [
      { id: 'api_key', label: 'API Key', fields: [{ key: 'apiKey', label: 'API Key', type: 'password', placeholder: 'sk-...' }] }
    ]
  },
  {
    id: 'ollama', label: 'Ollama', color: '#64748b',
    methods: [
      { id: 'local', label: 'Local', fields: [{ key: 'baseUrl', label: 'Base URL', type: 'text', placeholder: 'http://localhost:11434' }] }
    ]
  }
]

export default function ProviderLoginPanel({ onClose, onComplete }) {
  const { fetchProviders } = useAuth()
  const { notify } = useNotifications()
  const [selectedProvider, setSelectedProvider] = useState(null)
  const [selectedMethod, setSelectedMethod] = useState(null)
  const [fieldValues, setFieldValues] = useState({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const handleMethodSelect = (providerId, methodId) => {
    setSelectedProvider(providerId)
    setSelectedMethod(methodId)
    setFieldValues({})
    setError(null)
    if (methodId === 'cli') {
      notify.info('Gemini CLI detected. Using local runtime bridge.')
      fetchProviders()
      if (onComplete) onComplete(providerId)
    }
  }

  const handleFieldChange = (key, value) => {
    setFieldValues(prev => ({ ...prev, [key]: value }))
  }

  const handleLogin = async () => {
    if (!selectedProvider || !selectedMethod) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('http://localhost:3001/api/auth/login/api-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: selectedProvider, apiKey: fieldValues.apiKey, baseUrl: fieldValues.baseUrl })
      })
      const result = await res.json()
      if (result.success) {
        notify.success(`${selectedProvider} connected`)
        await fetchProviders()
        if (onComplete) onComplete(selectedProvider)
      } else {
        setError(result.error || 'Login failed')
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return React.createElement('div', {
    style: {
      padding: 20, maxWidth: 380,
      background: 'rgba(20,20,48,0.6)', backdropFilter: 'blur(16px)',
      borderRadius: 12, border: '1px solid var(--border-default)'
    }
  },
    React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 } },
      React.createElement('span', { style: { fontSize: 13, color: '#e2e8f0', fontWeight: 600 } }, 'Connect Provider'),
      onClose && React.createElement('button', { onClick: onClose, style: { background: 'none', border: 'none', color: '#475569', cursor: 'pointer', fontSize: 16, padding: '2px 6px' } }, '\u00D7')
    ),
    React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
      PROVIDER_LOGIN_CONFIGS.map(p => {
        const isExpanded = selectedProvider === p.id
        return React.createElement('div', { key: p.id },
          React.createElement('div', {
            style: {
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '10px 14px', borderRadius: 8,
              border: `1px solid ${isExpanded ? `${p.color}40` : 'var(--border-default)'}`,
              background: isExpanded ? 'rgba(30,30,68,0.5)' : 'rgba(22,22,56,0.4)',
              cursor: 'pointer', marginBottom: isExpanded ? 6 : 0
            },
            onClick: () => setSelectedProvider(isExpanded ? null : p.id)
          },
            React.createElement('div', {
              style: {
                width: 26, height: 26, borderRadius: 6,
                background: `${p.color}18`, border: `1px solid ${p.color}35`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 10, fontWeight: 700, color: p.color
              }
            }, p.label[0]),
            React.createElement('span', { style: { fontSize: 12, color: '#e2e8f0', fontWeight: 500 } }, p.label)
          ),
          isExpanded && React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 4, paddingLeft: 10 } },
            p.methods.map(method => {
              const isSelected = selectedMethod === method.id
              return React.createElement('div', {
                key: method.id,
                style: {
                  padding: '8px 12px', borderRadius: 6, cursor: 'pointer',
                  background: isSelected ? 'rgba(59,130,246,0.08)' : 'transparent',
                  border: `1px solid ${isSelected ? 'rgba(59,130,246,0.25)' : 'transparent'}`
                },
                onClick: () => handleMethodSelect(p.id, method.id)
              },
                React.createElement('div', { style: { fontSize: 11, color: '#e2e8f0', fontWeight: 500 } }, method.label),
                method.description && React.createElement('div', { style: { fontSize: 9, color: '#64748b', marginTop: 1 } }, method.description),
                isSelected && method.fields && method.fields.map(field =>
                  React.createElement('div', { key: field.key, style: { marginTop: 8 } },
                    React.createElement('input', {
                      placeholder: field.placeholder,
                      type: field.type || 'text',
                      value: fieldValues[field.key] || '',
                      onChange: (e) => handleFieldChange(field.key, e.target.value),
                      style: {
                        width: '100%', padding: '6px 10px', borderRadius: 4,
                        border: '1px solid var(--border-default)',
                        background: 'rgba(12,12,34,0.5)', color: '#e2e8f0',
                        fontSize: 11, fontFamily: 'inherit', outline: 'none',
                        boxSizing: 'border-box'
                      }
                    })
                  )
                ),
                isSelected && method.fields && method.fields.length > 0 && React.createElement('button', {
                  onClick: handleLogin,
                  disabled: loading,
                  style: {
                    marginTop: 8, width: '100%', padding: '6px 0', borderRadius: 4,
                    border: 'none', cursor: loading ? 'default' : 'pointer',
                    fontFamily: 'inherit', fontSize: 11, fontWeight: 600,
                    background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)',
                    color: 'white', opacity: loading ? 0.7 : 1
                  }
                }, loading ? 'Connecting...' : 'Connect')
              )
            })
          )
        )
      })
    ),
    error && React.createElement('div', {
      style: {
        marginTop: 12, padding: '8px 10px',
        background: 'rgba(239,68,68,0.08)', borderRadius: 6,
        fontSize: 10, color: '#ef4444', lineHeight: 1.4
      }
    }, error)
  )
}
