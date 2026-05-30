import React from 'react'
import { usePlugin } from '../../contexts/PluginContext'

const PROVIDERS = [
  { id: 'openai', label: 'OpenAI', models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-3.5-turbo'] },
  { id: 'anthropic', label: 'Anthropic', models: ['claude-3-5-sonnet', 'claude-3-opus', 'claude-3-haiku'] },
  { id: 'google', label: 'Gemini', models: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-3.1-pro', 'gemini-2.0-flash'] },
  { id: 'deepseek', label: 'DeepSeek', models: ['deepseek-chat', 'deepseek-reasoner'] },
  { id: 'openrouter', label: 'OpenRouter', models: ['openai/gpt-4o', 'anthropic/claude-3.5-sonnet'] },
  { id: 'ollama', label: 'Ollama', models: ['llama3', 'mistral', 'gemma'] }
]

const CANVAS_PRESETS = [
  { label: 'HD 1080p', w: 1920, h: 1080 },
  { label: '4K UHD', w: 3840, h: 2160 },
  { label: 'HD 720p', w: 1280, h: 720 },
  { label: 'Square', w: 1080, h: 1080 }
]

export default function SettingsPanel() {
  const { state, actions } = usePlugin()
  const { providerSettings, runtimeSettings } = state
  const provider = PROVIDERS.find(p => p.id === providerSettings.activeProvider) || PROVIDERS[0]

  return React.createElement(React.Fragment, null,
    React.createElement('div', {
      onClick: actions.toggleSettings,
      style: {
        position: 'fixed', inset: 0, zIndex: 998, background: 'rgba(0,0,0,0.5)'
      }
    }),
    React.createElement('div', {
      style: {
        position: 'fixed', top: 0, right: 0, width: 380, height: '100vh', zIndex: 999,
        background: '#0c0c22', borderLeft: '1px solid rgba(148,163,184,0.1)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
        boxShadow: '-4px 0 24px rgba(0,0,0,0.4)'
      }
    },
      React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 16px', borderBottom: '1px solid rgba(148,163,184,0.1)' } },
        React.createElement('h2', { style: { margin: 0, fontSize: 13, fontWeight: 600, color: '#e2e8f0' } }, 'Settings'),
        React.createElement('button', {
          onClick: actions.toggleSettings,
          style: { background: 'none', border: 'none', color: '#94a3b8', fontSize: 18, cursor: 'pointer', padding: '0 4px' }
        }, '\u00D7')
      ),
      React.createElement('div', { style: { flex: 1, overflow: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 12 } },
        renderProviderSection(providerSettings, PROVIDERS, actions, state),
        renderModelSection(provider, providerSettings, actions),
        renderModelSection(provider, providerSettings, actions),
        renderRuntimeSection(runtimeSettings, actions),
        renderActions(actions)
      )
    )
  )
}

function renderProviderSection(settings, providers, actions, appState) {
  return React.createElement('div', { className: 'glass-panel', style: { padding: 12 } },
    React.createElement('div', { style: { fontSize: 11, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 } }, 'AI Provider'),
    React.createElement('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 } },
      ...providers.map(p =>
        React.createElement('div', {
          key: p.id,
          onClick: () => {
            actions.updateProvider('activeProvider', p.id)
            actions.updateProvider('activeModel', p.models[0])
            if (p.id !== 'openrouter' && p.id !== 'ollama') {
              actions.updateProvider('baseUrl', '')
            }
          },
          style: {
            padding: '6px 8px', borderRadius: 6, cursor: 'pointer', fontSize: 11, textAlign: 'center',
            background: p.id === settings.activeProvider ? 'rgba(59,130,246,0.15)' : 'rgba(148,163,184,0.04)',
            border: p.id === settings.activeProvider ? '1px solid rgba(59,130,246,0.3)' : '1px solid rgba(148,163,184,0.08)',
            color: p.id === settings.activeProvider ? '#60a5fa' : '#94a3b8', fontWeight: p.id === settings.activeProvider ? 600 : 400
          }
        }, p.label)
      )
    ),
    React.createElement('div', { style: { marginTop: 8, display: 'flex', gap: 6, alignItems: 'center', fontSize: 10, color: '#475569' } },
      React.createElement('div', { style: { width: 6, height: 6, borderRadius: '50%', background: appState.isConnected ? '#22d3ee' : '#ef4444' } }),
      appState.isConnected ? 'Connected' : 'Disconnected'
    )
  )
}

function renderModelSection(provider, settings, actions) {
  const showBaseUrl = settings.activeProvider === 'ollama' || settings.activeProvider === 'openrouter'

  return React.createElement('div', { className: 'glass-panel', style: { padding: 12 } },
    React.createElement('div', { style: { fontSize: 11, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 } }, 'Model Configuration'),
    React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
      React.createElement('div', null,
        React.createElement('label', { style: { fontSize: 10, color: '#475569', marginBottom: 2, display: 'block' } }, 'Model'),
        React.createElement('select', {
          value: settings.activeModel,
          onChange: (e) => actions.updateProvider('activeModel', e.target.value),
          style: selectStyle
        },
          ...(provider ? provider.models : []).map(m =>
            React.createElement('option', { key: m, value: m }, m)
          )
        )
      ),
      React.createElement('div', null,
        React.createElement('label', { style: { fontSize: 10, color: '#475569', marginBottom: 2, display: 'block' } }, 'API Key'),
        React.createElement('input', {
          type: 'password', placeholder: 'sk-...', value: settings.apiKey,
          onChange: (e) => actions.updateProvider('apiKey', e.target.value),
          style: inputStyle
        })
      ),
      showBaseUrl
        ? React.createElement('div', null,
            React.createElement('label', { style: { fontSize: 10, color: '#475569', marginBottom: 2, display: 'block' } }, 'Base URL'),
            React.createElement('input', {
              type: 'text', placeholder: provider.id === 'ollama' ? 'http://localhost:11434' : 'https://openrouter.ai/api/v1',
              value: settings.baseUrl,
              onChange: (e) => actions.updateProvider('baseUrl', e.target.value),
              style: inputStyle
            })
          )
        : null
    )
  )
}

function renderRuntimeSection(settings, actions) {
  return React.createElement('div', { className: 'glass-panel', style: { padding: 12 } },
    React.createElement('div', { style: { fontSize: 11, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 } }, 'Runtime'),
    React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
      React.createElement('div', null,
        React.createElement('label', { style: { fontSize: 10, color: '#475569', marginBottom: 2, display: 'block' } }, 'Preview Quality'),
        React.createElement('div', { style: { display: 'flex', gap: 4 } },
          ['proxy', 'full'].map(q =>
            React.createElement('div', {
              key: q,
              onClick: () => actions.updateRuntime('previewQuality', q),
              style: {
                flex: 1, padding: '5px 0', borderRadius: 6, cursor: 'pointer', fontSize: 10, textAlign: 'center',
                background: settings.previewQuality === q ? 'rgba(59,130,246,0.15)' : 'rgba(148,163,184,0.04)',
                border: settings.previewQuality === q ? '1px solid rgba(59,130,246,0.3)' : '1px solid rgba(148,163,184,0.08)',
                color: settings.previewQuality === q ? '#60a5fa' : '#94a3b8',
                fontWeight: settings.previewQuality === q ? 600 : 400,
                textTransform: 'capitalize'
              }
            }, q)
          )
        )
      ),
      React.createElement('div', null,
        React.createElement('label', { style: { fontSize: 10, color: '#475569', marginBottom: 2, display: 'block' } }, 'Canvas Resolution'),
        React.createElement('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 } },
          ...CANVAS_PRESETS.map(p =>
            React.createElement('div', {
              key: p.label,
              onClick: () => { actions.updateRuntime('canvasWidth', p.w); actions.updateRuntime('canvasHeight', p.h) },
              style: {
                padding: '4px 0', borderRadius: 5, cursor: 'pointer', fontSize: 10, textAlign: 'center',
                background: settings.canvasWidth === p.w && settings.canvasHeight === p.h ? 'rgba(59,130,246,0.15)' : 'rgba(148,163,184,0.04)',
                border: settings.canvasWidth === p.w && settings.canvasHeight === p.h ? '1px solid rgba(59,130,246,0.3)' : '1px solid rgba(148,163,184,0.08)',
                color: settings.canvasWidth === p.w && settings.canvasHeight === p.h ? '#60a5fa' : '#94a3b8'
              }
            }, p.label)
          )
        )
      ),
      React.createElement('div', null,
        React.createElement('label', { style: { fontSize: 10, color: '#475569', marginBottom: 2, display: 'block' } }, 'Max Concurrent Tasks'),
        React.createElement('input', {
          type: 'range', min: 1, max: 6, step: 1,
          value: settings.maxConcurrentTasks,
          onChange: (e) => actions.updateRuntime('maxConcurrentTasks', parseInt(e.target.value)),
          style: { width: '100%', accentColor: '#3b82f6', height: 4 }
        }),
        React.createElement('div', { style: { fontSize: 10, color: '#475569', textAlign: 'right' } }, `${settings.maxConcurrentTasks}`)
      ),
      React.createElement('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' } },
        React.createElement('label', { style: { fontSize: 11, color: '#94a3b8' } }, 'Auto-Save Settings'),
        React.createElement('div', {
          onClick: () => actions.updateRuntime('autoSave', !settings.autoSave),
          style: {
            width: 32, height: 18, borderRadius: 9, cursor: 'pointer', padding: 2,
            background: settings.autoSave ? 'rgba(59,130,246,0.6)' : 'rgba(148,163,184,0.15)',
            transition: 'background 0.2s'
          }
        },
          React.createElement('div', {
            style: {
              width: 14, height: 14, borderRadius: '50%',
              background: settings.autoSave ? '#3b82f6' : '#94a3b8',
              marginLeft: settings.autoSave ? 14 : 0, transition: 'margin 0.2s'
            }
          })
        )
      )
    )
  )
}

function renderActions(actions) {
  return React.createElement('div', { style: { display: 'flex', gap: 8 } },
    React.createElement('button', {
      className: 'btn-primary',
      onClick: () => { actions.saveSettings(); actions.toggleSettings() },
      style: { flex: 1, fontSize: 11, padding: '8px 0' }
    }, 'Save & Close'),
    React.createElement('button', {
      className: 'btn-ghost',
      onClick: actions.toggleSettings,
      style: { flex: 1, fontSize: 11, padding: '8px 0' }
    }, 'Cancel')
  )
}

const inputStyle = {
  width: '100%', background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(148,163,184,0.15)',
  borderRadius: 6, padding: '7px 10px', color: '#e2e8f0', fontSize: 11, fontFamily: 'inherit', outline: 'none'
}

const selectStyle = {
  ...inputStyle, cursor: 'pointer'
}