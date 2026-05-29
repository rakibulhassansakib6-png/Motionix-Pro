import React from 'react'
import { useAuth } from '../../contexts/AuthContext'

const NAV_ITEMS = [
  { id: 'workspace', label: 'Workspace', icon: '\u2302' },
  { id: 'cinematic', label: 'Cinematic AI', icon: '\u2728' },
  { id: 'providers', label: 'Providers', icon: '\u25C9' },
  { id: 'assets', label: 'Assets', icon: '\u2756' },
  { id: 'settings', label: 'Settings', icon: '\u2699' }
]

const SIDEBAR_EXPANDED = 160
const SIDEBAR_COLLAPSED = 36

export default function ModernSidebarSystem({ collapsed, onToggle, activePanel, setActivePanel }) {
  const { health } = useAuth()
  const connectedCount = health ? Object.values(health).filter(h => h?.status === 'connected').length : 0

  return React.createElement('div', {
    style: {
      width: collapsed ? SIDEBAR_COLLAPSED : SIDEBAR_EXPANDED,
      transition: 'width 0.2s ease',
      height: '100%', display: 'flex', flexDirection: 'column',
      background: 'rgba(12,12,34,0.8)',
      borderRight: '1px solid var(--border-default)',
      overflow: 'hidden', flexShrink: 0
    }
  },
    React.createElement('div', {
      style: {
        display: 'flex', alignItems: 'center',
        justifyContent: collapsed ? 'center' : 'space-between',
        padding: collapsed ? '6px 0' : '6px 10px',
        borderBottom: '1px solid var(--border-default)',
        minHeight: 32
      }
    },
      collapsed ? null : React.createElement('div', {
        style: { display: 'flex', alignItems: 'center', gap: 5 }
      },
        React.createElement('div', { style: { width: 6, height: 6, borderRadius: '50%', background: 'var(--accent-glow)' } }),
        React.createElement('span', { style: { fontSize: 10, fontWeight: 600, color: '#e2e8f0' } }, 'Motionix')
      ),
      React.createElement('button', {
        onClick: onToggle,
        style: { background: 'none', border: 'none', color: '#475569', cursor: 'pointer', fontSize: 11, padding: 2, lineHeight: 1 }
      }, collapsed ? '\u25B6' : '\u25C0')
    ),
    React.createElement('nav', { style: { flex: 1, padding: collapsed ? '4px 0' : '4px', display: 'flex', flexDirection: 'column', gap: 1 } },
      NAV_ITEMS.map(item => React.createElement(NavItem, {
        key: item.id, item, collapsed,
        active: activePanel === item.id,
        onClick: () => setActivePanel(activePanel === item.id ? null : item.id)
      })),
      React.createElement('div', { style: { marginTop: 'auto', padding: collapsed ? '4px 0' : '4px 8px' } },
        React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 4, justifyContent: collapsed ? 'center' : 'flex-start' } },
          React.createElement('div', {
            style: {
              width: 5, height: 5, borderRadius: '50%',
              background: connectedCount > 0 ? '#22c55e' : '#475569',
              boxShadow: connectedCount > 0 ? '0 0 5px rgba(34,197,94,0.3)' : 'none'
            }
          }),
          collapsed ? null : React.createElement('span', { style: { fontSize: 9, color: '#475569' } }, `${connectedCount} active`)
        )
      )
    )
  )
}

function NavItem({ item, collapsed, active, onClick }) {
  return React.createElement('button', {
    onClick,
    title: item.label,
    style: {
      display: 'flex', alignItems: 'center', gap: 6, width: '100%',
      padding: collapsed ? '6px 0' : '5px 10px',
      border: 'none', borderRadius: 4, cursor: 'pointer',
      background: active ? 'rgba(59,130,246,0.12)' : 'transparent',
      color: active ? '#60a5fa' : '#94a3b8',
      fontSize: 10, fontFamily: 'inherit', textAlign: 'left',
      justifyContent: collapsed ? 'center' : 'flex-start',
      transition: 'all 0.12s ease',
      borderLeft: active ? '2px solid #60a5fa' : '2px solid transparent'
    },
    onMouseEnter: (e) => { if (!active) { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.color = '#cbd5e1'; } },
    onMouseLeave: (e) => { if (!active) { e.currentTarget.style.background = ''; e.currentTarget.style.color = ''; } }
  },
    React.createElement('span', { style: { fontSize: 12, lineHeight: 1 } }, item.icon),
    collapsed ? null : React.createElement('span', { style: { fontSize: 10, letterSpacing: 0.2 } }, item.label)
  )
}

export { SIDEBAR_EXPANDED, SIDEBAR_COLLAPSED }