import React, { useState, useRef, useEffect } from 'react'
import { usePlugin } from '../../contexts/PluginContext'
import { useNotifications } from '../../contexts/NotificationContext'

const BACKEND_URL = 'http://localhost:3001'
const POLL_INTERVAL = 5000

const PROVIDER_META = {
  google: { label: 'Google', color: '#4285f4' },
  openai: { label: 'OpenAI', color: '#10a37f' },
  anthropic: { label: 'Anthropic', color: '#d97706' },
  deepseek: { label: 'DeepSeek', color: '#4f46e5' },
  ollama: { label: 'Ollama', color: '#64748b' },
  openrouter: { label: 'OpenRouter', color: '#8b5cf6' }
}

const MODEL_DISPLAY = {
  'gemini-2.5-flash': 'Gemini 2.5 Flash',
  'gemini-2.5-pro': 'Gemini 2.5 Pro',
  'gemini-3.1-pro': 'Gemini 3.1 Pro',
  'gemini-2.0-flash': 'Gemini 2.0 Flash',
  'gpt-4o': 'GPT-4o',
  'gpt-4o-mini': 'GPT-4o Mini',
  'gpt-4-turbo': 'GPT-4 Turbo',
  'gpt-3.5-turbo': 'GPT-3.5 Turbo',
  'claude-3-5-sonnet': 'Claude 3.5 Sonnet',
  'claude-3-opus': 'Claude 3 Opus',
  'claude-3-haiku': 'Claude 3 Haiku',
  'deepseek-chat': 'DeepSeek Chat',
  'deepseek-reasoner': 'DeepSeek Reasoner',
  'llama3': 'Llama 3',
  'mistral': 'Mistral',
  'codellama': 'Code Llama',
  'gemma': 'Gemma',
  'openai/gpt-4o': 'OpenAI GPT-4o',
  'anthropic/claude-3.5-sonnet': 'Anthropic Claude 3.5 Sonnet'
}

const STATUS_ICONS = { available: '\uD83D\uDFE2', limited: '\uD83D\uDFE1', locked: '\uD83D\uDD12' }
const STATUS_LABELS = { available: 'Available', limited: 'Limited', locked: 'Not available' }

const MODEL_AVAILABILITY = {
  'gemini-2.0-flash': { status: 'available' },
  'gemini-2.5-flash': { status: 'available' },
  'gemini-2.5-pro': { status: 'available' },
  'gemini-3.1-pro': { status: 'locked', upgradeMsg: 'Upgrade provider plan or connect an account with access.' },
  'gpt-4o': { status: 'available' },
  'gpt-4o-mini': { status: 'available' },
  'gpt-4-turbo': { status: 'available' },
  'gpt-3.5-turbo': { status: 'available' },
  'claude-3-5-sonnet': { status: 'available' },
  'claude-3-opus': { status: 'available' },
  'claude-3-haiku': { status: 'available' },
  'deepseek-chat': { status: 'available' },
  'deepseek-reasoner': { status: 'available' },
  'llama3': { status: 'available' },
  'mistral': { status: 'available' },
  'codellama': { status: 'available' },
  'gemma': { status: 'available' },
  'openai/gpt-4o': { status: 'available' },
  'anthropic/claude-3.5-sonnet': { status: 'available' }
}

const PROVIDER_MODELS = {
  google: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-3.1-pro', 'gemini-2.0-flash'],
  openai: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-3.5-turbo'],
  anthropic: ['claude-3-5-sonnet', 'claude-3-opus', 'claude-3-haiku'],
  deepseek: ['deepseek-chat', 'deepseek-reasoner'],
  ollama: ['llama3', 'mistral', 'codellama'],
  openrouter: ['openai/gpt-4o', 'anthropic/claude-3.5-sonnet']
}

const BADGE_STYLE = {
  display: 'inline-flex', alignItems: 'center', gap: 5,
  padding: '3px 10px 3px 8px', borderRadius: 12,
  background: 'rgba(30,30,68,0.6)', border: '1px solid rgba(148,163,184,0.12)',
  cursor: 'pointer', fontSize: 10, color: '#94a3b8', fontFamily: 'inherit',
  whiteSpace: 'nowrap', userSelect: 'none',
  transition: 'all 0.15s ease'
}

const RUNTIME_STATUS_MAP = {
  ready: { icon: '\u{1F7E2}', label: 'Ready', color: '#22c55e' },
  starting: { icon: '\u{1F7E1}', label: 'Starting...', color: '#eab308' },
  fallback: { icon: '\u{1F7E0}', label: 'CLI Fallback', color: '#f97316' },
  recovering: { icon: '\u{1F7E1}', label: 'Recovering...', color: '#eab308' },
  offline: { icon: '\u{1F534}', label: 'Disconnected', color: '#ef4444' }
}

function computeRuntimeStatus(diag) {
  if (!diag) return { ...RUNTIME_STATUS_MAP.offline, key: 'offline' }
  if (diag.healthState === 'failed') return { ...RUNTIME_STATUS_MAP.offline, key: 'offline' }
  if (diag.fallbackMode || diag.healthState === 'fallback_active') return { ...RUNTIME_STATUS_MAP.fallback, key: 'fallback' }
  if (diag.healthState === 'degraded' && !diag.inferenceReady && diag.restartCount > 0) return { ...RUNTIME_STATUS_MAP.recovering, key: 'recovering' }
  if (diag.healthState === 'healthy' && diag.inferenceReady) return { ...RUNTIME_STATUS_MAP.ready, key: 'ready' }
  if (diag.healthState === 'healthy') return { ...RUNTIME_STATUS_MAP.starting, key: 'starting' }
  if (diag.healthState === 'degraded' && diag.inferenceReady) return { ...RUNTIME_STATUS_MAP.ready, key: 'ready' }
  return { ...RUNTIME_STATUS_MAP.offline, key: 'offline' }
}

function formatModelName(modelId) {
  return MODEL_DISPLAY[modelId] || modelId
}

export default function GlobalQuickModelSwitcher({ providerStatus }) {
  const { state, actions } = usePlugin()
  const { notify, removeNotification } = useNotifications()
  const [open, setOpen] = useState(false)
  const [hoveredModel, setHoveredModel] = useState(null)
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 })
  const [progressId, setProgressId] = useState(null)
  const [runtimeDiag, setRuntimeDiag] = useState(null)
  const [badgeHover, setBadgeHover] = useState(false)
  const [hoverPanelPos, setHoverPanelPos] = useState({ x: 0, y: 0 })
  const ref = useRef(null)
  const dropdownRef = useRef(null)
  const hoverTimer = useRef(null)

  useEffect(() => {
    const fetchDiag = async () => {
      try {
        const res = await fetch(`${BACKEND_URL}/api/runtime/acp/diagnostics`)
        if (res.ok) setRuntimeDiag(await res.json())
      } catch {}
    }
    fetchDiag()

    let es
    if (window.EventSource) {
      es = new EventSource(`${BACKEND_URL}/api/runtime/acp/events`)
      es.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          setRuntimeDiag(data)
        } catch {}
      }
    }

    const id = setInterval(fetchDiag, POLL_INTERVAL)

    return () => {
      clearInterval(id)
      if (es) es.close()
    }
  }, [])

  const activeProvider = state.providerSettings?.activeProvider || 'google'
  const activeModel = state.providerSettings?.activeModel || 'gemini-2.5-flash'
  const providerMeta = PROVIDER_META[activeProvider] || { label: activeProvider, color: '#64748b' }
  const models = PROVIDER_MODELS[activeProvider] || []

  useEffect(() => {
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target) && dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const handleSelectModel = (modelId) => {
    if (modelId === activeModel) { setOpen(false); return }
    const avail = MODEL_AVAILABILITY[modelId]
    if (avail?.status === 'locked') return

    const displayName = formatModelName(modelId)
    const pid = notify.progress(`Preparing ${displayName}...`)
    setProgressId(pid)

    actions.updateProvider('activeModel', modelId)
    actions.saveSettings()
    setOpen(false)

    fetch(`${BACKEND_URL}/api/runtime/acp/events/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'model_changed' })
    }).catch(() => {})

    setTimeout(() => {
      if (pid) removeNotification(pid)
      notify.success(`Switched to ${displayName}`)
      setProgressId(null)
    }, 3500)
  }

  const providerInfo = PROVIDER_META[activeProvider]
  const runtimeStatus = computeRuntimeStatus(runtimeDiag)
  const showStatusLabel = runtimeStatus.key !== 'ready'
  const badgeLabel = providerInfo
    ? `${providerInfo.label} \u2022 ${formatModelName(activeModel)}`
    : formatModelName(activeModel)

  const handleBadgeEnter = (e) => {
    e.currentTarget.style.background = 'rgba(40,40,80,0.7)'
    e.currentTarget.style.borderColor = 'rgba(148,163,184,0.25)'
    if (hoverTimer.current) clearTimeout(hoverTimer.current)
    hoverTimer.current = setTimeout(() => {
      const rect = ref.current.getBoundingClientRect()
      setHoverPanelPos({ x: rect.right + 8, y: rect.top - 4 })
      setBadgeHover(true)
    }, 300)
  }

  const handleBadgeLeave = (e) => {
    e.currentTarget.style.background = ''
    e.currentTarget.style.borderColor = ''
    if (hoverTimer.current) clearTimeout(hoverTimer.current)
    setBadgeHover(false)
  }

  return React.createElement('div', { style: { position: 'relative', display: 'inline-flex', alignItems: 'center' } },
    React.createElement('div', {
      ref,
      role: 'button',
      tabIndex: 0,
      onClick: () => setOpen(v => !v),
      onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(v => !v) } },
      style: BADGE_STYLE,
      onMouseEnter: handleBadgeEnter,
      onMouseLeave: handleBadgeLeave
    },
      React.createElement('span', { style: { fontSize: 10, lineHeight: 1 } }, runtimeStatus.icon),
      !showStatusLabel ? null : React.createElement('span', { style: { fontSize: 8, color: runtimeStatus.color, fontWeight: 500 } }, runtimeStatus.label),
      React.createElement('span', { style: { color: '#e2e8f0', fontWeight: 500, fontSize: 10, marginLeft: showStatusLabel ? 0 : 1 } }, badgeLabel),
      React.createElement('span', { style: { fontSize: 7, color: '#64748b', marginLeft: 2 } }, open ? '\u25B2' : '\u25BC')
    ),
    badgeHover && !open && React.createElement('div', {
      style: {
        position: 'fixed', left: hoverPanelPos.x, top: hoverPanelPos.y, zIndex: 10000,
        background: 'rgba(16,16,40,0.97)', backdropFilter: 'blur(20px)',
        border: '1px solid rgba(148,163,184,0.15)', borderRadius: 8,
        padding: '10px 14px', fontSize: 10, color: '#94a3b8',
        minWidth: 180, lineHeight: 1.6,
        boxShadow: '0 8px 32px rgba(0,0,0,0.5)', pointerEvents: 'none'
      }
    },
      React.createElement('div', { style: { fontSize: 8, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 } }, 'Runtime'),
      React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', gap: 24 } },
        React.createElement('span', { style: { color: '#64748b' } }, 'Runtime'),
        React.createElement('span', { style: { color: '#e2e8f0' } }, runtimeDiag?.runtime || '—')
      ),
      React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', gap: 24 } },
        React.createElement('span', { style: { color: '#64748b' } }, 'Status'),
        React.createElement('span', { style: { color: runtimeStatus.color } }, runtimeStatus.label)
      ),
      React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', gap: 24 } },
        React.createElement('span', { style: { color: '#64748b' } }, 'Provider'),
        React.createElement('span', { style: { color: '#e2e8f0' } }, providerInfo?.label || '—')
      ),
      React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', gap: 24 } },
        React.createElement('span', { style: { color: '#64748b' } }, 'Model'),
        React.createElement('span', { style: { color: '#e2e8f0' } }, formatModelName(activeModel))
      ),
      runtimeDiag?.restartCount > 0 && React.createElement('div', { style: { borderTop: '1px solid rgba(148,163,184,0.1)', marginTop: 6, paddingTop: 6, fontSize: 9, color: '#64748b' } },
        `Recoveries: ${runtimeDiag.restartCount}`
      )
    ),
    open && React.createElement('div', {
      ref: dropdownRef,
      style: {
        position: 'absolute', top: '100%', left: 0, marginTop: 4, zIndex: 999,
        minWidth: 220, maxHeight: 280, overflow: 'auto',
        background: 'rgba(16,16,40,0.97)', backdropFilter: 'blur(20px)',
        border: '1px solid rgba(148,163,184,0.15)',
        borderRadius: 8, padding: 4,
        boxShadow: '0 8px 32px rgba(0,0,0,0.5)'
      }
    },
      React.createElement('div', { style: { padding: '4px 8px 2px', fontSize: 8, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.8 } }, providerMeta.label),
      models.map(m => {
        const avail = MODEL_AVAILABILITY[m]
        const status = avail?.status || 'available'
        const isActive = m === activeModel
        const isLocked = status === 'locked'
        const display = formatModelName(m)

        return React.createElement('div', { key: m },
          React.createElement('div', {
            onMouseEnter: (e) => {
              setHoveredModel(m)
              const rect = e.currentTarget.getBoundingClientRect()
              setTooltipPos({ x: rect.right + 8, y: rect.top })
            },
            onMouseLeave: () => setHoveredModel(null),
            onClick: () => handleSelectModel(m),
            style: {
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '6px 10px', borderRadius: 6, cursor: isLocked ? 'default' : 'pointer',
              opacity: isLocked ? 0.55 : 1,
              background: isActive ? 'rgba(59,130,246,0.12)' : hoveredModel === m && !isLocked ? 'rgba(148,163,184,0.06)' : 'transparent',
              color: isActive ? '#60a5fa' : hoveredModel === m && !isLocked ? '#cbd5e1' : '#94a3b8',
              fontSize: 10, transition: 'all 0.1s ease',
              position: 'relative'
            }
          },
            React.createElement('span', { style: { fontSize: 11 } }, STATUS_ICONS[status] || '\uD83D\uDFE2'),
            React.createElement('span', { style: { flex: 1 } }, display),
            isActive && React.createElement('span', { style: { fontSize: 8, color: '#3b82f6' } }, '\u2713'),
            React.createElement('span', { style: { fontSize: 8, color: '#475569' } }, STATUS_LABELS[status] || '')
          ),
          isLocked && hoveredModel === m && React.createElement('div', {
            style: {
              position: 'fixed', left: tooltipPos.x, top: tooltipPos.y, zIndex: 10000,
              background: 'rgba(20,20,48,0.97)', backdropFilter: 'blur(12px)',
              border: '1px solid rgba(245,158,11,0.3)', borderRadius: 6,
              padding: '6px 10px', fontSize: 9, color: '#fde68a',
              maxWidth: 220, lineHeight: 1.4,
              boxShadow: '0 4px 16px rgba(0,0,0,0.4)', pointerEvents: 'none'
            }
          },
            React.createElement('div', { style: { fontWeight: 500, marginBottom: 2 } }, 'Not available on current account.'),
            avail?.upgradeMsg && React.createElement('div', { style: { color: '#a78bfa', fontSize: 8, marginTop: 2 } }, avail.upgradeMsg)
          )
        )
      })
    )
  )
}
