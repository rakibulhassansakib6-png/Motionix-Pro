import React, { useState, useEffect, useCallback, useRef } from 'react'
import { usePlugin } from '../../contexts/PluginContext'

const COMMANDS = [
  { id: 'generate', label: 'Generate motion', shortcut: 'G', action: 'GENERATE', icon: '\u25B6' },
  { id: 'preview', label: 'Preview current', shortcut: 'P', action: 'PREVIEW', icon: '\uD83D\uDC41' },
  { id: 'execute', label: 'Execute in AE', shortcut: 'E', action: 'MOTION_EXECUTE', icon: '\u26A1' },
  { id: 'refine', label: 'Refine motion', shortcut: 'R', action: 'REGENERATE', icon: '\u21BB' },
  { id: 'direction', label: 'Creative direction', shortcut: 'D', action: 'CREATIVE_DIRECT', icon: '\uD83E\uDDED' },
  { id: 'workflow', label: 'Autonomous workflow', shortcut: 'W', action: 'AUTONOMOUS_WORKFLOW', icon: '\u2699' },
  { id: 'settings', label: 'Open settings', shortcut: '', action: 'TOGGLE_SETTINGS', icon: '\u2699' },
  { id: 'providers', label: 'AI Providers', shortcut: '', action: 'SHOW_PROVIDERS', icon: '\uD83D\uDEE0' },
  { id: 'clear', label: 'Reset workspace', shortcut: '', action: 'RESET', icon: '\uD83D\uDD04' }
]

export default function CommandPaletteSystem({ onCommand }) {
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [selectedIdx, setSelectedIdx] = useState(0)
  const inputRef = useRef(null)
  const { state, dispatch } = usePlugin()

  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setIsOpen(prev => !prev)
        setQuery('')
        setSelectedIdx(0)
      }
      if (e.key === 'Escape') setIsOpen(false)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 100)
  }, [isOpen])

  const filtered = query
    ? COMMANDS.filter(c => c.label.toLowerCase().includes(query.toLowerCase()) || c.action.toLowerCase().includes(query.toLowerCase()))
    : COMMANDS

  const execute = useCallback((cmd) => {
    setIsOpen(false)
    if (onCommand) onCommand(cmd)
    else if (cmd.action === 'TOGGLE_SETTINGS') dispatch({ type: 'TOGGLE_SETTINGS' })
    else if (cmd.action === 'RESET') dispatch({ type: 'RESET' })
  }, [dispatch, onCommand])

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSelectedIdx(prev => Math.min(prev + 1, filtered.length - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setSelectedIdx(prev => Math.max(prev - 1, 0)) }
    if (e.key === 'Enter' && filtered[selectedIdx]) { execute(filtered[selectedIdx]) }
  }

  if (!isOpen) return null

  return React.createElement('div', {
    style: {
      position: 'fixed', inset: 0, zIndex: 10000,
      display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
      paddingTop: '15vh', background: 'rgba(0,0,0,0.6)',
      backdropFilter: 'blur(4px)'
    },
    onClick: (e) => { if (e.target === e.currentTarget) setIsOpen(false) }
  },
    React.createElement('div', {
      style: {
        width: 480, maxWidth: '90vw',
        background: 'rgba(20,20,48,0.98)', backdropFilter: 'blur(20px)',
        borderRadius: 12, border: '1px solid var(--border-default)',
        boxShadow: '0 16px 64px rgba(0,0,0,0.5)',
        overflow: 'hidden'
      }
    },
      React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 8, padding: '12px 14px', borderBottom: '1px solid var(--border-default)' } },
        React.createElement('span', { style: { color: '#475569', fontSize: 14 } }, '\u2318'),
        React.createElement('input', {
          ref: inputRef, value: query,
          onChange: (e) => { setQuery(e.target.value); setSelectedIdx(0) },
          onKeyDown: handleKeyDown,
          placeholder: 'Search commands...',
          style: {
            flex: 1, background: 'none', border: 'none', outline: 'none',
            color: '#e2e8f0', fontSize: 13, fontFamily: 'inherit'
          }
        })
      ),
      React.createElement('div', { style: { maxHeight: 300, overflow: 'auto', padding: 4 } },
        filtered.length === 0
          ? React.createElement('div', { style: { padding: 20, textAlign: 'center', color: '#475569', fontSize: 11 } }, 'No commands found')
          : filtered.map((cmd, i) => React.createElement('div', {
            key: cmd.id,
            onClick: () => execute(cmd),
            style: {
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '8px 12px', borderRadius: 6, cursor: 'pointer',
              background: i === selectedIdx ? 'rgba(59,130,246,0.12)' : 'transparent',
              color: i === selectedIdx ? '#60a5fa' : '#94a3b8',
              fontSize: 12, transition: 'all 0.1s ease'
            }
          },
            React.createElement('span', { style: { width: 20, textAlign: 'center', fontSize: 14 } }, cmd.icon),
            React.createElement('span', { style: { flex: 1 } }, cmd.label),
            cmd.shortcut && React.createElement('span', { style: { fontSize: 10, color: '#475569', background: 'rgba(71,85,105,0.15)', padding: '1px 6px', borderRadius: 3 } }, cmd.shortcut)
          ))
      ),
      React.createElement('div', { style: { padding: '8px 14px', borderTop: '1px solid var(--border-default)', display: 'flex', gap: 12, fontSize: 10, color: '#475569' } },
        React.createElement('span', null, '\u2191\u2193 Navigate'),
        React.createElement('span', null, '\u21A9 Select'),
        React.createElement('span', null, 'ESC Close')
      )
    )
  )
}