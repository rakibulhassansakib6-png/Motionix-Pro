import React, { useState, useCallback } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { SIDEBAR_EXPANDED, SIDEBAR_COLLAPSED } from './ModernSidebarSystem'

export default function WorkspaceShellUI({ sidebar, main, statusBar, children }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true)
  const { health } = useAuth()

  const toggleSidebar = useCallback(() => setSidebarCollapsed(prev => !prev), [])
  const providerStatus = health ? Object.values(health).filter(h => h?.status === 'connected').length : 0
  const totalProviders = health ? Object.keys(health).length : 0

  return React.createElement('div', {
    style: {
      display: 'flex', flexDirection: 'column', height: '100vh',
      background: 'var(--bg-primary)', overflow: 'hidden',
      fontFamily: "'Inter', -apple-system, sans-serif", fontSize: 14
    }
  },
    React.createElement('div', { style: { display: 'flex', flex: 1, overflow: 'hidden' } },
      React.createElement('div', {
        style: {
          width: sidebarCollapsed ? SIDEBAR_COLLAPSED : SIDEBAR_EXPANDED,
          transition: 'width 0.2s ease',
          overflow: 'hidden', flexShrink: 0
        }
      },
        sidebar && typeof sidebar === 'function'
          ? sidebar({ collapsed: sidebarCollapsed, onToggle: toggleSidebar })
          : sidebar
      ),
      React.createElement('div', { style: { flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' } },
        React.createElement('div', { style: { flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', padding: '10px 10px 0' } },
            main || children
      ),
        statusBar && typeof statusBar === 'function'
          ? statusBar({ providerStatus, totalProviders })
          : statusBar
      )
    ),
    React.createElement(SmartNotificationOverlay, { notifications: [] })
  )
}

function SmartNotificationOverlay({ notifications }) {
  if (!notifications || notifications.length === 0) return null
  return React.createElement('div', {
    style: {
      position: 'fixed', bottom: 8, right: 8, zIndex: 9999,
      display: 'flex', flexDirection: 'column', gap: 4, maxWidth: 300
    }
  },
    notifications.map(n => React.createElement('div', {
      key: n.id,
      style: {
        padding: '6px 10px', borderRadius: 6, fontSize: 10,
        background: 'rgba(20,20,48,0.95)', backdropFilter: 'blur(12px)',
        border: `1px solid ${n.type === 'error' ? 'rgba(239,68,68,0.3)' : n.type === 'success' ? 'rgba(34,197,94,0.3)' : 'rgba(59,130,246,0.3)'}`,
        color: n.type === 'error' ? '#fca5a5' : n.type === 'success' ? '#86efac' : '#93c5fd',
        boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
        animation: 'slideInUp 0.15s ease'
      }
    }, n.message))
  )
}