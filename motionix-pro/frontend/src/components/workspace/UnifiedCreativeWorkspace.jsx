import React, { useState, useCallback, useEffect, useRef } from 'react'
import { usePlugin } from '../../contexts/PluginContext'
import { useAuth } from '../../contexts/AuthContext'
import { useWorkflowStore } from '../../stores/useWorkflowStore'
import WorkspaceShellUI from './WorkspaceShellUI'
import ModernSidebarSystem from './ModernSidebarSystem'
import RuntimeStatusOverlay from './RuntimeStatusOverlay'
import SmartNotificationSystem from './SmartNotificationSystem'
import CommandPaletteSystem from './CommandPaletteSystem'
import InteractionAnimationLayer from './InteractionAnimationLayer'
import WorkspaceThemeEngine from './WorkspaceThemeEngine'
import AIProviderHub from '../providers/AIProviderHub'
import ProviderLoginPanel from '../providers/ProviderLoginPanel'
import ModelRoutingCenter from '../providers/ModelRoutingCenter'
import AIChatWorkspace from '../creative/AIChatWorkspace'
import ReferenceBoardPanel from '../creative/ReferenceBoardPanel'
import StyleControlCenter from '../creative/StyleControlCenter'
import CreativeFlowPanel from '../creative/CreativeFlowPanel'
import TimelineVisualizationPanel from '../motion/TimelineVisualizationPanel'
import MotionInspectorPanel from '../motion/MotionInspectorPanel'
import LivePreviewPanel from '../preview/LivePreviewPanel'
import SceneComposerUI from '../motion/SceneComposerUI'
import AssetManagerPanel from '../assets/AssetManagerPanel'
import ExecuteTab from './ExecuteTab'
import DiagnosticsPanel from '../dev/DiagnosticsPanel'

const WORKFLOW_TABS = [
  { id: 'brief', label: 'Brief', icon: '\u270D' },
  { id: 'motion', label: 'Motion', icon: '\u25B6' },
  { id: 'timeline', label: 'Timeline', icon: '\u23F1' },
  { id: 'preview', label: 'Preview', icon: '\u25CB' },
  { id: 'execute', label: 'Execute', icon: '\u26A1' }
]

const VIEW_REGISTRY = {
  providers: { label: 'AI Providers' },
  assets: { label: 'Assets' },
  settings: { label: 'Settings' }
}

export default function UnifiedCreativeWorkspace({ onCommand }) {
  const [activePanel, setActivePanel] = useState(null)
  const [activeTab, setActiveTab] = useState('brief')
  const [expanded, setExpanded] = useState(() => {
    const saved = localStorage.getItem('motionix_layout')
    return saved === null ? false : saved === 'expanded'
  })
  const [showDiagnostics, setShowDiagnostics] = useState(false)
  const { state, dispatch, actions } = usePlugin()
  const { health } = useAuth()

  useEffect(() => {
    localStorage.setItem('motionix_layout', expanded ? 'expanded' : 'compact')
  }, [expanded])

  useEffect(() => {
    const handler = (e) => {
      if (e.ctrlKey && e.shiftKey && e.key === 'D') {
        e.preventDefault()
        setShowDiagnostics(v => !v)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const handleCommand = useCallback((cmd) => {
    if (onCommand) onCommand(cmd)
    if (cmd.action === 'SHOW_PROVIDERS') setActivePanel('providers')
    if (cmd.action === 'RESET') dispatch({ type: 'RESET' })
    if (cmd.action === 'TOGGLE_SETTINGS') dispatch({ type: 'TOGGLE_SETTINGS' })
  }, [dispatch, onCommand])

  const renderSidebar = useCallback(({ collapsed, onToggle }) =>
    React.createElement(ModernSidebarSystem, { collapsed, onToggle, activePanel, setActivePanel })
  , [activePanel, setActivePanel])

  const renderStatusBar = useCallback(({ providerStatus, totalProviders }) =>
    React.createElement(RuntimeStatusOverlay, { providerStatus, totalProviders })
  , [])

  const providerStatus = health ? Object.values(health).filter(h => h?.status === 'connected').length : 0
  const totalProviders = health ? Object.keys(health).length : 0
  const activeModel = state.providerSettings?.activeModel || 'gpt-4o'
  const activeProviderLabel = state.providerSettings?.activeProvider || 'openai'

  return React.createElement(WorkspaceThemeEngine, null,
    React.createElement(InteractionAnimationLayer, null,
      React.createElement(WorkspaceShellUI, {
        sidebar: renderSidebar,
        statusBar: renderStatusBar
      },
        React.createElement(CompactTopBar, {
          expanded, setExpanded, activePanel, setActivePanel,
          activeTab, setActiveTab, activeModel, activeProviderLabel,
          providerStatus, totalProviders, state, actions,
          showDiagnostics, setShowDiagnostics
        }),
        React.createElement(WorkflowProgress, { activeTab, setActiveTab }),
        React.createElement(MainContent, { activePanel, activeTab, expanded })
      ),
      React.createElement(SmartNotificationSystem, null),
      React.createElement(CommandPaletteSystem, { onCommand: handleCommand }),
      showDiagnostics && React.createElement(DiagnosticsPanel, { onClose: () => setShowDiagnostics(false) })
    )
  )
}

function IconBtn({ onClick, title, children, disabled, active }) {
  const [hover, setHover] = useState(false)
  const [pressed, setPressed] = useState(false)
  return React.createElement('button', {
    onClick: disabled ? undefined : onClick,
    title: disabled ? `${title} (disabled)` : title,
    disabled,
    onMouseEnter: () => setHover(true),
    onMouseLeave: () => { setHover(false); setPressed(false) },
    onMouseDown: () => setPressed(true),
    onMouseUp: () => setPressed(false),
    style: {
      padding: '4px 8px', borderRadius: 4, border: 'none',
      cursor: disabled ? 'default' : 'pointer', fontSize: 13, lineHeight: 1,
      background: active ? 'rgba(59,130,246,0.15)' : hover ? 'var(--bg-hover)' : 'transparent',
      color: active ? '#60a5fa' : disabled ? '#334155' : hover ? '#cbd5e1' : '#475569',
      fontFamily: 'inherit',
      transform: pressed ? 'scale(0.93)' : 'scale(1)',
      transition: 'all 0.1s ease',
      opacity: disabled ? 0.4 : 1
    }
  }, children)
}

function CompactTopBar({ expanded, setExpanded, activePanel, setActivePanel, activeTab, setActiveTab, activeModel, activeProviderLabel, providerStatus, totalProviders, state, actions, showDiagnostics, setShowDiagnostics }) {
  const isView = !!activePanel

  return React.createElement('div', {
    style: {
      display: 'flex', alignItems: 'center', gap: 8,
      padding: '6px 14px', minHeight: 36,
      borderBottom: '1px solid var(--border-default)',
      background: 'rgba(12,12,34,0.8)'
    }
  },
    React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
      React.createElement('div', { style: { width: 6, height: 6, borderRadius: '50%', background: 'var(--accent-glow)', boxShadow: '0 0 8px rgba(34,211,238,0.4)' } }),
      React.createElement('span', { style: { fontSize: 12, fontWeight: 700, color: '#e2e8f0', letterSpacing: 0.3 } }, 'Motionix'),
      React.createElement('span', { style: { fontSize: 10, color: '#475569', fontWeight: 400 } }, 'Pro')
    ),
    React.createElement('div', { style: { width: 1, height: 16, background: 'var(--border-default)', margin: '0 6px' } }),
    React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 5 } },
      React.createElement('div', {
        style: {
          width: 6, height: 6, borderRadius: '50%',
          background: providerStatus > 0 ? '#22c55e' : '#475569',
          boxShadow: providerStatus > 0 ? '0 0 8px rgba(34,197,94,0.4)' : 'none'
        }
      }),
      React.createElement('span', { style: { fontSize: 10, color: '#64748b' } }, activeModel || 'no model')
    ),
    React.createElement('div', { style: { flex: 1 } }),
    isView ? null : WORKFLOW_TABS.map(tab => {
      const isTabActive = activeTab === tab.id
      return React.createElement('button', {
        key: tab.id, onClick: () => setActiveTab(tab.id),
        title: `${tab.label} tab`,
        style: {
          padding: '5px 12px', borderRadius: 6, border: 'none',
          cursor: 'pointer', fontSize: 11, fontFamily: 'inherit',
          background: isTabActive ? 'rgba(59,130,246,0.12)' : 'transparent',
          color: isTabActive ? '#60a5fa' : '#94a3b8',
          fontWeight: isTabActive ? 600 : 400,
          transition: 'all 0.15s ease',
          position: 'relative'
        },
        onMouseEnter: (e) => { if (!isTabActive) { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.color = '#cbd5e1' } },
        onMouseLeave: (e) => { if (!isTabActive) { e.currentTarget.style.background = ''; e.currentTarget.style.color = '' } }
      },
        `${tab.icon} ${tab.label}`,
        isTabActive && React.createElement('div', {
          style: {
            position: 'absolute', bottom: 0, left: '20%', right: '20%',
            height: 2, borderRadius: 1,
            background: 'linear-gradient(90deg, #3b82f6, #8b5cf6)',
            boxShadow: '0 0 8px rgba(59,130,246,0.4)'
          }
        })
      )
    }),
    React.createElement('div', { style: { width: 1, height: 16, background: 'var(--border-default)', margin: '0 6px' } }),
    React.createElement(IconBtn, {
      onClick: () => setExpanded(prev => !prev),
      title: expanded ? 'Switch to compact view' : 'Switch to expanded view'
    }, expanded ? '\u2261' : '\u25A6'),
    React.createElement(IconBtn, {
      onClick: () => setShowDiagnostics(v => !v),
      title: 'Diagnostics (Ctrl+Shift+D)',
      active: showDiagnostics
    }, '\u2B50'),
    React.createElement(IconBtn, {
      onClick: () => setActivePanel(activePanel === 'providers' ? null : 'providers'),
      title: activePanel === 'providers' ? 'Close providers' : 'Open AI providers',
      active: activePanel === 'providers'
    }, '\u25C9'),
    React.createElement(IconBtn, {
      onClick: () => setActivePanel(activePanel === 'settings' ? null : 'settings'),
      title: activePanel === 'settings' ? 'Close settings' : 'Open settings',
      active: activePanel === 'settings'
    }, '\u2699')
  )
}

const WORKFLOW_STEPS = [
  { id: 'brief', label: 'Direction', icon: '\u270D' },
  { id: 'motion', label: 'Motion', icon: '\u25B6' },
  { id: 'timeline', label: 'Timeline', icon: '\u23F1' },
  { id: 'preview', label: 'Preview', icon: '\u25CB' },
  { id: 'execute', label: 'Execute', icon: '\u26A1' }
]

function WorkflowProgress({ activeTab, setActiveTab }) {
  const currentIdx = WORKFLOW_STEPS.findIndex(s => s.id === activeTab)

  return React.createElement('div', {
    style: {
      display: 'flex', alignItems: 'center', gap: 0,
      padding: '0 14px', height: 26,
      background: 'rgba(6,6,18,0.7)',
      borderBottom: '1px solid rgba(148,163,184,0.08)'
    }
  },
    WORKFLOW_STEPS.map((step, i) => {
      const isActive = i === currentIdx
      const isCompleted = i < currentIdx
      const isUpcoming = i > currentIdx

      return React.createElement(React.Fragment, { key: step.id },
        i > 0 && React.createElement('div', {
          style: {
            flex: 1, height: 2,
            background: isCompleted
              ? 'linear-gradient(90deg, rgba(59,130,246,0.5), rgba(124,58,237,0.5))'
              : 'rgba(148,163,184,0.08)',
            margin: '0 6px',
            borderRadius: 1,
            transition: 'all 0.3s ease'
          }
        }),
        React.createElement('button', {
          onClick: () => setActiveTab(step.id),
          style: {
            display: 'flex', alignItems: 'center', gap: 5,
            padding: '3px 10px', borderRadius: 6,
            border: 'none', cursor: 'pointer',
            fontFamily: 'inherit', fontSize: 10,
            background: isActive
              ? 'rgba(59,130,246,0.12)'
              : isCompleted
                ? 'rgba(34,197,94,0.08)'
                : 'transparent',
            color: isActive
              ? '#60a5fa'
              : isCompleted
                ? '#22c55e'
                : '#475569',
            fontWeight: isActive || isCompleted ? 600 : 400,
            transition: 'all 0.15s ease',
            whiteSpace: 'nowrap'
          },
          onMouseEnter: (e) => { if (!isActive && !isCompleted) { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.color = '#94a3b8' } },
          onMouseLeave: (e) => { if (!isActive && !isCompleted) { e.currentTarget.style.background = ''; e.currentTarget.style.color = '' } }
        },
          React.createElement('span', { style: { fontSize: 9 } },
            isCompleted ? '\u2713' : isActive ? '\u25B6' : step.icon
          ),
          step.label
        )
      )
    })
  )
}

import CinematicIntelligencePanel from '../creative/CinematicIntelligencePanel'

function MainContent({ activePanel, activeTab, expanded }) {
  const content = (() => {
    switch (activePanel) {
      case 'cinematic': return React.createElement(CinematicIntelligencePanel, { key: 'cinematic' })
      case 'providers': return React.createElement(ProviderView, null)
      case 'assets': return React.createElement(AssetView, null)
      case 'settings': return React.createElement(SettingsView, null)
      default: return React.createElement(WorkspaceTabContent, { activeTab, expanded })
    }
  })()
  return React.createElement('div', {
    style: { display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', minHeight: 0 }
  }, content)
}

function WorkspaceTabContent({ activeTab, expanded }) {
  const compact = !expanded
  switch (activeTab) {
    case 'brief': return React.createElement(BriefTab, { compact, key: 'brief' })
    case 'motion': return React.createElement(MotionTab, { compact, key: 'motion' })
    case 'timeline': return React.createElement(TimelineTab, { compact, key: 'timeline' })
    case 'preview': return React.createElement(PreviewTab, { compact, key: 'preview' })
    case 'execute': return React.createElement(ExecuteTab, { key: 'execute' })
    default: return null
  }
}

function BriefTab({ compact }) {
  const { state, actions } = usePlugin()
  const [localInput, setLocalInput] = useState('')
  const [showDirection, setShowDirection] = useState(false)
  const [isThinking, setIsThinking] = useState(false)
  const [thinkingStep, setThinkingStep] = useState(0)
  const thinkingInterval = useRef(null)

  const hasDirection = !!state.creativeDirection
  const hasScenes = state.chatScenes && state.chatScenes.length > 0
  const dir = state.creativeDirection || {}
  const chatScenes = state.chatScenes || []
  const reasoning = state.chatReasoning || []

  useEffect(() => {
    if (hasDirection || hasScenes) {
      setShowDirection(true)
      setIsThinking(false)
      if (thinkingInterval.current) {
        clearInterval(thinkingInterval.current)
        thinkingInterval.current = null
      }
    }
  }, [hasDirection, hasScenes])

  useEffect(() => {
    if (!state.streamActive && isThinking) {
      setIsThinking(false)
      if (thinkingInterval.current) {
        clearInterval(thinkingInterval.current)
        thinkingInterval.current = null
      }
    }
  }, [state.streamActive, isThinking])

  const THINKING_STATES = [
    'Analyzing mood and narrative context...',
    'Building cinematic story arc...',
    'Matching pacing to emotional rhythm...',
    'Generating camera language...',
    'Selecting typography direction...',
    'Finalizing creative direction...'
  ]

  const handleSend = useCallback(() => {
    const text = localInput.trim() || state.prompt.trim()
    if (!text) return
    setIsThinking(true)
    setShowDirection(false)
    setThinkingStep(0)
    if (window.__chatSend) window.__chatSend(text)
    actions.updatePrompt('')
    setLocalInput('')

    thinkingInterval.current = setInterval(() => {
      setThinkingStep(prev => {
        if (prev >= THINKING_STATES.length - 1) {
          clearInterval(thinkingInterval.current)
          thinkingInterval.current = null
          return 0
        }
        return prev + 1
      })
    }, 800)
  }, [localInput, state.prompt, actions])

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const CINEMATIC_SUGGESTIONS = [
    'Cinematic brand reveal with slow motion',
    'Product showcase with parallax depth',
    'Narrative opener with dramatic lighting',
    'Minimalist kinetic typography sequence'
  ]

  const aiTags = (() => {
    if (dir.mood) return [dir.mood, dir.pacing || 'Cinematic', dir.cameraLanguage?.split(' ')[0] || 'Smooth', dir.colorDirection?.split(' ')[0] || 'Premium']
    return ['Luxury', 'Minimal', 'Cinematic', 'Dark Contrast', 'Tech Brand']
  })()

  const storyboardScenes = chatScenes.length > 0
    ? chatScenes.map(s => ({ title: s.title, desc: `${s.camera || 'Cinematic'} \u00B7 ${s.motion || ''}` }))
    : [
        { title: 'Scene 1 — Atmosphere', desc: 'Establish mood with slow cinematic opening' },
        { title: 'Scene 2 — Reveal', desc: 'Product reveal with floating typography' },
        { title: 'Scene 3 — Impact', desc: 'Dynamic climax with motion energy' },
        { title: 'Scene 4 — Resolve', desc: 'Elegant close with brand imprint' }
      ]

  return React.createElement('div', {
    style: {
      display: 'flex', flex: 1, overflow: 'hidden', minHeight: 0,
      justifyContent: 'center',
      background: 'radial-gradient(ellipse at 30% 20%, rgba(59,130,246,0.03) 0%, transparent 50%)'
    }
  },
    React.createElement('div', {
      style: {
        display: 'flex', flex: 1, overflow: 'hidden', minHeight: 0,
        gap: 16, maxWidth: 1400, margin: '0 auto',
        padding: compact ? '10px 14px' : '18px 36px',
        flexDirection: compact ? 'column' : 'row'
      }
    },
      React.createElement('div', {
        style: {
          flex: compact ? 'none' : '0 0 60%',
          display: 'flex', flexDirection: 'column',
          overflow: 'hidden', minHeight: 0, minWidth: 0,
          gap: 12,
          ...(compact ? { maxHeight: '55vh', marginBottom: 10 } : {})
        }
      },
        React.createElement('div', {
          style: {
            flexShrink: 0,
            padding: '12px 18px',
            background: 'linear-gradient(135deg, rgba(22,22,56,0.5), rgba(12,12,34,0.5))',
            borderRadius: 10, border: '1px solid rgba(148,163,184,0.1)',
            display: 'flex', alignItems: 'center', gap: 12
          }
        },
          React.createElement('div', {
            style: {
              width: 10, height: 10, borderRadius: '50%',
              background: isThinking ? '#f59e0b' : '#22c55e',
              boxShadow: isThinking ? '0 0 12px rgba(245,158,11,0.5)' : '0 0 12px rgba(34,197,94,0.5)',
              animation: isThinking ? 'glowPulse 0.8s infinite' : 'none'
            }
          }),
          React.createElement('span', { style: { fontSize: 13, color: '#94a3b8', fontWeight: 500 } }, 'AI Creative Director'),
          React.createElement('span', { style: { fontSize: 11, color: '#475569' } }, isThinking ? '\u00B7 Thinking...' : '\u00B7 Ready'),
          React.createElement('div', { style: { flex: 1 } }),
          React.createElement('div', {
            style: { padding: '3px 10px', borderRadius: 4, background: 'rgba(59,130,246,0.1)', fontSize: 10, color: '#60a5fa', fontWeight: 500 }
          }, 'gpt-4o'),
          React.createElement('div', {
            style: { padding: '3px 10px', borderRadius: 4, background: 'rgba(34,211,238,0.08)', fontSize: 10, color: '#22d3ee', fontWeight: 500 }
          }, 'Cinematic v2')
        ),
        isThinking && React.createElement('div', {
          style: {
            flexShrink: 0,
            padding: '14px 18px',
            background: 'rgba(245,158,11,0.04)',
            borderRadius: 10,
            border: '1px solid rgba(245,158,11,0.15)',
            display: 'flex', alignItems: 'center', gap: 10,
            boxShadow: '0 0 20px rgba(245,158,11,0.04)'
          }
        },
          React.createElement('div', {
            style: {
              width: 16, height: 16, borderRadius: '50%',
              border: '2px solid rgba(245,158,11,0.25)',
              borderTopColor: '#f59e0b',
              animation: 'spin 0.6s linear infinite',
              flexShrink: 0,
              boxShadow: '0 0 12px rgba(245,158,11,0.15)'
            }
          }),
          React.createElement('span', { style: { fontSize: 11, color: '#f59e0b', fontWeight: 500 } },
            THINKING_STATES[thinkingStep]
          )
        ),
        showDirection && hasDirection && React.createElement('div', {
          style: {
            flexShrink: 0,
            padding: '18px 20px',
            background: 'linear-gradient(135deg, rgba(59,130,246,0.08), rgba(124,58,237,0.08))',
            borderRadius: 12,
            border: '1px solid rgba(59,130,246,0.2)',
            boxShadow: '0 0 32px rgba(59,130,246,0.08)',
            display: 'flex', flexDirection: 'column', gap: 12
          }
        },
          React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
            React.createElement('span', { style: { fontSize: 11, color: '#60a5fa', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.6 } }, 'AI Creative Direction'),
            React.createElement('div', { style: { flex: 1 } }),
            React.createElement('span', { style: { fontSize: 9, color: '#475569' } }, state.creativeDirection?._source === 'ai' ? 'ai-generated' : 'generated')
          ),
          React.createElement('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: 11 } },
            React.createElement(DirectionRow, { label: 'Mood', value: dir.mood || 'Premium Minimal' }),
            React.createElement(DirectionRow, { label: 'Narrative Arc', value: dir.narrativeArc || 'Reveal \u2192 Focus \u2192 Resolve' }),
            React.createElement(DirectionRow, { label: 'Camera Lang.', value: dir.cameraLanguage || 'Smooth Push-In' }),
            React.createElement(DirectionRow, { label: 'Typography', value: dir.typography || 'Floating Sans' }),
            React.createElement(DirectionRow, { label: 'Pacing', value: dir.pacing || 'Slow Cinematic' }),
            React.createElement(DirectionRow, { label: 'Color Direction', value: dir.colorDirection || 'Dark Neon Contrast' })
          ),
          React.createElement('div', { style: { height: 1, background: 'rgba(148,163,184,0.06)' } }),
          React.createElement('div', { style: { fontSize: 11, color: '#94a3b8', lineHeight: 1.6 } },
            dir.concept || 'A premium minimalist narrative using slow cinematic pacing with floating typography and smooth push-in camera movements.'
          ),
          React.createElement('div', { style: { display: 'flex', gap: 8 } },
            React.createElement('button', { style: actionChipStyle(true, true) }, '\u2713 Approve Direction'),
            React.createElement('button', { style: actionChipStyle(false, false) }, '\u21BB Regenerate')
          )
        ),
        showDirection && storyboardScenes.length > 0 && React.createElement('div', {
          style: {
            flexShrink: 0,
            display: 'flex', gap: 8, overflow: 'auto',
            padding: '4px 0'
          }
        },
          storyboardScenes.map((scene, i) =>
            React.createElement('div', {
              key: i,
              style: {
                flex: '0 0 140px', padding: '10px 12px',
                background: `linear-gradient(135deg, rgba(59,130,246,0.06), rgba(124,58,237,0.04))`,
                borderRadius: 8, border: '1px solid rgba(148,163,184,0.1)',
                display: 'flex', flexDirection: 'column', gap: 4,
                cursor: 'pointer', transition: 'all 0.15s ease'
              },
              onMouseEnter: (e) => { e.currentTarget.style.borderColor = 'rgba(59,130,246,0.25)'; e.currentTarget.style.background = 'rgba(59,130,246,0.08)' },
              onMouseLeave: (e) => { e.currentTarget.style.borderColor = ''; e.currentTarget.style.background = '' }
            },
              React.createElement('div', {
                style: {
                  width: '100%', height: 50, borderRadius: 4,
                  background: `linear-gradient(135deg, rgba(59,130,246,0.1), rgba(124,58,237,${0.05 + i * 0.03}))`,
                  marginBottom: 4,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 16
                }
              }, '\uD83C\uDFAC'),
              React.createElement('span', { style: { fontSize: 10, color: '#e2e8f0', fontWeight: 600 } }, scene.title),
              React.createElement('span', { style: { fontSize: 8, color: '#64748b', lineHeight: 1.3 } }, scene.desc)
            )
          )
        ),
        React.createElement('div', {
          style: {
            flex: 1, overflow: 'auto', minHeight: 0,
            padding: '8px 12px',
            background: 'rgba(12,12,34,0.25)',
            borderRadius: 10,
            border: '1px solid rgba(148,163,184,0.06)'
          }
        },
          React.createElement(AIChatWorkspace, { readOnly: true })
        ),
        React.createElement('div', {
          style: {
            flexShrink: 0,
            padding: '14px 18px',
            background: 'rgba(22,22,56,0.65)',
            backdropFilter: 'blur(16px)',
            borderRadius: 12,
            border: '1px solid rgba(148,163,184,0.12)',
            boxShadow: '0 4px 32px rgba(0,0,0,0.3)',
            margin: '0 2px 2px 2px'
          }
        },
          React.createElement('div', {
            style: { display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }
          },
            CINEMATIC_SUGGESTIONS.map(s => 
              React.createElement('button', {
                key: s,
                onClick: () => { actions.updatePrompt(s); setLocalInput(s) },
                style: {
                  padding: '5px 10px', borderRadius: 14,
                  border: '1px solid rgba(148,163,184,0.15)',
                  background: 'rgba(148,163,184,0.05)',
                  color: '#64748b', fontSize: 11, fontFamily: 'inherit',
                  cursor: 'pointer', whiteSpace: 'nowrap',
                  transition: 'all 0.12s ease'
                },
                onMouseEnter: (e) => { e.currentTarget.style.background = 'rgba(59,130,246,0.1)'; e.currentTarget.style.color = '#60a5fa'; e.currentTarget.style.borderColor = 'rgba(59,130,246,0.2)' },
                onMouseLeave: (e) => { e.currentTarget.style.background = ''; e.currentTarget.style.color = ''; e.currentTarget.style.borderColor = '' }
              }, s)
            )
          ),
          React.createElement('div', {
            style: {
              display: 'flex', gap: 12, alignItems: 'center'
            }
          },
            React.createElement('input', {
              type: 'text',
              placeholder: 'Describe your cinematic vision to the AI creative director...',
              value: localInput || state.prompt,
              onChange: (e) => {
                setLocalInput(e.target.value)
                actions.updatePrompt(e.target.value)
              },
              onKeyDown: handleKeyDown,
              style: {
                flex: 1, padding: '12px 16px', borderRadius: 8,
                border: '1px solid var(--border-default)',
                background: 'rgba(0,0,0,0.4)',
                color: '#e2e8f0', fontSize: 14, fontFamily: 'inherit',
                outline: 'none', minWidth: 0,
                transition: 'border-color 0.15s'
              },
              onFocus: (e) => { e.currentTarget.style.borderColor = 'rgba(59,130,246,0.4)' },
              onBlur: (e) => { e.currentTarget.style.borderColor = '' }
            }),
            React.createElement('button', {
              onClick: handleSend,
              disabled: !(localInput.trim() || state.prompt.trim()) || isThinking,
              style: {
                padding: '12px 28px', borderRadius: 8, border: 'none',
                cursor: (localInput.trim() || state.prompt.trim()) && !isThinking ? 'pointer' : 'default',
                fontSize: 13, fontWeight: 700, fontFamily: 'inherit',
                background: (localInput.trim() || state.prompt.trim()) && !isThinking
                  ? 'linear-gradient(135deg, #3b82f6, #7c3aed)'
                  : 'rgba(148,163,184,0.1)',
                color: (localInput.trim() || state.prompt.trim()) && !isThinking ? 'white' : '#475569',
                transition: 'all 0.2s ease',
                whiteSpace: 'nowrap',
                boxShadow: (localInput.trim() || state.prompt.trim()) && !isThinking
                  ? '0 0 24px rgba(59,130,246,0.3)'
                  : 'none',
                letterSpacing: 0.3
              },
              onMouseEnter: (e) => { if ((localInput.trim() || state.prompt.trim()) && !isThinking) { e.currentTarget.style.boxShadow = '0 0 36px rgba(59,130,246,0.45)'; e.currentTarget.style.transform = 'scale(1.02)' } },
              onMouseLeave: (e) => { if ((localInput.trim() || state.prompt.trim()) && !isThinking) { e.currentTarget.style.boxShadow = ''; e.currentTarget.style.transform = '' } }
            }, '\u2192 Generate Direction')
          )
        )
      ),
      React.createElement('div', {
        style: {
          flex: compact ? 'none' : '0 0 40%',
          display: 'flex', flexDirection: 'column',
          gap: 12, overflow: 'auto', minHeight: 0, minWidth: 0
        }
      },
        React.createElement('div', {
          style: {
            padding: '10px 14px',
            background: 'linear-gradient(135deg, rgba(22,22,56,0.45), rgba(12,12,34,0.45))',
            borderRadius: 10, border: '1px solid rgba(148,163,184,0.1)',
            display: 'flex', alignItems: 'center', gap: 10,
            flexShrink: 0
          }
        },
          React.createElement('span', { style: { fontSize: 11, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 500 } }, 'Creative Direction'),
          React.createElement('div', { style: { flex: 1 } }),
          React.createElement('span', { style: { fontSize: 10, color: '#475569' } }, 'References \u00B7 Mood')
        ),
        React.createElement('div', {
          style: {
            padding: '12px 14px',
            background: 'rgba(22,22,56,0.35)',
            borderRadius: 10, border: '1px solid rgba(148,163,184,0.06)',
            display: 'flex', flexDirection: 'column', gap: 10
          }
        },
          React.createElement('div', { style: { fontSize: 11, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 500 } }, 'AI Detected Mood'),
          React.createElement('div', { style: { display: 'flex', gap: 5, flexWrap: 'wrap' } },
            aiTags.slice(0, 5).map(tag =>
              React.createElement('span', {
                key: tag,
                style: {
                  padding: '4px 10px', borderRadius: 12,
                  background: 'rgba(59,130,246,0.08)',
                  border: '1px solid rgba(59,130,246,0.12)',
                  fontSize: 10, color: '#60a5fa'
                }
              }, tag)
            )
          )
        ),
        React.createElement(ReferenceBoardPanel, { compact }),
        React.createElement(StyleControlCenter, null)
      )
    )
  )
}

function DirectionRow({ label, value }) {
  return React.createElement('div', { style: { display: 'flex', gap: 6, padding: '3px 0' } },
    React.createElement('span', { style: { color: '#64748b', width: 90, flexShrink: 0, fontSize: 11 } }, label),
    React.createElement('span', { style: { color: '#e2e8f0', fontWeight: 500, fontSize: 11 } }, value)
  )
}

function actionChipStyle(primary, active) {
  return {
    padding: '6px 14px', borderRadius: 14,
    border: active ? '1px solid rgba(59,130,246,0.3)' : '1px solid rgba(148,163,184,0.15)',
    cursor: 'pointer', fontSize: 11, fontWeight: 600, fontFamily: 'inherit',
    background: primary ? 'linear-gradient(135deg, #3b82f6, #7c3aed)' : 'rgba(148,163,184,0.05)',
    color: primary ? 'white' : '#94a3b8',
    transition: 'all 0.15s ease',
    letterSpacing: 0.2
  }
}

function MotionTab({ compact }) {
  const scenes = useWorkflowStore(s => s.scenes)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [selectedSceneIdx, setSelectedSceneIdx] = useState(0)
  const [motionApproved, setMotionApproved] = useState(false)

  const MOCK_SCENES = [
    { id: 1, title: 'Opening Reveal', duration: 2.5, camera: 'Slow cinematic zoom', typography: 'Floating fade-in', transition: 'Dramatic fade reveal', pacing: 'Slow - atmospheric build', movement: 'Gentle push inward, 0.5x ease', aiReason: 'Smooth ease-in-out selected to support cinematic reveal pacing and establish premium first impression.' },
    { id: 2, title: 'Product Showcase', duration: 3.0, camera: 'Parallax pan across layers', typography: 'Minimal overlay, staggered', transition: 'Smooth crossfade', pacing: 'Medium - balanced flow', movement: 'Multi-layer parallax, depth separation', aiReason: 'Crossfade maintains narrative continuity while parallax depth creates sophisticated product presence.' },
    { id: 3, title: 'Feature Highlight', duration: 2.0, camera: 'Dutch angle tilt', typography: 'Kinetic scale reveal', transition: 'Light leak wipe', pacing: 'Fast - energetic burst', movement: 'Quick zoom with rotation, 1.2x ease', aiReason: 'Fast pacing with light leak transitions injects energy exactly at the narrative climax point.' },
    { id: 4, title: 'Closing Statement', duration: 3.5, camera: 'Slow pull-out', typography: 'Center hero, elegant fade', transition: 'Dramatic fade to black', pacing: 'Slow - cinematic resolution', movement: 'Gentle pull-out with subtle float', aiReason: 'Slow pull-out creates emotional weight for resolution, giving audience time to absorb the message.' }
  ]

  const displayScenes = scenes.length > 0 ? scenes : MOCK_SCENES

  const MOTION_ENERGY = [
    { label: 'Scene 1', value: 0.3 },
    { label: 'Scene 2', value: 0.6 },
    { label: 'Scene 3', value: 0.9 },
    { label: 'Scene 4', value: 0.2 }
  ]

  const LIVE_MOTION_BLOCKS = [
    { label: 'Typography', height: 30, color: '#3b82f6' },
    { label: 'Camera', height: 20, color: '#8b5cf6' },
    { label: 'Effects', height: 45, color: '#22d3ee' }
  ]

  return React.createElement('div', {
    style: {
      display: 'flex', flex: 1, overflow: 'hidden', minHeight: 0,
      gap: 10, padding: compact ? '8px 10px' : '12px 18px',
      flexDirection: 'column',
      background: 'radial-gradient(ellipse at 70% 30%, rgba(139,92,246,0.03) 0%, transparent 50%)'
    }
  },
    React.createElement('div', {
      style: {
        flexShrink: 0,
        display: 'flex', alignItems: 'center', gap: 10,
        padding: '8px 12px',
        background: 'linear-gradient(135deg, rgba(22,22,56,0.45), rgba(12,12,34,0.45))',
        borderRadius: 10, border: '1px solid rgba(148,163,184,0.1)'
      }
    },
      React.createElement('span', { style: { fontSize: 11, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 600 } }, 'AI Motion Planning'),
      React.createElement('div', {
        style: { width: 5, height: 5, borderRadius: '50%', background: motionApproved ? '#22c55e' : '#22d3ee', boxShadow: motionApproved ? '0 0 8px rgba(34,197,94,0.4)' : '0 0 8px rgba(34,211,238,0.4)' }
      }),
      React.createElement('span', { style: { fontSize: 10, color: '#475569' } }, `${displayScenes.length} scenes`),
      React.createElement('div', { style: { flex: 1 } }),
      React.createElement('button', {
        onClick: () => setMotionApproved(v => !v),
        style: {
          padding: '5px 12px', borderRadius: 6, border: 'none',
          background: motionApproved ? 'rgba(34,197,94,0.15)' : 'rgba(59,130,246,0.12)',
          color: motionApproved ? '#22c55e' : '#60a5fa',
          cursor: 'pointer', fontSize: 11, fontWeight: 600, fontFamily: 'inherit',
          transition: 'all 0.15s ease'
        }
      }, motionApproved ? '\u2713 Motion Approved' : '\u2713 Approve Motion'),
      React.createElement('button', {
        onClick: () => setShowAdvanced(v => !v),
        style: {
          padding: '5px 10px', borderRadius: 6,
          border: '1px solid var(--border-default)',
          background: showAdvanced ? 'rgba(59,130,246,0.08)' : 'transparent',
          color: showAdvanced ? '#60a5fa' : '#475569',
          cursor: 'pointer', fontSize: 10, fontFamily: 'inherit', fontWeight: 500
        }
      }, showAdvanced ? '\u25B2 Hide Advanced' : '\u2699 Advanced'),
      React.createElement('button', {
        style: {
          padding: '5px 12px', borderRadius: 6, border: 'none',
          background: 'linear-gradient(135deg, #3b82f6, #7c3aed)',
          color: 'white', cursor: 'pointer', fontSize: 10, fontWeight: 600, fontFamily: 'inherit'
        }
      }, '\u21BB Regenerate Motion')
    ),
    React.createElement('div', {
      style: {
        display: 'flex', gap: 10, flex: 1, overflow: 'hidden', minHeight: 0
      }
    },
      React.createElement('div', {
        style: {
          flex: compact ? '1' : '0 0 65%',
          display: 'flex', flexDirection: 'column', gap: 10,
          overflow: 'hidden', minHeight: 0
        }
      },
        React.createElement('div', {
          style: {
            display: 'flex', gap: 10, flex: 1, overflow: 'hidden', minHeight: 0
          }
        },
          React.createElement('div', {
            style: {
              flex: 1, overflow: 'auto', minHeight: 0,
              display: 'grid',
              gridTemplateColumns: compact ? '1fr' : 'repeat(auto-fill, minmax(300px, 1fr))',
              gap: 10,
              alignContent: 'start'
            }
          },
            displayScenes.map((scene, i) => {
              const isSelected = selectedSceneIdx === i
              return React.createElement('div', {
                key: scene.id || i,
                onClick: () => setSelectedSceneIdx(i),
                style: {
                  padding: '14px 16px',
                  background: isSelected
                    ? 'linear-gradient(135deg, rgba(59,130,246,0.08), rgba(124,58,237,0.05))'
                    : 'linear-gradient(135deg, rgba(22,22,56,0.5), rgba(12,12,34,0.5))',
                  borderRadius: 10,
                  border: isSelected ? '1px solid rgba(59,130,246,0.25)' : '1px solid rgba(148,163,184,0.1)',
                  display: 'flex', flexDirection: 'column', gap: 8,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                },
                onMouseEnter: (e) => { if (!isSelected) { e.currentTarget.style.borderColor = 'rgba(59,130,246,0.15)'; e.currentTarget.style.background = 'rgba(22,22,56,0.65)' } },
                onMouseLeave: (e) => { if (!isSelected) { e.currentTarget.style.borderColor = ''; e.currentTarget.style.background = '' } }
              },
                React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
                  React.createElement('div', {
                    style: {
                      width: 24, height: 24, borderRadius: 8,
                      background: 'linear-gradient(135deg, #3b82f6, #7c3aed)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 11, fontWeight: 700, color: 'white', flexShrink: 0
                    }
                  }, String(i + 1)),
                  React.createElement('span', { style: { fontSize: 13, color: '#e2e8f0', fontWeight: 600 } }, scene.title || `Scene ${i + 1}`),
                  React.createElement('div', { style: { flex: 1 } }),
                  React.createElement('span', { style: { fontSize: 11, color: '#22d3ee', fontWeight: 600 } }, `${scene.duration || 2.0}s`)
                ),
                React.createElement('div', { style: { height: 1, background: 'rgba(148,163,184,0.06)' } }),
                React.createElement(SceneMotionRow, { label: 'Camera', value: scene.camera || 'Cinematic zoom' }),
                React.createElement(SceneMotionRow, { label: 'Movement', value: scene.movement || 'Smooth ease-in-out' }),
                React.createElement(SceneMotionRow, { label: 'Transition', value: scene.transition || 'Crossfade' }),
                React.createElement(SceneMotionRow, { label: 'Pacing', value: scene.pacing || 'Balanced' })
              )
            })
          ),
          React.createElement('div', {
            style: {
              width: compact ? '100%' : 140, flexShrink: 0,
              display: 'flex', flexDirection: 'column', gap: 6,
              overflow: 'hidden'
            }
          },
            React.createElement('div', {
              style: {
                padding: '8px 10px',
                background: 'rgba(12,12,34,0.3)',
                borderRadius: 8, border: '1px solid rgba(148,163,184,0.06)',
                display: 'flex', flexDirection: 'column', gap: 6,
                alignItems: 'center'
              }
            },
              React.createElement('div', { style: { fontSize: 8, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.4 } }, 'Live Motion'),
              React.createElement('div', {
                style: {
                  width: '100%', height: 120, borderRadius: 6,
                  background: 'rgba(0,0,0,0.25)',
                  position: 'relative', overflow: 'hidden'
                }
              },
                React.createElement('div', {
                  style: {
                    position: 'absolute', bottom: '20%', left: '15%',
                    width: 30, height: 18, borderRadius: 3,
                    background: 'rgba(59,130,246,0.3)', border: '1px solid rgba(59,130,246,0.15)',
                    animation: 'cinematicBreathing 3s ease-in-out infinite'
                  }
                }),
                React.createElement('div', {
                  style: {
                    position: 'absolute', top: '25%', left: '50%',
                    width: 20, height: 14, borderRadius: 3,
                    background: 'rgba(139,92,246,0.25)', border: '1px solid rgba(139,92,246,0.15)',
                    animation: 'cinematicBreathing 2.5s ease-in-out infinite'
                  }
                }),
                React.createElement('div', {
                  style: {
                    position: 'absolute', bottom: '35%', right: '15%',
                    width: 25, height: 16, borderRadius: 3,
                    background: 'rgba(34,211,238,0.25)', border: '1px solid rgba(34,211,238,0.15)',
                    animation: 'cinematicBreathing 3.5s ease-in-out infinite'
                  }
                })
              )
            ),
            React.createElement('div', {
              style: {
                padding: '8px 10px',
                background: 'rgba(22,22,56,0.3)',
                borderRadius: 8, border: '1px solid rgba(148,163,184,0.06)'
              }
            },
              React.createElement('div', { style: { fontSize: 8, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 4 } }, 'Motion Energy'),
              React.createElement('div', { style: { display: 'flex', gap: 2, height: 24, alignItems: 'flex-end' } },
                MOTION_ENERGY.map((e, i) =>
                  React.createElement('div', {
                    key: i,
                    style: {
                      flex: 1, height: `${e.value * 100}%`,
                      background: `linear-gradient(to top, rgba(59,130,246,0.3), rgba(124,58,237,${0.3 + e.value * 0.5}))`,
                      borderRadius: '2px 2px 0 0',
                      transition: 'height 0.3s ease',
                      border: i === selectedSceneIdx ? '1px solid rgba(59,130,246,0.3)' : '1px solid rgba(148,163,184,0.06)'
                    }
                  })
                )
              ),
              React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', marginTop: 3, fontSize: 8, color: '#475569' } },
                React.createElement('span', null, 'Open'),
                React.createElement('span', null, 'Build'),
                React.createElement('span', null, 'Climax'),
                React.createElement('span', null, 'Resolve')
              )
            )
          )
        ),
        React.createElement('div', {
          style: {
            flexShrink: 0,
            display: 'flex', gap: 8
          }
        },
          React.createElement('button', { style: { ...actionBtnStyle(true), flex: 1 } }, '\u21BB Regenerate Motion'),
          React.createElement('button', { style: actionBtnStyle(false) }, '\u2699 Fine-Tune'),
          React.createElement('button', { style: actionBtnStyle(false) }, '\u25B6 Preview Sequence')
        )
      ),
      React.createElement('div', {
        style: {
          flex: compact ? 'none' : '0 0 35%',
          display: 'flex', flexDirection: 'column', gap: 10,
          overflow: 'auto', minHeight: 0, minWidth: 0
        }
      },
        displayScenes[selectedSceneIdx] && React.createElement('div', {
          style: {
            padding: '14px 16px',
            background: 'linear-gradient(135deg, rgba(59,130,246,0.06), rgba(124,58,237,0.04))',
            borderRadius: 10, border: '1px solid rgba(59,130,246,0.12)'
          }
        },
          React.createElement('div', { style: { fontSize: 10, color: '#60a5fa', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6, fontWeight: 600 } }, 'AI Motion Reasoning'),
          React.createElement('div', { style: { fontSize: 11, color: '#94a3b8', lineHeight: 1.6 } },
            React.createElement('span', { style: { color: '#60a5fa', fontWeight: 500 } }, 'Analysis: '),
            displayScenes[selectedSceneIdx].aiReason || 'This motion profile was selected based on cinematic best practices and narrative context analysis.'
          )
        ),
        React.createElement('div', {
          style: {
            padding: '12px 14px',
            background: 'rgba(22,22,56,0.3)',
            borderRadius: 10, border: '1px solid rgba(148,163,184,0.06)'
          }
        },
          React.createElement('div', { style: { fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6, fontWeight: 500 } }, 'Camera Path'),
          React.createElement('div', {
            style: {
              height: 80, borderRadius: 6,
              background: 'rgba(0,0,0,0.35)',
              position: 'relative', overflow: 'hidden'
            }
          },
            React.createElement('div', {
              style: {
                position: 'absolute', top: '50%', left: '8%', right: '8%',
                height: 2, background: 'linear-gradient(90deg, #3b82f6, #8b5cf6, #22d3ee, #f59e0b)',
                borderRadius: 1, top: '35%',
                transform: 'translateY(-50%)',
                opacity: 0.7,
                boxShadow: '0 0 6px rgba(59,130,246,0.2)'
              }
            }),
            React.createElement('div', {
              style: {
                position: 'absolute', top: '50%', left: '8%', right: '8%',
                height: 1, background: 'rgba(148,163,184,0.12)',
                borderRadius: 1, top: '65%',
                transform: 'translateY(-50%)'
              }
            }),
            React.createElement('div', {
              style: {
                position: 'absolute', width: 8, height: 8, borderRadius: '50%',
                background: '#60a5fa', left: `${18 + selectedSceneIdx * 20}%`, top: `${30 + (selectedSceneIdx % 2 === 0 ? 0 : 20)}%`,
                transform: 'translate(-50%, -50%)',
                boxShadow: '0 0 12px rgba(96,165,250,0.6)',
                transition: 'all 0.3s ease',
                border: '2px solid rgba(255,255,255,0.15)'
              }
            }),
            React.createElement('div', {
              style: {
                position: 'absolute', width: 3, height: 3, borderRadius: '50%',
                background: '#22d3ee', left: `${8 + (selectedSceneIdx + 1) * 20}%`,
                top: `${25 + (selectedSceneIdx % 2 === 0 ? 15 : 0)}%`,
                transform: 'translate(-50%, -50%)',
                boxShadow: '0 0 8px rgba(34,211,238,0.4)',
                animation: 'glowPulse 1.5s ease-in-out infinite'
              }
            })
          )
        ),
        React.createElement('div', {
          style: {
            padding: '12px 14px',
            background: 'rgba(22,22,56,0.3)',
            borderRadius: 10, border: '1px solid rgba(148,163,184,0.06)'
          }
        },
          React.createElement('div', { style: { fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6, fontWeight: 500 } }, 'Typography'),
          React.createElement('span', { style: { fontSize: 12, color: '#94a3b8', lineHeight: 1.6, fontWeight: 400 } },
            displayScenes[selectedSceneIdx]?.typography || 'Floating reveal'
          )
        )
      )
    ),
    showAdvanced && React.createElement('div', {
      style: {
        flexShrink: 0, maxHeight: compact ? 200 : 260,
        overflow: 'auto',
        padding: '10px 12px',
        background: 'rgba(12,12,34,0.35)',
        borderRadius: 10, border: '1px solid rgba(148,163,184,0.06)'
      }
    },
      React.createElement('div', { style: { fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8, fontWeight: 500 } }, 'Advanced Controls'),
      React.createElement('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: 11 } },
        ['Motion Intensity', 'Camera Speed', 'Typography Scale', 'Transition Duration'].map(label =>
          React.createElement('div', { key: label, style: { display: 'flex', flexDirection: 'column', gap: 3 } },
            React.createElement('span', { style: { color: '#64748b', fontSize: 10 } }, label),
            React.createElement('input', {
              type: 'range', min: 0, max: 100, defaultValue: 50,
              style: { width: '100%', accentColor: '#3b82f6', height: 4 }
            })
          )
        )
      )
    )
  )
}

function SceneMotionRow({ label, value }) {
  return React.createElement('div', { style: { display: 'flex', gap: 8, alignItems: 'baseline' } },
    React.createElement('span', { style: { fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.4, flexShrink: 0, width: 68, fontWeight: 500 } }, label),
    React.createElement('span', { style: { fontSize: 11, color: '#94a3b8', lineHeight: 1.5 } }, value)
  )
}

function TimelineTab({ compact }) {
  const { state } = usePlugin()
  const [selectedScene, setSelectedScene] = useState(0)
  const scenes = useWorkflowStore(s => s.scenes)

  const MOCK_SEQUENCE = [
    { id: 1, title: 'Opening Reveal', duration: 2.5, start: 0, end: 2.5, transition: 'Crossfade', type: 'Atmospheric', emotion: 'Calm' },
    { id: 2, title: 'Product Showcase', duration: 3.0, start: 2.5, end: 5.5, transition: 'Smooth pan', type: 'Narrative', emotion: 'Engaged' },
    { id: 3, title: 'Feature Highlight', duration: 2.0, start: 5.5, end: 7.5, transition: 'Light leak wipe', type: 'Dynamic', emotion: 'Excitement' },
    { id: 4, title: 'Closing Statement', duration: 3.5, start: 7.5, end: 11.0, transition: 'Fade to black', type: 'Resolution', emotion: 'Reflection' }
  ]

  const sequence = scenes.length > 0 ? scenes : MOCK_SEQUENCE
  const totalDur = sequence.reduce((s, sc) => s + (sc.duration || 2), 0)

  const chatReasoning = state.chatReasoning || []
  const motionPlan = state.motionPlan || {}

  const rhythmPoints = (motionPlan.energy && motionPlan.energy.length > 0)
    ? motionPlan.energy.map(e => ({ value: e.value, label: e.label }))
    : [
        { value: 0.2, label: 'Atmospheric' },
        { value: 0.5, label: 'Building' },
        { value: 0.9, label: 'Climax' },
        { value: 0.3, label: 'Resolution' }
      ]

  const aiReasoning = chatReasoning.length > 0
    ? chatReasoning
    : [
        'Longer opening scene creates atmospheric setup and establishes visual language.',
        'Medium-duration narrative section allows audience to absorb product details.',
        'Fast-paced climax scene with dynamic transitions maintains momentum and energy.',
        'Extended closing provides emotional resolution and brand imprint time.'
      ]

  const EMOTIONAL_COLORS = ['#3b82f6', '#8b5cf6', '#22d3ee', '#f59e0b']

  return React.createElement('div', {
    style: {
      display: 'flex', flex: 1, overflow: 'hidden', minHeight: 0,
      gap: 10, padding: compact ? '8px 10px' : '12px 18px',
      flexDirection: compact ? 'column' : 'row',
      background: 'radial-gradient(ellipse at 50% 20%, rgba(59,130,246,0.03) 0%, transparent 50%)'
    }
  },
    React.createElement('div', {
      style: {
        flex: compact ? 'none' : '0 0 60%',
        display: 'flex', flexDirection: 'column', gap: 10,
        overflow: 'hidden', minHeight: 0
      }
    },
      React.createElement('div', {
        style: {
          flexShrink: 0,
          padding: '10px 14px',
          background: 'linear-gradient(135deg, rgba(22,22,56,0.45), rgba(12,12,34,0.45))',
          borderRadius: 10, border: '1px solid rgba(148,163,184,0.1)',
          display: 'flex', alignItems: 'center', gap: 10
        }
      },
        React.createElement('span', { style: { fontSize: 11, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 600 } }, 'Cinematic Sequence'),
        React.createElement('span', { style: { fontSize: 11, color: '#22d3ee', fontWeight: 600 } }, `${totalDur.toFixed(1)}s total`),
        React.createElement('div', { style: { flex: 1 } }),
        React.createElement('span', { style: { fontSize: 10, color: '#475569' } }, `${sequence.length} scenes`)
      ),
      React.createElement('div', {
        style: {
          flex: 1, overflow: 'auto', minHeight: 0,
          display: 'flex', flexDirection: 'column', gap: 8
        }
      },
        React.createElement('div', {
          style: {
            padding: '10px 12px',
            background: 'rgba(12,12,34,0.25)',
            borderRadius: 10, border: '1px solid rgba(148,163,184,0.06)'
          }
        },
          React.createElement('div', { style: { fontSize: 9, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6, fontWeight: 500 } }, 'Timeline Bars'),
          React.createElement('div', {
            style: {
              display: 'flex', justifyContent: 'space-between',
              fontSize: 8, color: '#475569',
              marginBottom: 6, padding: '0 2px'
            }
          },
            sequence.map((sc, i) =>
              React.createElement('span', {
                key: i,
                style: { textAlign: 'center', flex: `${(sc.duration || 2) / totalDur * 100}` }
              }, `${sc.start || 0}s`)
            )
          ),
          React.createElement('div', {
            style: { display: 'flex', gap: 3, height: 28 }
          },
            sequence.map((sc, i) => {
              const w = (sc.duration || 2) / totalDur * 100
              return React.createElement('div', {
                key: i,
                onClick: () => setSelectedScene(i),
                style: {
                  flex: `${w}`,
                  background: `linear-gradient(135deg, ${EMOTIONAL_COLORS[i % 4]}, ${EMOTIONAL_COLORS[(i + 1) % 4]})`,
                  borderRadius: 6, opacity: selectedScene === i ? 1 : 0.7,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  display: 'flex', alignItems: 'center',
                  justifyContent: 'center', minWidth: 24,
                  border: selectedScene === i ? '1px solid rgba(255,255,255,0.25)' : '1px solid transparent',
                  boxShadow: selectedScene === i ? `0 0 16px ${EMOTIONAL_COLORS[i % 4]}40` : 'none'
                },
                onMouseEnter: (e) => { e.currentTarget.style.opacity = '1' },
                onMouseLeave: (e) => { e.currentTarget.style.opacity = selectedScene === i ? '1' : '0.7' }
              },
                React.createElement('span', { style: { fontSize: 8, color: 'white', fontWeight: 600, opacity: 0.9 } }, `${sc.duration || 2}s`)
              )
            })
          ),
          React.createElement('div', {
            style: {
              display: 'flex', justifyContent: 'space-between',
              fontSize: 8, color: '#475569',
              marginTop: 4, padding: '0 2px'
            }
          },
            React.createElement('span', null, '0s'),
            React.createElement('span', null, `${totalDur.toFixed(1)}s`)
          )
        ),
        React.createElement('div', {
          style: {
            padding: '10px 14px',
            background: 'linear-gradient(180deg, rgba(12,12,34,0.25) 0%, rgba(22,22,56,0.3) 100%)',
            borderRadius: 10, border: '1px solid rgba(148,163,184,0.06)'
          }
        },
          React.createElement('div', { style: { fontSize: 9, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8, fontWeight: 500 } }, 'Emotional Rhythm'),
          React.createElement('div', { style: { display: 'flex', gap: 3, height: 40, alignItems: 'flex-end', position: 'relative' } },
            rhythmPoints.map((pt, i) => {
              const isSel = selectedScene === i
              return React.createElement('div', {
                key: i, style: { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }
              },
                React.createElement('div', {
                  style: {
                    width: '100%', height: `${pt.value * 100}%`,
                    background: `linear-gradient(to top, ${EMOTIONAL_COLORS[i % 4]}, ${EMOTIONAL_COLORS[(i + 1) % 4]})`,
                    borderRadius: '3px 3px 0 0',
                    opacity: isSel ? 1 : 0.5,
                    transition: 'all 0.2s ease',
                    border: isSel ? '1px solid rgba(255,255,255,0.2)' : '1px solid transparent',
                    minHeight: 4,
                    boxShadow: isSel ? `0 0 16px ${EMOTIONAL_COLORS[i % 4]}30` : 'none'
                  }
                }),
                React.createElement('span', { style: { fontSize: 7, color: '#475569', whiteSpace: 'nowrap' } }, pt.label)
              )
            })
          ),
          React.createElement('div', {
            style: {
              marginTop: 8, height: 2,
              background: 'linear-gradient(90deg, #3b82f6, #8b5cf6, #22d3ee, #f59e0b)',
              borderRadius: 1, opacity: 0.3
            }
          })
        ),
        sequence.map((sc, i) => {
          const isSelected = selectedScene === i
          return React.createElement('div', {
            key: i,
            onClick: () => setSelectedScene(i),
            style: {
              padding: '10px 12px',
              background: isSelected ? 'rgba(59,130,246,0.06)' : 'rgba(22,22,56,0.4)',
              borderRadius: 8,
              border: isSelected ? '1px solid rgba(59,130,246,0.2)' : '1px solid var(--border-default)',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              display: 'flex', alignItems: 'center', gap: 10
            },
            onMouseEnter: (e) => { if (!isSelected) { e.currentTarget.style.background = 'rgba(148,163,184,0.04)' } },
            onMouseLeave: (e) => { if (!isSelected) { e.currentTarget.style.background = '' } }
          },
            React.createElement('div', {
              style: {
                width: 4, height: 28, borderRadius: 2,
                background: EMOTIONAL_COLORS[i % 4], flexShrink: 0,
                boxShadow: isSelected ? `0 0 10px ${EMOTIONAL_COLORS[i % 4]}40` : 'none'
              }
            }),
            React.createElement('div', { style: { flex: 1, display: 'flex', flexDirection: 'column', gap: 3 } },
              React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
                React.createElement('span', { style: { fontSize: 12, color: '#e2e8f0', fontWeight: 500 } }, sc.title || `Scene ${i + 1}`),
                React.createElement('span', { style: { fontSize: 9, color: '#475569' } }, sc.type || 'Standard')
              ),
              React.createElement('span', { style: { fontSize: 9, color: '#64748b' } },
                `\u2192 ${sc.transition || 'Crossfade'} \u00B7 ${sc.duration || 2}s \u00B7 ${sc.emotion || 'Neutral'}`
              )
            ),
            React.createElement('div', {
              style: {
                fontSize: 10, color: '#22d3ee',
                fontWeight: 600
              }
            }, `+${((sc.start || 0) + (sc.duration || 2)).toFixed(1)}s`)
          )
        })
      ),
      React.createElement('div', {
        style: {
          flexShrink: 0,
          display: 'flex', gap: 8
        }
      },
        React.createElement('button', { style: { ...actionBtnStyle(true), flex: 1 } }, '\u21BB Regenerate Pacing'),
        React.createElement('button', { style: actionBtnStyle(false) }, '\u2699 Fine-Tune'),
        React.createElement('button', { style: actionBtnStyle(false) }, '\u25B6 Preview Sequence')
      )
    ),
    React.createElement('div', {
      style: {
        flex: compact ? 'none' : '0 0 40%',
        display: 'flex', flexDirection: 'column', gap: 10,
        overflow: 'auto', minHeight: 0, minWidth: 0
      }
    },
      React.createElement(CompactSection, { title: 'Pacing Analysis' },
        React.createElement('div', { style: { fontSize: 11, color: '#94a3b8', lineHeight: 1.6 } },
          React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', marginBottom: 3 } },
            React.createElement('span', { style: { color: '#64748b' } }, 'Total Duration'),
            React.createElement('span', { style: { color: '#e2e8f0', fontWeight: 600 } }, `${totalDur.toFixed(1)}s`)
          ),
          React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', marginBottom: 3 } },
            React.createElement('span', { style: { color: '#64748b' } }, 'Scenes'),
            React.createElement('span', { style: { color: '#e2e8f0', fontWeight: 500 } }, `${sequence.length}`)
          ),
          React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', marginBottom: 2 } },
            React.createElement('span', { style: { color: '#64748b' } }, 'Avg Scene'),
            React.createElement('span', { style: { color: '#e2e8f0', fontWeight: 500 } }, `${(totalDur / Math.max(1, sequence.length)).toFixed(1)}s`)
          ),
          React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between' } },
            React.createElement('span', { style: { color: '#64748b' } }, 'Pacing Profile'),
            React.createElement('span', { style: { color: '#22d3ee', fontWeight: 500 } }, 'Dynamic Narrative Arc')
          )
        )
      ),
      React.createElement(CompactSection, { title: 'AI Pacing Reasoning' },
        React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
          aiReasoning.map((reason, i) =>
            React.createElement('div', {
              key: i, style: {
                display: 'flex', gap: 8, fontSize: 11, color: '#94a3b8', lineHeight: 1.5,
                padding: '6px 8px', borderRadius: 6,
                background: selectedScene === i ? 'rgba(59,130,246,0.05)' : 'transparent'
              }
            },
              React.createElement('span', { style: { color: '#475569', flexShrink: 0, fontWeight: 500, fontSize: 11 } }, `S${i + 1}`),
              reason
            )
          )
        )
      ),
      React.createElement(CompactSection, { title: 'Transition Map' },
        React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
          sequence.slice(0, -1).map((sc, i) => {
            const tColors = ['#3b82f6', '#8b5cf6', '#22d3ee', '#f59e0b']
            return React.createElement('div', {
              key: i,
              style: {
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '6px 0',
                transition: 'all 0.15s ease'
              },
              onMouseEnter: (e) => { e.currentTarget.style.background = 'rgba(148,163,184,0.03)'; e.currentTarget.style.borderRadius = '4px' },
              onMouseLeave: (e) => { e.currentTarget.style.background = '' }
            },
              React.createElement('div', {
                style: {
                  width: 10, height: 10, borderRadius: '50%',
                  background: tColors[i % 4],
                  flexShrink: 0,
                  boxShadow: `0 0 10px ${tColors[i % 4]}50`,
                  border: '2px solid rgba(255,255,255,0.08)'
                }
              }),
              React.createElement('span', { style: { fontSize: 10, color: '#64748b', flexShrink: 0, fontWeight: 500 } },
                `Scene ${i + 1}`
              ),
              React.createElement('div', { style: { flex: 1, height: 2, background: 'rgba(148,163,184,0.08)', borderRadius: 1, position: 'relative' } },
                React.createElement('span', {
                  style: {
                    position: 'absolute', left: '50%', top: '50%',
                    transform: 'translate(-50%, -50%)',
                    fontSize: 9, color: '#22d3ee', fontWeight: 500,
                    background: 'rgba(12,12,34,0.9)',
                    padding: '0 6px', whiteSpace: 'nowrap'
                  }
                }, sc.transition || 'Crossfade')
              ),
              React.createElement('span', { style: { fontSize: 10, color: '#64748b', flexShrink: 0, fontWeight: 500 } },
                `Scene ${i + 2}`
              ),
              React.createElement('div', {
                style: {
                  width: 10, height: 10, borderRadius: '50%',
                  background: tColors[(i + 1) % 4],
                  flexShrink: 0,
                  boxShadow: `0 0 10px ${tColors[(i + 1) % 4]}50`,
                  border: '2px solid rgba(255,255,255,0.08)'
                }
              })
            )
          })
        )
      ),
      React.createElement(CompactSection, { title: 'Cinematic Rhythm' },
        React.createElement('div', { style: { fontSize: 11, color: '#94a3b8', lineHeight: 1.7 } },
          'The sequence follows a natural narrative arc: atmospheric opening, narrative build, dynamic climax, elegant resolution. Transitions are choreographed to maintain momentum while providing breathing room between scenes.'
        )
      ),
      React.createElement('div', {
        style: { display: 'flex', gap: 6 }
      },
        React.createElement('button', { style: { ...actionBtnStyle(true), flex: 1 } }, 'Approve Sequence'),
        React.createElement('button', { style: actionBtnStyle(false) }, 'Refine')
      )
    )
  )
}

function TimelineRulerPlaceholder() { return null }

function PreviewTab({ compact }) {
  const [previewReady, setPreviewReady] = useState(false)
  const [selectedAction, setSelectedAction] = useState(null)
  const [previewScene, setPreviewScene] = useState(0)
  const store = useWorkflowStore()
  const { previewAnalysis, aeSnapshotUrl, aeHierarchy, aeCompName, aeCompWidth, aeCompHeight, aeCompDuration, aeLayerCount, aeKeyframeCount, sceneThumbnails } = store

  const BACKEND_URL = 'http://localhost:3001'
  const currentSnapshotUrl = aeSnapshotUrl ? `${BACKEND_URL}${aeSnapshotUrl}` : null

  const SCENE_THUMBS = sceneThumbnails.length > 0
    ? sceneThumbnails.map((th, i) => ({
        title: th.name || `Scene ${i + 1}`,
        image: th.url ? `${BACKEND_URL}${th.url}` : null,
        color: 'rgba(59,130,246,0.15)'
      }))
    : [
        { title: 'Opening', image: currentSnapshotUrl, color: 'rgba(59,130,246,0.15)' },
        { title: 'Product', image: null, color: 'rgba(124,58,237,0.15)' },
        { title: 'Feature', image: null, color: 'rgba(34,211,238,0.15)' },
        { title: 'Closing', image: null, color: 'rgba(245,158,11,0.15)' }
      ]

  const compInfoAvailable = aeCompName || aeLayerCount > 0

  const SCORE_DETAILS = compInfoAvailable
    ? [
        { label: 'Composition', value: aeCompName ? 1.0 : 0.5, explanation: `Real AE composition: ${aeCompName || 'N/A'}` },
        { label: 'Layers', value: aeLayerCount > 0 ? Math.min(1, aeLayerCount / 20) : 0, explanation: `${aeLayerCount} real layers in After Effects` },
        { label: 'Keyframes', value: aeKeyframeCount > 0 ? Math.min(1, aeKeyframeCount / 50) : 0, explanation: `${aeKeyframeCount} keyframes applied` },
        { label: 'Resolution', value: aeCompWidth && aeCompHeight ? 1.0 : 0.5, explanation: `${aeCompWidth || 1920}x${aeCompHeight || 1080}` },
        { label: 'Duration', value: aeCompDuration ? Math.min(1, aeCompDuration / 30) : 0, explanation: `${Math.round(aeCompDuration || 0)}s total duration` }
      ]
    : [
        { label: 'Camera Movement', value: 0.85, explanation: 'Smooth cinematic pans with depth parallax scoring well above industry standard.' },
        { label: 'Typography', value: 0.72, explanation: 'Kinetic typography reads well at 24fps; minor tracking adjustments recommended.' },
        { label: 'Transitions', value: 0.90, explanation: 'Crossfades and light leaks scored excellent for narrative continuity.' },
        { label: 'Pacing Flow', value: 0.78, explanation: 'Strong narrative arc pacing; scene 2 could benefit from slight rhythm adjustment.' },
        { label: 'Overall', value: 0.81, explanation: 'AI confidence: High. Composition is structurally sound and cinematically aligned.' }
      ]

  return React.createElement('div', {
    style: {
      display: 'flex', flex: 1, overflow: 'hidden', minHeight: 0,
      gap: 12, padding: compact ? '8px 10px' : '12px 18px',
      flexDirection: compact ? 'column' : 'row',
      background: 'radial-gradient(ellipse at 40% 50%, rgba(59,130,246,0.03) 0%, transparent 50%)'
    }
  },
    React.createElement('div', {
      style: {
        flex: compact ? 'none' : '0 0 60%',
        display: 'flex', flexDirection: 'column', gap: 10,
        overflow: 'hidden', minHeight: 0
      }
    },
      React.createElement('div', {
        style: {
          flex: 1, display: 'flex', flexDirection: 'column',
          minHeight: 0, overflow: 'hidden',
          background: 'radial-gradient(ellipse at center, rgba(59,130,246,0.08) 0%, rgba(124,58,237,0.04) 40%, transparent 70%)',
          backgroundSize: 'cover',
          borderRadius: 12,
          border: '1px solid var(--border-default)',
          position: 'relative',
          boxShadow: previewReady ? '0 0 50px rgba(59,130,246,0.08), inset 0 0 80px rgba(0,0,0,0.3)' : 'none',
          transition: 'box-shadow 0.5s ease'
        }
      },
        previewReady || currentSnapshotUrl
          ? React.createElement('div', {
              style: {
                flex: 1, display: 'flex', flexDirection: 'column',
                padding: 18, gap: 10
              }
            },
              React.createElement('div', {
                style: {
                  flex: 1, borderRadius: 8,
                  background: currentSnapshotUrl ? '#000' : `linear-gradient(135deg, ${SCENE_THUMBS[previewScene]?.color || 'rgba(59,130,246,0.15)'}, rgba(12,12,34,0.6))`,
                  border: '1px solid rgba(148,163,184,0.08)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  position: 'relative',
                  overflow: 'hidden'
                }
              },
                currentSnapshotUrl
                  ? React.createElement('img', {
                      src: currentSnapshotUrl,
                      alt: 'AE Preview Snapshot',
                      style: { width: '100%', height: '100%', objectFit: 'contain' },
                      onError: (e) => {
                        e.target.style.display = 'none'
                        const parent = e.target.parentNode
                        parent.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#475569;font-size:12px">Snapshot unavailable - execute in AE first</div>'
                      }
                    })
                  : React.createElement(React.Fragment, null,
                      React.createElement('div', {
                        style: {
                          position: 'absolute', inset: 0,
                          background: `radial-gradient(circle at 50% 50%, rgba(59,130,246,0.05) 0%, transparent 60%)`
                        }
                      }),
                      React.createElement('div', {
                        style: {
                          position: 'absolute', top: 0, left: 0, right: 0, height: 2,
                          background: 'linear-gradient(90deg, transparent, rgba(34,211,238,0.4), transparent)',
                          animation: 'shimmer 2s ease-in-out infinite',
                          backgroundSize: '200% 100%'
                        }
                      }),
                      React.createElement('div', { style: { textAlign: 'center', zIndex: 1 } },
                        React.createElement('div', { style: { fontSize: 28, color: 'rgba(226,232,240,0.25)', marginBottom: 8 } }, '\u25B6'),
                        React.createElement('div', { style: { fontSize: 13, color: '#64748b', fontWeight: 500 } },
                          `${SCENE_THUMBS[previewScene]?.title || 'Scene'}`
                        ),
                        React.createElement('div', { style: { fontSize: 10, color: '#475569', marginTop: 3 } },
                          currentSnapshotUrl ? 'Real AE frame preview' : 'Cinematic frame preview'
                        )
                      )
                    )
              ),
              React.createElement('div', {
                style: {
                  display: 'flex', gap: 6, flexShrink: 0
                }
              },
                SCENE_THUMBS.map((th, i) =>
                  React.createElement('button', {
                    key: i, onClick: () => setPreviewScene(i),
                    style: {
                      flex: 1, height: 32, borderRadius: 6,
                      background: th.color,
                      border: previewScene === i ? '1px solid rgba(59,130,246,0.4)' : '1px solid rgba(148,163,184,0.06)',
                      cursor: 'pointer', fontSize: 8, color: previewScene === i ? '#60a5fa' : '#94a3b8',
                      fontFamily: 'inherit', fontWeight: previewScene === i ? 600 : 400,
                      transition: 'all 0.15s ease',
                      boxShadow: previewScene === i ? '0 0 12px rgba(59,130,246,0.15)' : 'none',
                      position: 'relative',
                      overflow: 'hidden'
                    }
                  },
                    th.image
                      ? React.createElement('img', {
                          src: th.image,
                          alt: th.title,
                          style: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.5 }
                        })
                      : null,
                    React.createElement('span', { style: { position: 'relative', zIndex: 1 } }, th.title)
                  )
                )
              )
            )
          : React.createElement('div', { style: { flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' } },
              React.createElement('div', { style: { textAlign: 'center' } },
                React.createElement('div', {
                  style: {
                    width: 120, height: 120, borderRadius: 20, margin: '0 auto 16px',
                    background: 'linear-gradient(135deg, rgba(59,130,246,0.1), rgba(124,58,237,0.1))',
                    border: '1px solid rgba(59,130,246,0.15)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 40,
                    transition: 'all 0.3s ease'
                  },
                  onMouseEnter: (e) => { e.currentTarget.style.transform = 'scale(1.05)'; e.currentTarget.style.borderColor = 'rgba(59,130,246,0.3)' },
                  onMouseLeave: (e) => { e.currentTarget.style.transform = ''; e.currentTarget.style.borderColor = '' }
                }, '\u25B6'),
                React.createElement('div', { style: { fontSize: 15, color: '#e2e8f0', fontWeight: 600, marginBottom: 4 } }, 'Cinematic Preview'),
                React.createElement('div', { style: { fontSize: 11, color: '#64748b', marginBottom: 10 } }, (state.designPreview?._sourceType === 'ai' || state.motionPreview?._sourceType === 'ai') ? 'AI-generated composition ready for review' : (state.designPreview?._sourceType || state.motionPreview?._sourceType) ? 'Composition ready for review' : 'AI-generated composition ready for review'),
                React.createElement('button', {
                  onClick: () => setPreviewReady(true),
                  style: {
                    padding: '8px 20px', borderRadius: 8, border: 'none',
                    background: currentSnapshotUrl ? 'linear-gradient(135deg, #22c55e, #16a34a)' : 'linear-gradient(135deg, #3b82f6, #7c3aed)',
                    color: 'white', cursor: 'pointer', fontSize: 12, fontFamily: 'inherit',
                    fontWeight: 600,
                    boxShadow: currentSnapshotUrl ? '0 0 20px rgba(34,197,94,0.2)' : '0 0 20px rgba(59,130,246,0.2)'
                  }
                }, currentSnapshotUrl ? '\u25B6 Show AE Preview' : '\u25B6 Generate Preview')
              )
            ),
        React.createElement('div', {
          style: {
            position: 'absolute', bottom: 10, left: 10, right: 10,
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '6px 12px', borderRadius: 8,
            background: 'rgba(0,0,0,0.65)',
            backdropFilter: 'blur(8px)',
            fontSize: 10, color: '#64748b'
          }
        },
          React.createElement('span', null,
            compInfoAvailable
              ? `${aeCompWidth || 1920}x${aeCompHeight || 1080} \u00B7 30fps \u00B7 AE`
              : '4K \u00B7 24fps \u00B7 Cinematic'
          ),
          (previewReady || currentSnapshotUrl) && React.createElement('div', {
            style: {
              display: 'flex', alignItems: 'center', gap: 4
            }
          },
            React.createElement('div', {
              style: {
                width: 6, height: 6, borderRadius: '50%',
                background: '#22d3ee',
                animation: 'glowPulse 1s ease-in-out infinite'
              }
            }),
            React.createElement('span', null,
              compInfoAvailable
                ? `${aeCompName || 'Comp'} \u00B7 ${aeLayerCount} layers`
                : `Scene ${previewScene + 1}/4`
            )
          ),
          !previewReady && !currentSnapshotUrl && React.createElement('span', null,
            compInfoAvailable
              ? `00:00 / ${Math.round(aeCompDuration || 0)}s`
              : '00:00 / 00:12'
          ),
          React.createElement('span', null, compInfoAvailable ? 'AE Native' : 'H.265')
        )
      ),
      React.createElement('div', {
        style: {
          flexShrink: 0,
          display: 'flex', gap: 8
        }
      },
        React.createElement('button', {
          onClick: () => setSelectedAction('approve'),
          style: {
            ...actionBtnStyle(true),
            flex: 1,
            background: selectedAction === 'approve' ? 'linear-gradient(135deg, #22c55e, #16a34a)' : 'linear-gradient(135deg, #3b82f6, #7c3aed)'
          }
        }, '\u2713 Approve & Continue'),
        React.createElement('button', {
          onClick: () => setSelectedAction('regenerate'),
          style: { ...actionBtnStyle(false) }
        }, '\u21BB Regenerate'),
        React.createElement('button', {
          onClick: () => setSelectedAction('refine'),
          style: { ...actionBtnStyle(false) }
        }, '\u2699 Refine Pacing'),
        React.createElement('button', {
          onClick: () => setSelectedAction('improve'),
          style: { ...actionBtnStyle(false) }
        }, '\u2726 Improve Motion')
      )
    ),
    React.createElement('div', {
      style: {
        flex: compact ? 'none' : '0 0 40%',
        display: 'flex', flexDirection: 'column', gap: 10,
        overflow: 'auto', minHeight: 0, minWidth: 0
      }
    },
      React.createElement(CompactSection, { title: 'AI Analysis' },
        React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 5, fontSize: 11, color: '#94a3b8' } },
          React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between' } },
            React.createElement('span', { style: { color: '#64748b', fontWeight: 500 } }, 'Pacing'),
            React.createElement('span', { style: { color: '#22d3ee', fontWeight: 600, fontSize: 12 } }, previewAnalysis.pacing)
          ),
          React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between' } },
            React.createElement('span', { style: { color: '#64748b', fontWeight: 500 } }, 'Readability'),
            React.createElement('span', { style: { color: '#22d3ee', fontWeight: 600, fontSize: 12 } }, previewAnalysis.readability)
          ),
          React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between' } },
            React.createElement('span', { style: { color: '#64748b', fontWeight: 500 } }, 'Timing'),
            React.createElement('span', { style: { color: '#22d3ee', fontWeight: 600, fontSize: 12 } }, previewAnalysis.timing)
          ),
          React.createElement('div', { style: { marginTop: 6, lineHeight: 1.6, color: '#94a3b8', fontSize: 11 } },
            previewAnalysis.cinematicNotes
          )
        )
      ),
      React.createElement(CompactSection, { title: 'Motion Quality' },
        React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11 } },
          SCORE_DETAILS.map(d =>
            React.createElement(QualityBar, {
              key: d.label, label: d.label, value: d.value,
              explanation: d.explanation
            })
          )
        )
      ),
      React.createElement(CompactSection, { title: compInfoAvailable ? 'AE Composition Data' : 'Cinematic Notes' },
        React.createElement('div', { style: { fontSize: 11, color: '#94a3b8', lineHeight: 1.7 } },
          compInfoAvailable
            ? `Real After Effects composition "${aeCompName || 'Untitled'}" with ${aeLayerCount} layers and ${aeKeyframeCount} keyframes. Resolution: ${aeCompWidth || 1920}x${aeCompHeight || 1080}, Duration: ${Math.round(aeCompDuration || 0)}s. ${aeHierarchy?.layers ? `Hierarchy includes ${aeHierarchy.layers.length} layer entries with ${aeHierarchy.layers.filter(l => l.properties?.length > 0).length} animated properties.` : ''}`
            : 'Dynamic camera movements effectively complement the narrative arc. Typography readability is strong with high contrast against backgrounds. Consider adjusting scene 2 pacing for smoother transition flow.'
        )
      ),
      React.createElement('div', {
        style: { display: 'flex', gap: 6 }
      },
        React.createElement('button', {
          style: { ...actionBtnStyle(true), flex: 1, opacity: compInfoAvailable ? 1 : 0.6 },
          onClick: () => window.open(currentSnapshotUrl || '#', '_blank')
        }, currentSnapshotUrl ? '\uD83D\uDCF7 View Snapshot' : '\u25B6 Export to AE'),
        React.createElement('button', { style: actionBtnStyle(false) }, '\u2193 Export JSON'),
        React.createElement('button', { style: actionBtnStyle(false) }, '\u2699 Render Setup')
      )
    )
  )
}

function QualityBar({ label, value, explanation }) {
  const [showInfo, setShowInfo] = useState(false)
  const pct = Math.round(value * 100)
  const color = value > 0.8 ? '#22c55e' : value > 0.6 ? '#f59e0b' : '#ef4444'
  return React.createElement('div', {
    style: { display: 'flex', flexDirection: 'column', gap: 3 },
    onMouseEnter: () => setShowInfo(true),
    onMouseLeave: () => setShowInfo(false)
  },
    React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
      React.createElement('span', { style: { color: '#64748b', width: 100, flexShrink: 0, fontSize: 11, fontWeight: 500 } }, label),
      React.createElement('div', { style: { flex: 1, height: 5, borderRadius: 3, background: 'rgba(148,163,184,0.1)' } },
        React.createElement('div', { style: { height: '100%', width: `${pct}%`, borderRadius: 3, background: color, transition: 'width 0.5s ease', boxShadow: `0 0 6px ${color}40` } })
      ),
      React.createElement('span', { style: { color, fontSize: 10, fontWeight: 700, width: 32, textAlign: 'right' } }, `${pct}%`)
    ),
    showInfo && explanation && React.createElement('div', {
      style: { fontSize: 9, color: '#64748b', lineHeight: 1.5, paddingLeft: 108, marginTop: 1 }
    },
      React.createElement('span', { style: { color: '#60a5fa', fontWeight: 500 } }, 'AI: '),
      explanation
    )
  )
}

function CompactSection({ title, subtitle, children }) {
  return React.createElement('div', {
    style: {
      padding: '10px 14px',
      background: 'rgba(22,22,56,0.5)',
      borderRadius: 8, border: '1px solid var(--border-default)'
    }
  },
    React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 } },
      React.createElement('span', { style: { fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 500 } }, title),
      subtitle && React.createElement('span', { style: { fontSize: 9, color: 'var(--text-tertiary)' } }, `- ${subtitle}`)
    ),
    children
  )
}

function actionBtnStyle(primary) {
  return {
    padding: '8px 18px', borderRadius: 8,
    border: primary ? 'none' : '1px solid var(--border-default)',
    cursor: 'pointer', fontSize: 11, fontWeight: 600, fontFamily: 'inherit',
    background: primary ? 'linear-gradient(135deg, #3b82f6, #7c3aed)' : 'rgba(148,163,184,0.06)',
    color: primary ? 'white' : '#94a3b8',
    transition: 'all 0.15s ease',
    letterSpacing: 0.2
  }
}

function ProviderView() {
  const [selectedProvider, setSelectedProvider] = useState(null)
  const [providerSubView, setProviderSubView] = useState('providers')
  const { providers } = useAuth()
  const connectedCount = (providers || []).filter(p => p.connected).length

  return React.createElement('div', { style: { display: 'flex', gap: 10, flex: 1, padding: '10px' } },
    React.createElement('div', { style: { width: 260, flexShrink: 0 } },
      React.createElement('div', { style: { display: 'flex', gap: 4, marginBottom: 8 } },
        React.createElement('button', {
          onClick: () => setProviderSubView('providers'),
          style: { ...subTabStyle, color: providerSubView === 'providers' ? '#60a5fa' : '#64748b', background: providerSubView === 'providers' ? 'rgba(59,130,246,0.08)' : 'transparent' }
        }, 'Providers'),
        React.createElement('button', {
          onClick: () => setProviderSubView('accounts'),
          style: { ...subTabStyle, color: providerSubView === 'accounts' ? '#60a5fa' : '#64748b', background: providerSubView === 'accounts' ? 'rgba(59,130,246,0.08)' : 'transparent' }
        }, `Accounts${connectedCount > 0 ? ` (${connectedCount})` : ''}`),
        React.createElement('button', {
          onClick: () => setProviderSubView('login'),
          style: { ...subTabStyle, color: providerSubView === 'login' ? '#60a5fa' : '#64748b', background: providerSubView === 'login' ? 'rgba(59,130,246,0.08)' : 'transparent' }
        }, 'Sign In'),
        React.createElement('button', {
          onClick: () => setProviderSubView('diagnostics'),
          style: { ...subTabStyle, color: providerSubView === 'diagnostics' ? '#60a5fa' : '#64748b', background: providerSubView === 'diagnostics' ? 'rgba(59,130,246,0.08)' : 'transparent' }
        }, 'Diag')
      ),
      providerSubView === 'providers' && React.createElement(CompactSection, { title: 'AI Providers', subtitle: `${(useAuth().providers || []).length} available` },
        React.createElement(AIProviderHub, { onSelectProvider: setSelectedProvider })
      ),
      providerSubView === 'accounts' && React.createElement('div', { style: { padding: 20, fontSize: 11, color: '#64748b' } }, 'Account management is handled via CLI runtime. Run: gemini login'),
      providerSubView === 'login' && React.createElement('div', { style: { padding: 20, fontSize: 11, color: '#64748b' } }, 'Authentication is handled via CLI runtime. Run: gemini login')
    ),
    React.createElement('div', { style: { flex: 1, maxWidth: 400 } },
      selectedProvider && providerSubView === 'providers'
        ? React.createElement(ProviderLoginPanel, { providerId: selectedProvider, onClose: () => setSelectedProvider(null) })
        : React.createElement(CompactSection, { title: 'Model Routing' },
            React.createElement(ModelRoutingCenter, null)
          )
    ),
    React.createElement('div', { style: { flex: 1 } },
      React.createElement(CompactSection, { title: 'Chat' },
        React.createElement(AIChatWorkspace, null)
      )
    )
  )
}

const subTabStyle = {
  padding: '4px 8px', borderRadius: 4, border: 'none',
  cursor: 'pointer', fontSize: 10, fontFamily: 'inherit', fontWeight: 500,
  transition: 'all 0.12s ease', flex: 1, textAlign: 'center'
}

function CreativeView() {
  return React.createElement('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, flex: 1, padding: '8px' } },
    React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
      React.createElement(CompactSection, { title: 'AI Chat' }, React.createElement(AIChatWorkspace, null)),
      React.createElement(CompactSection, { title: 'Style' }, React.createElement(StyleControlCenter, null))
    ),
    React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
      React.createElement(CompactSection, { title: 'References' }, React.createElement(ReferenceBoardPanel, null)),
      React.createElement(CompactSection, { title: 'Flow' }, React.createElement(CreativeFlowPanel, null))
    )
  )
}

function MotionView() {
  return React.createElement('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, flex: 1, padding: '8px' } },
    React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
      React.createElement(TimelineVisualizationPanel, null),
      React.createElement(CompactSection, { title: 'Composer' }, React.createElement(SceneComposerUI, null))
    ),
    React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
      React.createElement(MotionInspectorPanel, null),
      React.createElement(CompactSection, { title: 'Preview' }, React.createElement(LivePreviewPanel, null))
    )
  )
}

function AssetView() {
  return React.createElement('div', { style: { maxWidth: 440, padding: '8px' } },
    React.createElement(CompactSection, { title: 'Assets' }, React.createElement(AssetManagerPanel, null))
  )
}

function SettingsView() {
  const { state, actions } = usePlugin()
  const [showDiag, setShowDiag] = useState(false)

  if (showDiag) {
    return React.createElement('div', { style: { padding: 20, fontSize: 11, color: '#64748b' } }, 'Diagnostics moved to /api/runtime endpoint')
  }

  return React.createElement('div', { style: { maxWidth: 440, display: 'flex', flexDirection: 'column', gap: 8, padding: '8px' } },
    React.createElement(CompactSection, { title: 'Runtime' },
      React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 5 } },
        ['previewQuality', 'maxConcurrentTasks', 'canvasWidth', 'canvasHeight'].map(key => {
          const val = state.runtimeSettings?.[key]
          return React.createElement('div', { key, style: { display: 'flex', justifyContent: 'space-between', padding: '3px 0', fontSize: 11 } },
            React.createElement('span', { style: { color: '#94a3b8' } }, key.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase())),
            React.createElement('span', { style: { color: '#e2e8f0', fontWeight: 500 } }, String(val ?? ''))
          )
        })
      )
    ),
    React.createElement('div', { style: { display: 'flex', gap: 6 } },
      React.createElement('button', { onClick: () => actions.saveSettings(), style: { padding: '6px 14px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 11, fontFamily: 'inherit', fontWeight: 600, background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', color: 'white' } }, 'Save'),
      React.createElement('button', { onClick: () => setShowDiag(true), style: { padding: '6px 14px', borderRadius: 6, border: '1px solid var(--border-default)', cursor: 'pointer', fontSize: 11, fontFamily: 'inherit', fontWeight: 500, background: 'transparent', color: '#94a3b8' } }, 'Diagnostics'),
      React.createElement('button', { onClick: () => dispatch({ type: 'RESET' }), style: { padding: '6px 14px', borderRadius: 6, border: '1px solid rgba(239,68,68,0.3)', cursor: 'pointer', fontSize: 11, fontFamily: 'inherit', fontWeight: 500, background: 'rgba(239,68,68,0.1)', color: '#ef4444' } }, 'Reset')
    )
  )
}

