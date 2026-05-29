import React, { useState, useCallback } from 'react'
import { usePlugin } from '../../contexts/PluginContext'
import { useNotifications } from '../../contexts/NotificationContext'

const BACKEND_URL = 'http://localhost:3001'

export default function CinematicIntelligencePanel() {
  const { state } = usePlugin()
  const { notify } = useNotifications()
  const [activeTab, setActiveTab] = useState('visual')
  const [analysisResult, setAnalysisResult] = useState(null)
  const [trendResult, setTrendResult] = useState(null)
  const [knowledgeResult, setKnowledgeResult] = useState(null)
  const [loading, setLoading] = useState(null)

  const fetchVisualAnalysis = useCallback(async () => {
    setLoading('visual')
    try {
      const refs = state.references || []
      if (refs.length === 0) { notify({ type: 'warning', title: 'No References', message: 'Add references first' }); setLoading(null); return }
      const res = await fetch(`${BACKEND_URL}/api/creative/visual/analyze-batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ references: refs.map(r => ({ url: r.url, name: r.title || r.caption, type: r.type, tags: r.tags })), options: { preferredProvider: 'openai' } })
      })
      const data = await res.json()
      if (data.success) setAnalysisResult(data)
    } catch (e) { notify({ type: 'error', title: 'Visual Analysis Failed', message: e.message }) }
    setLoading(null)
  }, [state.references, notify])

  const fetchTrendAnalysis = useCallback(async () => {
    setLoading('trend')
    try {
      const direction = state.creativeDirection || {}
      const res = await fetch(`${BACKEND_URL}/api/creative/trend/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ creativeDirection: direction })
      })
      const data = await res.json()
      if (data.success) setTrendResult(data)
    } catch (e) { notify({ type: 'error', title: 'Trend Analysis Failed', message: e.message }) }
    setLoading(null)
  }, [state.creativeDirection, notify])

  const fetchKnowledgeReason = useCallback(async () => {
    setLoading('knowledge')
    try {
      const direction = state.creativeDirection || {}
      const query = {
        style: direction.style || null,
        pacing: direction.pace || null,
        typography: direction.typography ? direction.typography.toLowerCase().replace(/\s+/g, '-') : null,
        emotion: direction.mood || null
      }
      const res = await fetch(`${BACKEND_URL}/api/creative/knowledge-graph/reason`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query })
      })
      const data = await res.json()
      if (data.success) setKnowledgeResult(data)
    } catch (e) { notify({ type: 'error', title: 'Knowledge Graph Failed', message: e.message }) }
    setLoading(null)
  }, [state.creativeDirection, notify])

  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 8, height: '100%' } },
    React.createElement('div', { className: 'glass-panel', style: { padding: 10 } },
      React.createElement('div', { style: { fontSize: 12, fontWeight: 600, color: '#e2e8f0', marginBottom: 8 } }, 'Cinematic Intelligence'),
      React.createElement('div', { style: { display: 'flex', gap: 4 } },
        ['visual', 'trend', 'knowledge', 'analysis'].map(tab => React.createElement('button', {
          key: tab,
          onClick: () => setActiveTab(tab),
          style: {
            padding: '4px 10px', borderRadius: 4, fontSize: 10, border: 'none', cursor: 'pointer',
            background: activeTab === tab ? 'rgba(59,130,246,0.2)' : 'rgba(71,85,105,0.15)',
            color: activeTab === tab ? '#60a5fa' : '#64748b'
          }
        }, tab.charAt(0).toUpperCase() + tab.slice(1)))
      )
    ),
    activeTab === 'visual' && React.createElement(VisualAnalysisTab, { analysisResult, loading, fetchVisualAnalysis, state }),
    activeTab === 'trend' && React.createElement(TrendAnalysisTab, { trendResult, loading, fetchTrendAnalysis, state }),
    activeTab === 'knowledge' && React.createElement(KnowledgeGraphTab, { knowledgeResult, loading, fetchKnowledgeReason, state }),
    activeTab === 'analysis' && React.createElement(AdvancedAnalysisTab, { state })
  )
}

function VisualAnalysisTab({ analysisResult, loading, fetchVisualAnalysis, state }) {
  const synthesis = analysisResult?.synthesis
  return React.createElement('div', { className: 'glass-panel', style: { flex: 1, padding: 12, overflow: 'auto' } },
    React.createElement('div', { style: { fontSize: 11, color: '#94a3b8', marginBottom: 8 } }, 'True Visual Reference Analysis'),
    React.createElement('button', {
      onClick: fetchVisualAnalysis,
      disabled: loading === 'visual',
      className: 'action-btn',
      style: { padding: '6px 14px', fontSize: 11, marginBottom: 10, opacity: loading === 'visual' ? 0.5 : 1 }
    }, loading === 'visual' ? 'Analyzing...' : 'Analyze References'),
    synthesis && React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
      React.createElement(InsightRow, { label: 'Dominant Composition', value: synthesis.dominantComposition }),
      React.createElement(InsightRow, { label: 'Dominant Shot Type', value: synthesis.dominantShotType }),
      React.createElement(InsightRow, { label: 'Dominant Lighting', value: synthesis.dominantLighting }),
      React.createElement(InsightRow, { label: 'Color Grade', value: synthesis.dominantColorGrade }),
      React.createElement(InsightRow, { label: 'Emotional Tone', value: synthesis.dominantEmotionalTone }),
      React.createElement(InsightRow, { label: 'Implied Pacing', value: synthesis.dominantPacing }),
      React.createElement(InsightRow, { label: 'Quality', value: `${Math.round((synthesis.avgReferenceQuality || 0) * 100)}%` }),
      React.createElement(InsightRow, { label: 'Motion Relevance', value: `${Math.round((synthesis.avgMotionRelevance || 0) * 100)}%` }),
      React.createElement('div', { style: { fontSize: 10, color: '#64748b', marginTop: 6 } },
        'Cinematic Vocabulary: ', (synthesis.cinematicVocabulary || []).join(', ')
      )
    ),
    !synthesis && !loading && React.createElement('div', { style: { fontSize: 11, color: '#475569', padding: 20, textAlign: 'center' } }, 'Click "Analyze References" to perform true vision-based cinematic analysis of your reference materials using GPT-4o Vision / Gemini Vision.')
  )
}

function TrendAnalysisTab({ trendResult, loading, fetchTrendAnalysis, state }) {
  return React.createElement('div', { className: 'glass-panel', style: { flex: 1, padding: 12, overflow: 'auto' } },
    React.createElement('div', { style: { fontSize: 11, color: '#94a3b8', marginBottom: 8 } }, 'Cinematic Trend Intelligence'),
    React.createElement('button', {
      onClick: fetchTrendAnalysis,
      disabled: loading === 'trend',
      className: 'action-btn',
      style: { padding: '6px 14px', fontSize: 11, marginBottom: 10, opacity: loading === 'trend' ? 0.5 : 1 }
    }, loading === 'trend' ? 'Analyzing...' : 'Analyze Trends'),
    trendResult && React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
      React.createElement(InsightRow, { label: 'Trend Score', value: `${Math.round((trendResult.trendScore || 0) * 100)}%` }),
      React.createElement('div', { style: { fontSize: 10, color: '#e2e8f0', marginTop: 4, fontWeight: 600 } }, 'Style Affinities'),
      ...(trendResult.styleAffinities || []).slice(0, 3).map(a =>
        React.createElement('div', { key: a.trendId, style: { fontSize: 10, color: '#94a3b8', padding: '2px 0' } }, `${a.trendName}: ${Math.round(a.affinity * 100)}% match`)
      ),
      trendResult.insights && React.createElement('div', { style: { marginTop: 8 } },
        React.createElement('div', { style: { fontSize: 10, color: '#e2e8f0', fontWeight: 600, marginBottom: 4 } }, 'Insights'),
        ...trendResult.insights.slice(0, 3).map((ins, i) =>
          React.createElement('div', {
            key: i,
            style: {
              fontSize: 10, padding: '4px 6px', borderRadius: 4, marginBottom: 2,
              background: ins.severity === 'positive' ? 'rgba(34,211,238,0.08)' : 'rgba(251,191,36,0.08)',
              color: ins.severity === 'positive' ? '#22d3ee' : '#fbbf24'
            }
          }, ins.message)
        )
      )
    ),
    !trendResult && !loading && React.createElement('div', { style: { fontSize: 11, color: '#475569', padding: 20, textAlign: 'center' } }, 'Analyze current creative direction against evolving motion design trends and emerging style signals.')
  )
}

function KnowledgeGraphTab({ knowledgeResult, loading, fetchKnowledgeReason, state }) {
  return React.createElement('div', { className: 'glass-panel', style: { flex: 1, padding: 12, overflow: 'auto' } },
    React.createElement('div', { style: { fontSize: 11, color: '#94a3b8', marginBottom: 8 } }, 'Cinematic Knowledge Graph'),
    React.createElement('button', {
      onClick: fetchKnowledgeReason,
      disabled: loading === 'knowledge',
      className: 'action-btn',
      style: { padding: '6px 14px', fontSize: 11, marginBottom: 10, opacity: loading === 'knowledge' ? 0.5 : 1 }
    }, loading === 'knowledge' ? 'Reasoning...' : 'Reason Across Knowledge Graph'),
    knowledgeResult && React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
      knowledgeResult.naturalLanguageInsight && React.createElement('div', {
        style: {
          fontSize: 10, color: '#e2e8f0', padding: '8px 10px', borderRadius: 6,
          background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.15)',
          lineHeight: 1.5, marginBottom: 6
        }
      }, knowledgeResult.naturalLanguageInsight),
      React.createElement('div', { style: { fontSize: 10, color: '#e2e8f0', fontWeight: 600, marginTop: 4 } }, 'Recommendations'),
      ...(knowledgeResult.recommendations || []).slice(0, 4).map(r =>
        React.createElement(InsightRow, { key: r.id || r.type, label: r.type, value: `${r.name || r.id} (${Math.round(r.confidence * 100)}%)` })
      ),
      React.createElement('div', { style: { fontSize: 9, color: '#475569', marginTop: 4 } }, `${knowledgeResult.nodeCount || 0} concepts · ${knowledgeResult.edgeCount || 0} relationships`)
    ),
    !knowledgeResult && !loading && React.createElement('div', { style: { fontSize: 11, color: '#475569', padding: 20, textAlign: 'center' } }, 'Query the cinematic knowledge graph to discover relationships between styles, pacing, typography, emotions, camera language, and motion archetypes.')
  )
}

function AdvancedAnalysisTab({ state }) {
  return React.createElement('div', { className: 'glass-panel', style: { flex: 1, padding: 12, overflow: 'auto' } },
    React.createElement('div', { style: { fontSize: 11, color: '#94a3b8', marginBottom: 8 } }, 'Advanced Analysis'),
    React.createElement('div', { style: { fontSize: 10, color: '#64748b', lineHeight: 1.6 } },
      React.createElement('div', { style: { marginBottom: 8 } },
        React.createElement('div', { style: { color: '#e2e8f0', fontWeight: 600, marginBottom: 4 } }, 'Creative Self-Refinement'),
        React.createElement('div', {}, 'After generation, Motionix analyzes pacing, composition, transitions, timing, emotion, typography, motion quality, and narrative flow — then suggests targeted improvements.')
      ),
      React.createElement('div', { style: { marginBottom: 8 } },
        React.createElement('div', { style: { color: '#e2e8f0', fontWeight: 600, marginBottom: 4 } }, 'Multi-Frame Preview Sequences'),
        React.createElement('div', {}, 'Generates frame-by-frame preview sequences with phase annotations (anticipation → impact → sustain → release) for timeline-linked playback.')
      ),
      React.createElement('div', { style: { marginBottom: 8 } },
        React.createElement('div', { style: { color: '#e2e8f0', fontWeight: 600, marginBottom: 4 } }, 'Advanced Preview Analysis'),
        React.createElement('div', {}, 'Deep cinematic evaluation: emotional continuity, scene coherence, cinematic consistency, typography hierarchy, motion fatigue, transition overuse, narrative progression, attention management.')
      ),
      React.createElement('div', null,
        React.createElement('div', { style: { color: '#e2e8f0', fontWeight: 600, marginBottom: 4 } }, 'Creative Director'),
        React.createElement('div', {}, 'Proposes multiple cinematic directions with tradeoff analysis, compares stylistic approaches, and explains creative rationale.')
      )
    )
  )
}

function InsightRow({ label, value }) {
  return React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '3px 0', borderBottom: '1px solid rgba(71,85,105,0.2)' } },
    React.createElement('span', { style: { fontSize: 10, color: '#94a3b8' } }, label),
    React.createElement('span', { style: { fontSize: 10, color: '#e2e8f0', fontWeight: 500 } }, value || '—')
  )
}
