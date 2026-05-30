import React, { useState, useEffect } from 'react'
import { usePlugin } from '../../contexts/PluginContext'

const BACKEND_URL = 'http://localhost:3001'

const PROVIDERS = [
  { id: 'openai', label: 'OpenAI', models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-3.5-turbo'] },
  { id: 'anthropic', label: 'Anthropic', models: ['claude-3-5-sonnet', 'claude-3-opus', 'claude-3-haiku'] },
  { id: 'google', label: 'Gemini', models: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-3.1-pro', 'gemini-2.0-flash'] },
  { id: 'deepseek', label: 'DeepSeek', models: ['deepseek-chat', 'deepseek-reasoner'] },
  { id: 'ollama', label: 'Ollama', models: ['llama3', 'mistral', 'codellama'] }
]

const MODE_OPTIONS = [
  { id: 'balanced', label: 'Balanced', desc: 'Best quality/speed tradeoff' },
  { id: 'speed', label: 'Speed', desc: 'Fastest response, lower quality' },
  { id: 'reasoning', label: 'Deep Reasoning', desc: 'Best quality, slower' },
  { id: 'local', label: 'Local Only', desc: 'Use local models only' }
]

const TASK_PROFILES = [
  { id: 'cinematic-reasoning', label: 'Cinematic Reasoning', provider: 'Anthropic Claude' },
  { id: 'reference-analysis', label: 'Reference Analysis', provider: 'Gemini Vision' },
  { id: 'preview-analysis', label: 'Preview Analysis', provider: 'OpenAI (fast)' },
  { id: 'structured-generation', label: 'JSON Generation', provider: 'OpenAI' },
  { id: 'style-analysis', label: 'Style Analysis', provider: 'OpenAI' },
  { id: 'motion-planning', label: 'Motion Planning', provider: 'OpenAI' },
  { id: 'creative-direction', label: 'Creative Direction', provider: 'Anthropic' }
]

export default function ModelRoutingCenter() {
  const { state, actions } = usePlugin()
  const activeProvider = state.providerSettings?.activeProvider || 'google'
  const activeModel = state.providerSettings?.activeModel || 'gemini-2.5-flash'
  const [taskProfiles, setTaskProfiles] = useState([])
  const [selectedTask, setSelectedTask] = useState(null)
  const taskRouting = state.taskRouting

  useEffect(() => {
    fetchTaskProfiles()
  }, [])

  const fetchTaskProfiles = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/creative/routing/profiles`)
      const data = await res.json()
      if (data.success) setTaskProfiles(data.profiles || [])
    } catch {}
  }

  const currentProvider = PROVIDERS.find(p => p.id === activeProvider)

  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
    React.createElement('div', { className: 'glass-panel', style: { padding: 12 } },
      React.createElement('span', { style: { ...labelStyle } }, 'Active Provider'),
      React.createElement('div', { style: { display: 'flex', gap: 3, flexWrap: 'wrap' } },
        PROVIDERS.map(p => React.createElement('button', {
          key: p.id, onClick: () => actions.updateProvider('activeProvider', p.id),
          style: {
            padding: '5px 10px', borderRadius: 5, border: '1px solid',
            cursor: 'pointer', fontSize: 10, fontFamily: 'inherit',
            background: activeProvider === p.id ? 'rgba(59,130,246,0.12)' : 'transparent',
            color: activeProvider === p.id ? '#60a5fa' : '#94a3b8',
            borderColor: activeProvider === p.id ? 'rgba(59,130,246,0.3)' : 'var(--border-default)',
            transition: 'all 0.1s ease'
          }
        }, p.label))
      )
    ),
    React.createElement('div', { className: 'glass-panel', style: { padding: 12 } },
      React.createElement('span', { style: { ...labelStyle } }, 'Model'),
      React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 3 } },
        (currentProvider?.models || []).map(m => React.createElement('div', {
          key: m,
          style: {
            padding: '5px 10px', borderRadius: 4, fontSize: 10, cursor: 'pointer',
            background: activeModel === m ? 'rgba(59,130,246,0.12)' : 'transparent',
            color: activeModel === m ? '#60a5fa' : '#94a3b8',
            border: '1px solid', borderColor: activeModel === m ? 'rgba(59,130,246,0.3)' : 'transparent',
            transition: 'all 0.1s ease'
          },
          onClick: () => actions.updateProvider('activeModel', m)
        }, m))
      )
    ),
    React.createElement('div', { className: 'glass-panel', style: { padding: 12 } },
      React.createElement('span', { style: { ...labelStyle } }, 'Mode'),
      React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 3 } },
        MODE_OPTIONS.map(mode => React.createElement('div', {
          key: mode.id,
          style: {
            padding: '6px 10px', borderRadius: 5, cursor: 'pointer',
            background: 'rgba(148,163,184,0.03)',
            border: '1px solid var(--border-default)',
            transition: 'all 0.1s ease'
          }
        },
          React.createElement('div', { style: { fontSize: 10, color: '#e2e8f0', fontWeight: 500 } }, mode.label),
          React.createElement('div', { style: { fontSize: 9, color: 'var(--text-muted)', marginTop: 1 } }, mode.desc)
        ))
      )
    ),
    React.createElement('div', { className: 'glass-panel', style: { padding: 10 } },
      React.createElement('span', { style: { ...labelStyle } }, 'Task-Aware Routing'),
      React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 3 } },
        TASK_PROFILES.slice(0, 5).map(task =>
          React.createElement('div', {
            key: task.id,
            style: {
              padding: '5px 8px', borderRadius: 4, cursor: 'pointer',
              background: selectedTask === task.id ? 'rgba(139,92,246,0.1)' : 'rgba(148,163,184,0.03)',
              border: '1px solid', borderColor: selectedTask === task.id ? 'rgba(139,92,246,0.2)' : 'transparent',
              transition: 'all 0.1s ease'
            },
            onClick: () => setSelectedTask(selectedTask === task.id ? null : task.id)
          },
            React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
              React.createElement('span', { style: { fontSize: 9, color: '#e2e8f0' } }, task.label),
              React.createElement('span', { style: { fontSize: 8, color: '#a78bfa' } }, task.provider)
            )
          )
        )
      )
    ),
    taskRouting && React.createElement('div', {
      className: 'glass-panel', style: { padding: 8 }
    },
      React.createElement('div', { style: { fontSize: 9, color: '#64748b', marginBottom: 4 } }, 'Last Route'),
      React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 2 } },
        React.createElement('div', { style: { fontSize: 9, color: '#94a3b8', display: 'flex', justifyContent: 'space-between' } },
          React.createElement('span', null, 'Task'),
          React.createElement('span', null, taskRouting.taskType || '-')
        ),
        React.createElement('div', { style: { fontSize: 9, color: '#94a3b8', display: 'flex', justifyContent: 'space-between' } },
          React.createElement('span', null, 'Routed to'),
          React.createElement('span', { style: { color: '#60a5fa' } }, `${taskRouting.provider} / ${taskRouting.model}`)
        ),
        taskRouting.routingStrategy && React.createElement('div', { style: { fontSize: 9, color: '#94a3b8', display: 'flex', justifyContent: 'space-between' } },
          React.createElement('span', null, 'Strategy'),
          React.createElement('span', { style: { color: '#a78bfa' } }, taskRouting.routingStrategy)
        )
      )
    ),
    React.createElement('div', { className: 'glass-panel', style: { padding: 8 } },
      React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
        React.createElement('div', { style: { width: 5, height: 5, borderRadius: '50%', background: '#22c55e', boxShadow: '0 0 6px rgba(34,197,94,0.4)' } }),
        React.createElement('span', { style: { fontSize: 9, color: '#475569' } }, `Fallback: `),
        React.createElement('span', { style: { fontSize: 9, color: '#94a3b8' } }, 'Intelligent task-based routing')
      )
    )
  )
}

const labelStyle = { color: '#64748b', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6, display: 'block' }
