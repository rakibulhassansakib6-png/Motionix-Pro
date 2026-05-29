import React, { useEffect } from 'react'

const THEME_VARS = {
  '--bg-primary': '#060612',
  '--bg-secondary': '#0c0c22',
  '--bg-surface': '#161638',
  '--bg-elevated': '#1e1e48',
  '--bg-hover': 'rgba(148,163,184,0.08)',
  '--text-primary': '#e2e8f0',
  '--text-secondary': '#94a3b8',
  '--text-muted': '#475569',
  '--text-tertiary': '#334155',
  '--accent-primary': '#3b82f6',
  '--accent-secondary': '#7c3aed',
  '--accent-glow': '#22d3ee',
  '--border-default': 'rgba(148, 163, 184, 0.12)',
  '--border-active': 'rgba(59, 130, 246, 0.5)',
  '--border-hover': 'rgba(148, 163, 184, 0.2)',
  '--radius-sm': '4px',
  '--radius-md': '6px',
  '--radius-lg': '8px',
  '--space-xs': '2px',
  '--space-sm': '4px',
  '--space-md': '6px',
  '--space-lg': '8px',
  '--space-xl': '10px',
  '--font-xs': '9px',
  '--font-sm': '10px',
  '--font-md': '11px',
  '--font-lg': '12px'
}

const KEYFRAMES = `
@keyframes slideInUp { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes shimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
@keyframes stripPulse { 0%,100%{opacity:1} 50%{opacity:0.7} }
@keyframes sceneGlow { 0%,100%{box-shadow:0 0 4px rgba(59,130,246,0.1)} 50%{box-shadow:0 0 12px rgba(59,130,246,0.25)} }
`

export default function WorkspaceThemeEngine({ children }) {
  useEffect(() => {
    const root = document.documentElement
    Object.entries(THEME_VARS).forEach(([key, val]) => root.style.setProperty(key, val))
    const styleEl = document.createElement('style')
    styleEl.textContent = KEYFRAMES
    document.head.appendChild(styleEl)
    return () => { styleEl.remove() }
  }, [])

  return React.createElement('div', {
    style: {
      fontFamily: "'Inter', -apple-system, sans-serif",
      color: 'var(--text-primary)', background: 'var(--bg-primary)',
      height: '100vh', overflow: 'hidden',
      WebkitFontSmoothing: 'antialiased', fontSize: 11
    }
  }, children)
}