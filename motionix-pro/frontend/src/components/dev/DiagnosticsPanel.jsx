import React, { useState, useEffect, useCallback } from 'react'
import { Logger } from '../../utils/Logger'

const BACKEND_URL = 'http://localhost:3001'
const log = new Logger('Frontend')

function formatTime(ts) {
  if (!ts) return '-'
  return new Date(ts).toLocaleTimeString()
}

function durationSince(ts) {
  if (!ts) return '-'
  const ms = Date.now() - (typeof ts === 'number' ? ts : new Date(ts).getTime())
  if (ms < 1000) return `${ms}ms`
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`
  return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`
}

const SECTION_STYLE = {
  padding: 10, borderRadius: 6,
  background: 'rgba(148,163,184,0.04)',
  border: '1px solid rgba(148,163,184,0.08)',
  marginBottom: 8
}

const LABEL_STYLE = { fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }
const VALUE_STYLE = { fontSize: 12, color: '#e2e8f0' }
const BADGE_GOOD = { padding: '2px 8px', borderRadius: 4, fontSize: 10, background: 'rgba(34,197,94,0.12)', color: '#22c55e', fontWeight: 600 }
const BADGE_WARN = { padding: '2px 8px', borderRadius: 4, fontSize: 10, background: 'rgba(245,158,11,0.12)', color: '#f59e0b', fontWeight: 600 }
const BADGE_ERR = { padding: '2px 8px', borderRadius: 4, fontSize: 10, background: 'rgba(239,68,68,0.12)', color: '#ef4444', fontWeight: 600 }

function Badge({ status, label }) {
  const style = status === 'ok' || status === true || status === 'connected' || status === 'healthy'
    ? BADGE_GOOD
    : status === 'warn' || status === 'degraded'
      ? BADGE_WARN
      : status === 'error' || status === false || status === 'disconnected' || status === 'unhealthy'
        ? BADGE_ERR
        : { padding: '2px 8px', borderRadius: 4, fontSize: 10, background: 'rgba(148,163,184,0.08)', color: '#64748b', fontWeight: 600 }
  return React.createElement('span', { style }, label || String(status))
}

function Row({ label, value }) {
  return React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '3px 0' } },
    React.createElement('span', { style: { fontSize: 11, color: '#94a3b8' } }, label),
    React.createElement('span', { style: { fontSize: 11, color: '#e2e8f0', fontWeight: 500 } }, value)
  )
}

export default function DiagnosticsPanel({ onClose }) {
  const [data, setData] = useState(null)
  const [activeTab, setActiveTab] = useState('overview')
  const [timeline, setTimeline] = useState([])
  const [logs, setLogs] = useState([])
  const [refreshing, setRefreshing] = useState(false)

  const fetchDiagnostics = useCallback(async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/system/diagnostics`)
      if (res.ok) {
        const body = await res.json()
        setData(body.diagnostics)
        log.debug('Diagnostics fetched', { traceId: body.diagnostics?.traceId })
      }
    } catch {}
  }, [])

  const fetchTimeline = useCallback(async (limit = 100) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/system/diagnostics/timeline?limit=${limit}`)
      if (res.ok) {
        const body = await res.json()
        setTimeline(body.events || [])
      }
    } catch {}
  }, [])

  const fetchLogs = useCallback(async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/system/diagnostics/logs?limit=100`)
      if (res.ok) {
        const body = await res.json()
        setLogs(body.logs || [])
      }
    } catch {}
  }, [])

  useEffect(() => {
    fetchDiagnostics()
    fetchTimeline()
    fetchLogs()
    const interval = setInterval(() => {
      fetchDiagnostics()
      fetchTimeline(50)
    }, 5000)
    return () => clearInterval(interval)
  }, [fetchDiagnostics, fetchTimeline, fetchLogs])

  const handleRefresh = async () => {
    setRefreshing(true)
    await Promise.all([fetchDiagnostics(), fetchTimeline(), fetchLogs()])
    setRefreshing(false)
  }

  const d = data

  return React.createElement('div', {
    style: {
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      zIndex: 99999,
      background: 'rgba(2,2,12,0.92)',
      backdropFilter: 'blur(20px)',
      display: 'flex', flexDirection: 'column',
      color: '#e2e8f0', fontSize: 12, fontFamily: 'monospace',
      overflow: 'hidden'
    }
  },
    React.createElement('div', {
      style: {
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '8px 14px',
        borderBottom: '1px solid rgba(148,163,184,0.1)',
        background: 'rgba(6,6,20,0.5)'
      }
    },
      React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
        React.createElement('span', { style: { fontSize: 14, fontWeight: 700, color: '#22d3ee' } }, '\u2B50 Diagnostics'),
        React.createElement('span', { style: { fontSize: 10, color: '#475569' } }, d ? `v${d.version}` : ''),
        d ? React.createElement(Badge, { status: 'ok', label: `${d.executionTimeline?.total || 0} events` }) : null
      ),
      React.createElement('div', { style: { display: 'flex', gap: 6 } },
        React.createElement('button', {
          onClick: handleRefresh,
          style: {
            padding: '4px 10px', borderRadius: 4, border: '1px solid var(--border-default)',
            background: refreshing ? 'rgba(59,130,246,0.12)' : 'transparent',
            color: '#94a3b8', cursor: 'pointer', fontSize: 10, fontFamily: 'inherit'
          }
        }, refreshing ? '\u21BB ...' : '\u21BB Refresh'),
        React.createElement('button', {
          onClick: onClose,
          style: {
            padding: '4px 10px', borderRadius: 4, border: '1px solid rgba(239,68,68,0.2)',
            background: 'transparent', color: '#ef4444', cursor: 'pointer', fontSize: 10, fontFamily: 'inherit'
          }
        }, '\u2715 Close')
      )
    ),
    React.createElement('div', {
      style: {
        display: 'flex', gap: 0,
        borderBottom: '1px solid rgba(148,163,184,0.08)',
        padding: '0 10px',
        background: 'rgba(6,6,20,0.3)'
      }
    },
      ['overview', 'providers', 'oauth', 'stream', 'timeline', 'logs'].map(tab =>
        React.createElement('button', {
          key: tab,
          onClick: () => setActiveTab(tab),
          style: {
            padding: '6px 14px', border: 'none', cursor: 'pointer',
            background: 'transparent',
            color: activeTab === tab ? '#60a5fa' : '#64748b',
            fontWeight: activeTab === tab ? 600 : 400,
            fontSize: 11, fontFamily: 'inherit',
            borderBottom: activeTab === tab ? '2px solid #60a5fa' : '2px solid transparent',
            textTransform: 'capitalize'
          }
        }, tab)
      )
    ),
    React.createElement('div', { style: { flex: 1, overflow: 'auto', padding: 12 } },
      !d ? React.createElement('div', { style: { color: '#64748b', padding: 20 } }, 'Loading diagnostics...') :
      activeTab === 'overview' ? React.createElement(OverviewTab, { d }) :
      activeTab === 'providers' ? React.createElement(ProvidersTab, { d }) :
      activeTab === 'oauth' ? React.createElement(OAuthTab, { d }) :
      activeTab === 'stream' ? React.createElement(StreamTab, { d }) :
      activeTab === 'timeline' ? React.createElement(TimelineTab, { timeline }) :
      activeTab === 'logs' ? React.createElement(LogsTab, { logs }) :
      null
    )
  )
}

function OverviewTab({ d }) {
  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
    React.createElement('div', { style: SECTION_STYLE },
      React.createElement('div', { style: LABEL_STYLE }, 'System'),
      React.createElement(Row, { label: 'Uptime', value: durationSince(d.timestamp) }),
      React.createElement(Row, { label: 'Trace ID', value: d.traceId ? d.traceId.slice(0, 16) + '...' : '-' }),
      React.createElement(Row, { label: 'Callback Server', value: d.oauth?.callbackServerActive ? 'Active' : 'Inactive' }),
      React.createElement(Row, { label: 'WS Connections', value: d.websocket?.activeConnections || 0 }),
      React.createElement(Row, { label: 'Timeline Events', value: d.executionTimeline?.total || 0 })
    ),
    React.createElement('div', { style: SECTION_STYLE },
      React.createElement('div', { style: LABEL_STYLE }, 'Plugin'),
      React.createElement(Row, { label: 'AE Connected', value: d.plugin?.connected ? 'Yes' : 'No' }),
      React.createElement(Row, { label: 'State', value: d.plugin?.state || 'unknown' })
    ),
    React.createElement('div', { style: SECTION_STYLE },
      React.createElement('div', { style: LABEL_STYLE }, 'Errors'),
      React.createElement(Row, { label: 'Total Errors', value: Object.values(d.errorsByType || {}).reduce((a, b) => a + b, 0) }),
      React.createElement('div', { style: { marginTop: 4, maxHeight: 120, overflow: 'auto' } },
        (d.recentErrors || []).map((e, i) =>
          React.createElement('div', {
            key: i,
            style: { padding: '2px 0', fontSize: 10, color: '#fca5a5', borderBottom: '1px solid rgba(239,68,68,0.06)' }
          },
            `[${formatTime(e.timestamp)}] ${e.type}: ${e.message}`
          )
        )
      )
    ),
    d.verbose ? React.createElement('div', { style: { ...SECTION_STYLE, borderColor: 'rgba(245,158,11,0.2)' } },
      React.createElement('div', { style: { ...LABEL_STYLE, color: '#f59e0b' } }, 'DEV_VERBOSE'),
      React.createElement(Row, { label: 'Heap Used', value: d.verbose.memoryUsage ? `${Math.round(d.verbose.memoryUsage.heapUsed / 1024 / 1024)}MB` : '-' }),
      React.createElement(Row, { label: 'Timeline Cache', value: d.verbose.timelineEvents?.length || 0 }),
      React.createElement(Row, { label: 'Ring Buffer', value: d.verbose.ringLogs?.length || 0 })
    ) : null
  )
}

function ProvidersTab({ d }) {
  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
    React.createElement('div', { style: SECTION_STYLE },
      React.createElement('div', { style: LABEL_STYLE }, 'Linked Accounts'),
      React.createElement('div', { style: { fontSize: 11, color: '#94a3b8' } },
        (d.providers?.linkedAccounts || []).length === 0
          ? 'No linked accounts'
          : d.providers.linkedAccounts.map((p, i) =>
              React.createElement('div', { key: i, style: { padding: '4px 0', borderBottom: '1px solid rgba(148,163,184,0.06)' } },
                `${p.provider || p} | status: ${p.status || 'unknown'}`
              )
            )
      )
    )
  )
}

function OAuthTab({ d }) {
  const flows = d.oauth?.activeFlows || []
  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
    React.createElement('div', { style: SECTION_STYLE },
      React.createElement('div', { style: LABEL_STYLE }, 'Callback Server'),
      React.createElement(Badge, { status: d.oauth?.callbackServerActive, label: d.oauth?.callbackServerActive ? 'Listening' : 'Not started' }),
      React.createElement('div', { style: { marginTop: 4 } }),
      React.createElement(Row, { label: 'Port', value: d.oauth?.callbackPort || 9800 })
    ),
    React.createElement('div', { style: SECTION_STYLE },
      React.createElement('div', { style: LABEL_STYLE }, 'Active Flows'),
      flows.length === 0
        ? React.createElement('span', { style: { color: '#64748b', fontSize: 11 } }, 'No active flows')
        : flows.map((f, i) =>
            React.createElement('div', {
              key: i,
              style: { padding: '6px 0', borderBottom: '1px solid rgba(148,163,184,0.06)', fontSize: 11 }
            },
              React.createElement('div', { style: { color: '#e2e8f0' } }, `${f.provider} | ${f.status}`),
              React.createElement('div', { style: { color: '#64748b', fontSize: 10 } }, `ID: ${f.id?.slice(0, 20)}... | Age: ${durationSince(f.age || f.createdAt)}`)
            )
          )
    )
  )
}

function StreamTab({ d }) {
  const metrics = d.stream?.metrics || {}
  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
    React.createElement('div', { style: SECTION_STYLE },
      React.createElement('div', { style: LABEL_STYLE }, 'Stream Status'),
      React.createElement(Row, { label: 'Active Streams', value: d.stream?.activeStreams || 0 }),
      React.createElement(Row, { label: 'Total Streams', value: metrics.totalStreams || 0 }),
      React.createElement(Row, { label: 'Completed', value: metrics.completedStreams || 0 }),
      React.createElement(Row, { label: 'Errors', value: metrics.erroredStreams || 0 }),
      React.createElement(Row, { label: 'Fallbacks', value: metrics.fallbackCount || 0 })
    ),
    React.createElement('div', { style: SECTION_STYLE },
      React.createElement('div', { style: LABEL_STYLE }, 'WebSocket'),
      React.createElement(Row, { label: 'Active Connections', value: d.websocket?.activeConnections || 0 }),
      React.createElement('div', { style: { fontSize: 10, color: '#64748b', marginTop: 2 } },
        `Channels: ${(d.websocket?.channels || []).join(', ') || 'none'}`
      )
    )
  )
}

function TimelineTab({ timeline }) {
  const typeColors = {
    System_Startup: '#22d3ee',
    System_Error: '#ef4444',
    OAuth_Start: '#3b82f6',
    Callback_Server_Start: '#8b5cf6',
    Callback_Received: '#a78bfa',
    Token_Exchange: '#60a5fa',
    Provider_Linked: '#22c55e',
    Stream_Start: '#f59e0b',
    Stream_Complete: '#22c55e',
    Stream_Error: '#ef4444',
    WebSocket_Connect: '#06b6d4',
    WebSocket_Disconnect: '#f97316',
    AI_Request: '#f59e0b',
    AI_Response: '#22c55e',
    AI_Fallback: '#f97316'
  }

  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
    React.createElement('div', { style: { padding: '4px 0', color: '#64748b', fontSize: 10 } },
      `${timeline.length} events (newest first)`
    ),
    timeline.slice().reverse().map((e, i) =>
      React.createElement('div', {
        key: e.id || i,
        style: {
          padding: '4px 8px', borderRadius: 4,
          borderLeft: `3px solid ${typeColors[e.type] || '#475569'}`,
          background: i % 2 === 0 ? 'rgba(148,163,184,0.02)' : 'transparent',
          fontSize: 10, lineHeight: 1.5
        }
      },
        React.createElement('div', { style: { display: 'flex', gap: 8, alignItems: 'center' } },
          React.createElement('span', { style: { color: typeColors[e.type] || '#94a3b8', fontWeight: 600 } }, e.type),
          React.createElement('span', { style: { color: '#475569' } }, formatTime(e.timestamp)),
          e.traceId ? React.createElement('span', { style: { color: '#334155', fontSize: 9 } }, e.traceId.slice(0, 10)) : null,
          e.provider ? React.createElement('span', { style: { color: '#64748b' } }, e.provider) : null,
          e.duration ? React.createElement('span', { style: { color: '#f59e0b' } }, `${e.duration}ms`) : null
        ),
        e.message ? React.createElement('div', { style: { color: '#94a3b8', marginTop: 1 } }, e.message) : null
      )
    )
  )
}

function LogsTab({ logs }) {
  const levelColors = { error: '#ef4444', warn: '#f59e0b', info: '#22d3ee', debug: '#64748b' }
  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 2 } },
    React.createElement('div', { style: { padding: '4px 0', color: '#64748b', fontSize: 10 } },
      `${logs.length} log entries`
    ),
    logs.slice().reverse().map((l, i) =>
      React.createElement('div', {
        key: i,
        style: {
          padding: '3px 6px', borderRadius: 2,
          background: l.level === 'error' ? 'rgba(239,68,68,0.04)' : 'transparent',
          fontSize: 10, fontFamily: 'monospace', lineHeight: 1.4,
          borderLeft: `2px solid ${levelColors[l.level] || '#475569'}`
        }
      },
        React.createElement('span', { style: { color: '#475569' } }, formatTime(l.timestamp)),
        l.traceId ? React.createElement('span', { style: { color: '#334155', marginLeft: 4 } }, `[${l.traceId.slice(0, 8)}]`) : null,
        React.createElement('span', { style: { color: levelColors[l.level] || '#94a3b8', marginLeft: 4, fontWeight: l.level === 'error' ? 600 : 400 } },
          `[${l.category}]`
        ),
        React.createElement('span', { style: { color: l.level === 'error' ? '#fca5a5' : '#e2e8f0', marginLeft: 4 } }, l.message),
        l.error ? React.createElement('div', { style: { color: '#ef4444', marginLeft: 4, fontSize: 9 } }, l.error) : null
      )
    )
  )
}
