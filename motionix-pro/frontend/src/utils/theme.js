export const theme = {
  colors: {
    bg: { primary: '#060612', secondary: '#0c0c22', surface: '#141430', elevated: '#1a1a3e' },
    text: { primary: '#e2e8f0', secondary: '#94a3b8', muted: '#475569' },
    accent: { primary: '#3b82f6', secondary: '#8b5cf6', glow: '#22d3ee' },
    border: { default: 'rgba(148, 163, 184, 0.1)', active: 'rgba(59, 130, 246, 0.4)' },
    status: { error: '#ef4444', warning: '#f59e0b', success: '#22c55e', info: '#3b82f6' }
  },
  spacing: { xs: 6, sm: 10, md: 16, lg: 22, xl: 28, xxl: 36 },
  radius: { sm: 8, md: 10, lg: 14, xl: 18 },
  fontSize: { xs: 11, sm: 12, md: 14, lg: 15, xl: 16, xxl: 18 },
  transition: 'all 0.2s ease',
  panel: {
    base: { background: 'rgba(20, 20, 48, 0.6)', backdropFilter: 'blur(16px)', border: '1px solid rgba(148, 163, 184, 0.1)', borderRadius: 12 },
    active: { background: 'rgba(30, 30, 60, 0.7)', backdropFilter: 'blur(20px)', border: '1px solid rgba(59, 130, 246, 0.4)', borderRadius: 12, boxShadow: '0 0 32px rgba(59, 130, 246, 0.12)' }
  },
  text: { label: { color: '#94a3b8', fontSize: 13, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8, display: 'block' } }
}

export function panelStyle(active) {
  return active ? theme.panel.active : theme.panel.base
}

export function inputStyle(multiline) {
  return {
    width: '100%', background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(148,163,184,0.2)',
    borderRadius: 8, padding: multiline ? 14 : '12px 14px', color: '#e2e8f0',
    fontSize: 14, fontFamily: 'inherit', outline: 'none',
    minHeight: multiline ? 120 : 'auto', resize: multiline ? 'vertical' : 'none',
    lineHeight: multiline ? 1.7 : 1.5
  }
}