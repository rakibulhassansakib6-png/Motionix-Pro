import React from 'react'
import { Logger } from '../utils/Logger'

const log = new Logger('Frontend')

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null, info: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    this.setState({ info })

    const crashReport = {
      name: error.name,
      message: error.message,
      stack: error.stack,
      componentStack: info?.componentStack || null,
      component: this.props.name || 'unknown',
      phase: this.props.phase || null,
      provider: this.props.provider || null,
      traceId: Logger.generateTraceId(),
      timestamp: Date.now(),
      url: window.location.href,
      userAgent: navigator.userAgent
    }

    log.error(`Crash in ${this.props.name || 'component'}: ${error.message}`, {
      error: error.stack,
      metadata: crashReport
    })

    try {
      fetch('http://localhost:3001/api/system/diagnostics/crash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(crashReport)
      }).catch(() => {})
    } catch {}
  }

  render() {
    if (this.state.hasError) {
      const fallback = this.props.fallback
      if (fallback) return fallback

      const err = this.state.error
      return React.createElement('div', {
        style: {
          padding: 20, margin: 8,
          borderRadius: 8,
          background: 'rgba(239,68,68,0.08)',
          border: '1px solid rgba(239,68,68,0.2)',
          color: '#fca5a5',
          fontSize: 12,
          fontFamily: 'monospace'
        }
      },
        React.createElement('div', { style: { fontWeight: 600, marginBottom: 8, color: '#ef4444' } },
          `\u26A0 ${this.props.name || 'Component'} crashed`
        ),
        React.createElement('div', { style: { marginBottom: 4, color: '#94a3b8' } }, err.message),
        React.createElement('details', null,
          React.createElement('summary', { style: { cursor: 'pointer', color: '#64748b', fontSize: 11 } }, 'Stack trace'),
          React.createElement('pre', { style: { fontSize: 10, color: '#475569', marginTop: 4, whiteSpace: 'pre-wrap', maxHeight: 200, overflow: 'auto' } },
            err.stack
          )
        ),
        React.createElement('button', {
          onClick: () => this.setState({ hasError: false, error: null, info: null }),
          style: {
            marginTop: 8, padding: '4px 12px', borderRadius: 4, border: '1px solid rgba(239,68,68,0.3)',
            background: 'transparent', color: '#fca5a5', cursor: 'pointer', fontSize: 11,
            fontFamily: 'inherit'
          }
        }, 'Retry')
      )
    }

    return this.props.children
  }
}
