import React, { useCallback, useMemo } from 'react'
import { usePlugin } from './contexts/PluginContext'
import { usePluginBridge } from './hooks/usePluginBridge'
import InputPanel from './components/ui/InputPanel'
import PreviewPanel from './components/ui/PreviewPanel'
import PipelineView, { StageActions, PreviewSelector } from './components/ui/PipelineView'
import SettingsPanel from './components/ui/SettingsPanel'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import AuthStatusIndicator from './components/auth/AuthStatusIndicator'

export default function App() {
  const { state, dispatch, actions } = usePlugin()
  const { generate, approveDesign, approveMotion, regenerateDesign, skipStage, goBackStage, buildTimeline, cancel, syncPreviews, isGenerating } = usePluginBridge()

  const handleApprove = useCallback(async () => {
    if (state.stage === 2) {
      dispatch({ type: 'STORE_STAGE' })
      dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'design_research', status: 'completed' } })
      dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'motion_planning', status: 'running' } })
      dispatch({ type: 'SET_STAGE', payload: 3 })
      await approveDesign()
    } else if (state.stage === 3) {
      dispatch({ type: 'STORE_STAGE' })
      dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'motion_planning', status: 'completed' } })
      dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'preview_generation', status: 'running' } })
      dispatch({ type: 'SET_STAGE', payload: 4 })
      await approveMotion()
    } else if (state.stage === 4) {
      dispatch({ type: 'STORE_STAGE' })
      dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'preview_generation', status: 'completed' } })
      dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'timeline_build', status: 'running' } })
      dispatch({ type: 'SET_STAGE', payload: 5 })
      await buildTimeline()
    }
  }, [state.stage, approveDesign, approveMotion, buildTimeline, dispatch])

  const handleRegenerate = useCallback(async () => {
    await regenerateDesign()
  }, [regenerateDesign])

  const handleSkip = useCallback(async () => {
    dispatch({ type: 'STORE_STAGE' })
    await skipStage()
  }, [skipStage, dispatch])

  const handleBack = useCallback(() => {
    goBackStage()
  }, [goBackStage])

  const handlePreviewSelect = useCallback((key) => {
    const cached = state.previewCache[key]
    if (cached) {
      if (cached.type === 'design') dispatch({ type: 'SET_DESIGN_PREVIEW', payload: cached.data })
      if (cached.type === 'motion') dispatch({ type: 'SET_MOTION_PREVIEW', payload: cached.data })
    }
  }, [state.previewCache, dispatch])

  const activePreviews = useMemo(() => {
    const keys = Object.keys(state.previewCache)
    return keys.filter(k => {
      const p = state.previewCache[k]
      return state.stage === 2 ? p.type === 'design' : state.stage === 3 ? p.type === 'motion' : false
    })
  }, [state.previewCache, state.stage])

  const currentPreviewKey = state.stage === 2 ? 'design_original' : state.stage === 3 ? 'motion_original' : null

  const renderStage = () => {
    switch (state.stage) {
      case 1:
        return React.createElement(InputPanel)
      case 2:
      case 3:
        return React.createElement('div', { style: { flex: 1, display: 'flex', flexDirection: 'column' } },
          activePreviews.length > 0
            ? React.createElement(PreviewSelector, { previews: state.previewCache, activeKey: currentPreviewKey, onSelect: handlePreviewSelect })
            : null,
          React.createElement('div', { style: { flex: 1, overflow: 'auto', padding: 16 } },
            React.createElement(PreviewPanel)
          ),
          React.createElement(StageActions, {
            onApprove: handleApprove,
            onRegenerate: handleRegenerate,
            onSkip: handleSkip,
            onBack: handleBack,
            loading: isGenerating,
            hasPreview: state.stage === 2 ? !!state.designPreview : !!state.motionPreview
          })
        )
      case 4:
        return React.createElement('div', { style: { flex: 1, display: 'flex', flexDirection: 'column', padding: 16 } },
          React.createElement('div', { className: 'glass-panel', style: { flex: 1, padding: 24, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' } },
            React.createElement('div', { style: { fontSize: 32, marginBottom: 16 } }, '\uD83D\uDC41'),
            React.createElement('h3', { style: { margin: 0, color: '#e2e8f0', fontSize: 14, marginBottom: 8 } }, 'Combined Preview'),
            React.createElement('p', { style: { color: '#94a3b8', fontSize: 12, textAlign: 'center', maxWidth: 400, lineHeight: 1.6 } },
              'Design and motion merged for final review before timeline build.'
            ),
            state.motionPreview
              ? React.createElement('div', { style: { marginTop: 16, display: 'flex', gap: 8 } },
                React.createElement('span', { style: { fontSize: 11, color: '#22d3ee' } }, `Motion: ${(state.motionPreview.timing?.sceneDuration || 0).toFixed(1)}s`),
                state.designPreview?.color
                  ? React.createElement('span', { style: { fontSize: 11, color: '#475569' } }, `Palette: ${Object.keys(state.designPreview.color).length} colors`)
                  : null
              )
              : null
          ),
          React.createElement(StageActions, {
            onApprove: handleApprove,
            onRegenerate: handleRegenerate,
            onSkip: handleSkip,
            onBack: handleBack,
            loading: isGenerating,
            hasPreview: true
          })
        )
      case 5:
        return React.createElement('div', { style: { flex: 1, display: 'flex', flexDirection: 'column', padding: 16 } },
          React.createElement('div', { className: 'glass-panel', style: { flex: 1, padding: 24, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' } },
            React.createElement('div', { style: { fontSize: 32, marginBottom: 16 } }, '\u23F1'),
            React.createElement('h3', { style: { margin: 0, color: '#e2e8f0', fontSize: 14, marginBottom: 8 } }, 'Timeline Build'),
            React.createElement('p', { style: { color: '#94a3b8', fontSize: 12, textAlign: 'center', maxWidth: 400, lineHeight: 1.6 } },
              state.isGenerating
                ? 'Generating After Effects timeline with locked effects, cinematic motion, and safety validation...'
                : 'Timeline ready. The AE composition has been built with all design and motion parameters.'
            ),
            state.isGenerating
              ? React.createElement('div', { style: { width: 32, height: 32, border: '3px solid rgba(59,130,246,0.2)', borderTopColor: '#3b82f6', borderRadius: '50%', animation: 'spin 0.8s linear infinite', marginTop: 20 } })
              : null
          ),
          !state.isGenerating
            ? React.createElement(StageActions, {
                onApprove: () => { dispatch({ type: 'SET_PIPELINE_PROGRESS', payload: { stage: 'timeline_build', status: 'completed' } }); dispatch({ type: 'RESET' }) },
                onRegenerate: handleRegenerate,
                onSkip: () => dispatch({ type: 'RESET' }),
                onBack: handleBack,
                loading: false,
                hasPreview: true
              })
            : null
        )
      default:
        return null
    }
  }

  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', height: '100vh', background: '#060612' } },
    React.createElement('header', { style: { ...headerStyle, borderBottom: '1px solid var(--border-default)' } },
      React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 14 } },
        React.createElement('span', { className: 'glow-text', style: { fontSize: 18, fontWeight: 700, letterSpacing: 0.3 } }, 'Motionix Pro'),
        React.createElement('span', { style: { fontSize: 11, color: '#475569', padding: '3px 10px', borderRadius: 4, background: 'rgba(148,163,184,0.06)', fontWeight: 500 } },
          `Stage ${state.stage}/5`
        )
      ),
      React.createElement('div', { style: { display: 'flex', gap: 10, alignItems: 'center' } },
        React.createElement(AuthStatusIndicator),
        React.createElement('button', {
          onClick: actions.toggleSettings,
          style: { background: 'none', border: 'none', color: '#475569', fontSize: 18, cursor: 'pointer', padding: '4px', lineHeight: 1, transition: 'color 0.15s' },
          onMouseEnter: (e) => { e.currentTarget.style.color = '#94a3b8' },
          onMouseLeave: (e) => { e.currentTarget.style.color = '#475569' }
        }, '\u2699'),
        state.isGenerating
          ? React.createElement('button', { className: 'btn-ghost', onClick: cancel, style: { color: '#ef4444', fontSize: 12, padding: '6px 14px' } }, 'Cancel')
          : state.stage === 1
            ? React.createElement('button', { className: 'btn-primary', onClick: generate, disabled: !state.prompt, style: { fontSize: 12 } }, 'Generate')
            : null
      )
    ),
    React.createElement(PipelineView, null,
      React.createElement('main', { style: { flex: 1, overflow: 'auto' } }, renderStage())
    ),
    state.showSettings ? React.createElement(SettingsPanel) : null
  )
}

const headerStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '10px 20px',
  background: 'rgba(12, 12, 34, 0.85)',
  backdropFilter: 'blur(12px)',
  minHeight: 48
}