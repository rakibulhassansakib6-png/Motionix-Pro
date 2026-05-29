import React, { useState, useEffect } from 'react'
import { usePlugin } from '../../contexts/PluginContext'
import { useWorkflowStore } from '../../stores/useWorkflowStore'

const BACKEND_URL = 'http://localhost:3001'

export default function LivePreviewPanel({ compact }) {
  const { state, actions } = usePlugin()
  const { aeSnapshotUrl, aeCompName, aeLayerCount, aeKeyframeCount, aeCompDuration, previewReady } = useWorkflowStore()
  const design = state.designPreview
  const motion = state.motionPreview
  const [viewMode] = useState('storyboard')
  const [analyzingPreview, setAnalyzingPreview] = useState(false)
  const hasAeSnapshot = previewReady && aeSnapshotUrl

  const scenes = state.chatScenes || []
  const creativeDirection = state.creativeDirection
  const motionPlan = state.motionPlan

  useEffect(() => {
    if ((scenes.length > 0 || creativeDirection) && !state.previewAnalysis) {
      analyzeCurrentPreview()
    }
  }, [scenes, creativeDirection])

  const analyzeCurrentPreview = async () => {
    if (analyzingPreview) return
    setAnalyzingPreview(true)
    try {
      const previewData = {
        scenes: scenes,
        creativeDirection: creativeDirection,
        motionPlan: motionPlan,
        snapshotUrl: aeSnapshotUrl
      }
      if (scenes.length === 0 && !creativeDirection) {
        setAnalyzingPreview(false)
        return
      }
      const res = await fetch(`${BACKEND_URL}/api/ai/preview/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ previewData, context: { prompt: state.prompt } })
      })
      const data = await res.json()
      if (data.success) {
        actions.setPreviewAnalysis(data)
        const store = useWorkflowStore.getState()
        store.setPreviewAnalysis({
          pacing: data.pacingScore ? `${data.pacingScore}/10 — ${data.pacingAssessment?.slice(0, 40) || ''}` : 'Analyzed',
          cinematicNotes: data.analysis?.[0] || '',
          readability: `Typography: ${data.typographyReadability}/10`,
          timing: `${scenes.length} scenes`
        })
      }
    } catch {}
    setAnalyzingPreview(false)
  }

  const previewAnalysis = state.previewAnalysis
  const hasAnalysis = previewAnalysis && previewAnalysis.overallScore !== undefined

  if (state.isGenerating) {
    return React.createElement('div', {
      style: {
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        padding: 16, color: '#475569', fontSize: 10
      }
    },
      React.createElement('div', { style: { width: 12, height: 12, border: '2px solid rgba(59,130,246,0.2)', borderTopColor: '#3b82f6', borderRadius: '50%', animation: 'spin 0.6s linear infinite' } }),
      React.createElement('span', null, 'Generating...')
    )
  }

  if (!design && !motion && !hasAeSnapshot && scenes.length === 0) {
    return React.createElement('div', {
      style: {
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 16, color: '#475569', fontSize: 10, gap: 8
      }
    },
      React.createElement(PreviewFrame, { label: 'Design', ready: false }),
      React.createElement(PreviewFrame, { label: 'Motion', ready: false })
    )
  }

  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: compact ? 4 : 6 } },
    React.createElement('div', { style: { display: 'flex', gap: 6 } },
      React.createElement(PreviewFrame, { label: 'Design', ready: !!design, compact }),
      React.createElement(PreviewFrame, { label: 'Motion', ready: !!motion, compact }),
      React.createElement(PreviewFrame, { label: 'AE Snap', ready: hasAeSnapshot, compact })
    ),
    hasAeSnapshot && React.createElement('div', {
      style: {
        padding: '6px 8px', borderRadius: 4, fontSize: 9,
        background: 'rgba(34,197,94,0.06)', border: '1px solid rgba(34,197,94,0.15)',
        color: '#22c55e', display: 'flex', gap: 8, alignItems: 'center'
      }
    },
      React.createElement('div', { style: { width: 6, height: 6, borderRadius: '50%', background: '#22c55e', boxShadow: '0 0 6px rgba(34,197,94,0.5)' } }),
      React.createElement('span', null, `AE: ${aeCompName || 'Composition'} \u00B7 ${aeLayerCount}L \u00B7 ${aeKeyframeCount}K`),
      aeCompDuration ? React.createElement('span', null, `${aeCompDuration.toFixed(1)}s`) : null
    ),
    !hasAeSnapshot && motion && React.createElement('div', {
      style: {
        padding: '6px 8px', borderRadius: 4, fontSize: 9,
        background: 'rgba(20,20,48,0.5)', border: '1px solid var(--border-default)',
        color: '#475569', display: 'flex', gap: 8
      }
    },
      React.createElement('span', null, `Mode: ${viewMode}`),
      motion.timing?.sceneDuration ? React.createElement('span', null, `${(motion.timing.sceneDuration).toFixed(1)}s/scene`) : null
    ),
    scenes.length > 0 && React.createElement('div', {
      style: {
        padding: '6px 8px', borderRadius: 4, fontSize: 9,
        background: 'rgba(59,130,246,0.04)', border: '1px solid rgba(59,130,246,0.12)',
        color: '#60a5fa', display: 'flex', gap: 6, alignItems: 'center'
      }
    },
      React.createElement('span', null, `${scenes.length} scenes`),
      React.createElement('span', null, '\u00B7'),
      React.createElement('span', null, `${scenes.reduce((s, sc) => s + (sc.duration || 2), 0).toFixed(1)}s total`)
    ),
    previewAnalysis && analyzingPreview && React.createElement('div', {
      style: {
        padding: '6px 8px', borderRadius: 4, fontSize: 9,
        background: 'rgba(59,130,246,0.04)', border: '1px solid rgba(59,130,246,0.12)',
        color: '#60a5fa', display: 'flex', gap: 6, alignItems: 'center'
      }
    },
      React.createElement('div', { style: { width: 8, height: 8, border: '2px solid rgba(59,130,246,0.2)', borderTopColor: '#3b82f6', borderRadius: '50%', animation: 'spin 0.6s linear infinite' } }),
      'Analyzing preview...'
    ),
    hasAnalysis && React.createElement('div', {
      style: {
        padding: 8, borderRadius: 6,
        background: 'rgba(34,211,238,0.04)', border: '1px solid rgba(34,211,238,0.12)'
      }
    },
      React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 } },
        React.createElement('div', { style: { fontSize: 9, color: '#22d3ee', textTransform: 'uppercase', letterSpacing: 0.8 } }, 'AI Preview Analysis'),
        React.createElement('div', {
          style: {
            fontSize: 8, padding: '2px 6px', borderRadius: 4,
            background: previewAnalysis.cinematicQuality === 'premium' ? 'rgba(34,197,94,0.12)' : 'rgba(59,130,246,0.12)',
            color: previewAnalysis.cinematicQuality === 'premium' ? '#22c55e' : '#60a5fa'
          }
        }, previewAnalysis.cinematicQuality || 'analyzed')
      ),
      React.createElement('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 12px', marginBottom: 4 } },
        React.createElement(ScoreBar, { label: 'Pacing', score: previewAnalysis.pacingScore }),
        React.createElement(ScoreBar, { label: 'Composition', score: previewAnalysis.compositionScore }),
        React.createElement(ScoreBar, { label: 'Motion', score: previewAnalysis.motionQuality }),
        React.createElement(ScoreBar, { label: 'Typography', score: previewAnalysis.typographyReadability }),
        React.createElement(ScoreBar, { label: 'Transitions', score: previewAnalysis.transitionContinuity }),
        React.createElement(ScoreBar, { label: 'Cinematic', score: previewAnalysis.cinematicBalance }),
        React.createElement(ScoreBar, { label: 'Emotion', score: previewAnalysis.emotionalRhythm }),
        React.createElement(ScoreBar, { label: 'Consistency', score: previewAnalysis.visualConsistency })
      ),
      previewAnalysis.overallScore !== undefined && React.createElement('div', {
        style: {
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '4px 8px', borderRadius: 4, marginTop: 4,
          background: 'rgba(0,0,0,0.2)'
        }
      },
        React.createElement('span', { style: { fontSize: 9, color: '#64748b' } }, 'Overall'),
        React.createElement('span', {
          style: {
            fontSize: 14, fontWeight: 700,
            color: previewAnalysis.overallScore >= 8 ? '#22c55e' : previewAnalysis.overallScore >= 6 ? '#eab308' : '#ef4444'
          }
        }, previewAnalysis.overallScore.toFixed(1))
      ),
      previewAnalysis.analysis && previewAnalysis.analysis.length > 0 && React.createElement('div', { style: { marginTop: 4 } },
        previewAnalysis.analysis.slice(0, 2).map((note, i) =>
          React.createElement('div', {
            key: i,
            style: { fontSize: 8, color: '#94a3b8', padding: '2px 4px', marginTop: 1, fontStyle: 'italic' }
          }, `\u2014 ${note}`)
        )
      ),
      previewAnalysis.strengths && previewAnalysis.strengths.length > 0 && React.createElement('div', { style: { marginTop: 3, display: 'flex', gap: 3, flexWrap: 'wrap' } },
        previewAnalysis.strengths.slice(0, 2).map((s, i) =>
          React.createElement('span', {
            key: i,
            style: {
              fontSize: 8, padding: '1px 5px', borderRadius: 3,
              background: 'rgba(34,197,94,0.08)', color: '#4ade80'
            }
          }, `+ ${s}`)
        )
      ),
      previewAnalysis.improvements && previewAnalysis.improvements.length > 0 && React.createElement('div', { style: { marginTop: 2, display: 'flex', gap: 3, flexWrap: 'wrap' } },
        previewAnalysis.improvements.slice(0, 2).map((imp, i) =>
          React.createElement('span', {
            key: i,
            style: {
              fontSize: 8, padding: '1px 5px', borderRadius: 3,
              background: 'rgba(250,204,21,0.08)', color: '#eab308'
            }
          }, `\u2191 ${imp}`)
        )
      )
    ),
    !hasAnalysis && scenes.length > 0 && React.createElement('button', {
      onClick: analyzeCurrentPreview,
      style: {
        padding: '6px 10px', borderRadius: 6, border: '1px solid var(--border-default)',
        cursor: 'pointer', fontSize: 9, fontFamily: 'inherit',
        background: 'rgba(59,130,246,0.06)', color: '#60a5fa'
      }
    }, 'Run AI Preview Analysis')
  )
}

function PreviewFrame({ label, ready, compact }) {
  return React.createElement('div', {
    style: {
      flex: 1, padding: compact ? 8 : 12,
      borderRadius: 4, textAlign: 'center',
      background: ready ? 'rgba(34,211,238,0.04)' : 'rgba(20,20,48,0.5)',
      border: `1px solid ${ready ? 'rgba(34,211,238,0.15)' : 'var(--border-default)'}`,
      transition: 'all 0.2s ease'
    }
  },
    React.createElement('div', {
      style: {
        width: 24, height: 24, borderRadius: 4,
        background: ready ? 'rgba(34,211,238,0.1)' : 'rgba(71,85,105,0.15)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 12, margin: '0 auto 4px',
        color: ready ? '#22d3ee' : '#475569'
      }
    }, ready ? '\u25B6' : '\u25A1'),
    React.createElement('div', { style: { fontSize: 9, color: ready ? '#94a3b8' : '#475569' } }, label),
    ready && React.createElement('div', { style: { fontSize: 8, color: '#22d3ee', marginTop: 2 } }, 'ready')
  )
}

function ScoreBar({ label, score }) {
  const pct = score !== undefined ? Math.min(score / 10 * 100, 100) : 0
  const barColor = pct >= 75 ? '#22c55e' : pct >= 50 ? '#eab308' : '#ef4444'
  return React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 4 } },
    React.createElement('span', { style: { fontSize: 8, color: '#64748b', minWidth: 50, textAlign: 'right' } }, label),
    React.createElement('div', { style: { flex: 1, height: 4, borderRadius: 2, background: 'rgba(0,0,0,0.3)', overflow: 'hidden' } },
      React.createElement('div', { style: { width: `${pct}%`, height: '100%', borderRadius: 2, background: barColor, transition: 'width 0.4s ease' } })
    ),
    React.createElement('span', { style: { fontSize: 8, color: barColor, minWidth: 28, textAlign: 'right', fontWeight: 600 } },
      score !== undefined ? score.toFixed(1) : '-'
    )
  )
}
