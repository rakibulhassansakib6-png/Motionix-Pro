import React from 'react'
import { usePlugin } from '../../contexts/PluginContext'
import { useWorkflowStore } from '../../stores/useWorkflowStore'

const BACKEND_URL = 'http://localhost:3001'

function LoadingShimmer() {
  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 8, width: '100%', maxWidth: 300 } },
    React.createElement('div', { style: { height: 12, borderRadius: 6, background: 'linear-gradient(90deg, rgba(148,163,184,0.06), rgba(148,163,184,0.12), rgba(148,163,184,0.06))', backgroundSize: '200% 100%', animation: 'shimmer 1.5s ease-in-out infinite' } }),
    React.createElement('div', { style: { height: 12, borderRadius: 6, width: '70%', background: 'linear-gradient(90deg, rgba(148,163,184,0.06), rgba(148,163,184,0.12), rgba(148,163,184,0.06))', backgroundSize: '200% 100%', animation: 'shimmer 1.5s ease-in-out infinite' } }),
    React.createElement('div', { style: { height: 80, borderRadius: 8, background: 'linear-gradient(90deg, rgba(148,163,184,0.04), rgba(148,163,184,0.1), rgba(148,163,184,0.04))', backgroundSize: '200% 100%', animation: 'shimmer 1.5s ease-in-out infinite 0.2s' } })
  )
}

const SOURCE_TYPE_STYLES = {
  ai: { label: 'AI Generated', color: '#22d3ee', bg: 'rgba(34,211,238,0.1)', border: 'rgba(34,211,238,0.25)' },
  heuristic: { label: 'Rule-Based', color: '#f59e0b', bg: 'rgba(245,158,11,0.1)', border: 'rgba(245,158,11,0.25)' },
  template: { label: 'Template Fallback', color: '#ef4444', bg: 'rgba(239,68,68,0.1)', border: 'rgba(239,68,68,0.25)' },
  hybrid: { label: 'Hybrid', color: '#8b5cf6', bg: 'rgba(139,92,246,0.1)', border: 'rgba(139,92,246,0.25)' },
  degraded: { label: 'Degraded', color: '#ef4444', bg: 'rgba(239,68,68,0.1)', border: 'rgba(239,68,68,0.25)' },
  unknown: { label: 'Unknown', color: '#64748b', bg: 'rgba(100,116,139,0.1)', border: 'rgba(100,116,139,0.25)' }
}

function SourceTypeBadge({ sourceType, size }) {
  const style = SOURCE_TYPE_STYLES[sourceType] || SOURCE_TYPE_STYLES.unknown
  const fontSize = size === 'small' ? 9 : 10
  return React.createElement('span', {
    title: `Source: ${sourceType || 'unknown'} — ${style.label}${sourceType === 'heuristic' ? ' (Rule-based, no AI/LLM involved)' : sourceType === 'template' ? ' (Static fallback, no AI)' : sourceType === 'ai' ? ' (AI/LLM generated)' : sourceType === 'hybrid' ? ' (AI attempted with rule-based fallback)' : ''}`,
    style: {
      display: 'inline-block', padding: `${size === 'small' ? '1px' : '2px'} ${size === 'small' ? '6px' : '10px'}`,
      borderRadius: 4, fontSize, fontWeight: 600, letterSpacing: '0.3px',
      color: style.color, background: style.bg, border: `1px solid ${style.border}`,
      textTransform: 'uppercase', whiteSpace: 'nowrap'
    }
  }, style.label)
}

function extractSourceType(preview) {
  if (!preview) return 'unknown'
  if (preview._sourceType) return preview._sourceType
  if (preview._provenance?._sourceType) return preview._provenance._sourceType
  if (preview._source === 'ai' || preview._provenance?._source === 'ai') return 'ai'
  if (preview._nonAIBased && preview._templateBased) return 'template'
  if (preview._nonAIBased && preview._heuristicMethod) return 'heuristic'
  if (preview._nonAIBased) return 'heuristic'
  if (preview._degraded) return 'degraded'
  return 'unknown'
}

function StatusMessage({ icon, text, subtext, color }) {
  return React.createElement('div', { style: { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 40 } },
    icon && React.createElement('div', { style: { fontSize: 28 } }, icon),
    React.createElement('p', { style: { color: color || '#94a3b8', fontSize: 12, textAlign: 'center', maxWidth: 320, lineHeight: 1.5, margin: 0 } }, text),
    subtext && React.createElement('p', { style: { color: '#475569', fontSize: 11, textAlign: 'center', margin: 0 } }, subtext)
  )
}

export default function PreviewPanel() {
  const { state } = usePlugin()
  const { aeSnapshotUrl, aeCompName, aeLayerCount, aeKeyframeCount, aeCompDuration, previewReady } = useWorkflowStore()
  const isDesignStage = state.stage === 2
  const preview = isDesignStage ? state.designPreview : state.motionPreview
  const currentSnapshotUrl = aeSnapshotUrl ? `${BACKEND_URL}${aeSnapshotUrl}` : null

  if (state.mockMode && !currentSnapshotUrl) {
    return React.createElement(StatusMessage, {
      icon: '\u26A0',
      text: 'After Effects not connected',
      subtext: 'Running in preview mode. Open After Effects with the Motionix Pro panel to see real AE snapshots.',
      color: '#f59e0b'
    })
  }

  if (state.isGenerating) {
    return React.createElement('div', { style: { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 40 } },
      React.createElement('div', { style: { width: 32, height: 32, border: '3px solid rgba(59,130,246,0.2)', borderTopColor: '#3b82f6', borderRadius: '50%', animation: 'spin 0.8s linear infinite' } }),
      React.createElement('div', { style: { textAlign: 'center' } },
        React.createElement('p', { style: { color: '#94a3b8', fontSize: 12, margin: '0 0 4px' } }, 'Generating cinematic preview...'),
        React.createElement('p', { style: { color: '#475569', fontSize: 11, margin: 0 } }, state.pipelineProgress ? Object.entries(state.pipelineProgress).find(([,v]) => v === 'running')?.[0]?.replace(/_/g, ' ') : '')
      ),
      React.createElement(LoadingShimmer, null)
    )
  }

  if (!preview && !currentSnapshotUrl) {
    return React.createElement(StatusMessage, {
      icon: isDesignStage ? '\uD83C\uDFA8' : '\uD83C\uDFAC',
      text: isDesignStage ? 'Design preview not yet generated.' : 'Approve design first, then motion preview will be generated.',
      subtext: isDesignStage ? 'Enter your creative brief and click Generate.' : 'Navigate back to Stage 2 to adjust design.',
      color: '#475569'
    })
  }

  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 16 } },
    currentSnapshotUrl && React.createElement('div', { className: 'glass-panel', style: { padding: 12 } },
      React.createElement('h3', { style: { margin: 0, color: '#e2e8f0', fontSize: 13, marginBottom: 10 } }, 'Real AE Snapshot'),
      React.createElement('div', { style: { borderRadius: 8, overflow: 'hidden', border: '1px solid rgba(148,163,184,0.1)', background: '#000', height: 200 } },
        React.createElement('img', {
          src: currentSnapshotUrl,
          alt: 'AE Preview',
          style: { width: '100%', height: '100%', objectFit: 'contain' },
          onError: (e) => { e.target.style.display = 'none'; e.target.parentNode.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#475569;font-size:11px">Snapshot not available</div>' }
        })
      ),
      aeCompName && React.createElement('div', { style: { marginTop: 8, display: 'flex', gap: 12, fontSize: 10, color: '#64748b' } },
        React.createElement('span', null, `Comp: ${aeCompName}`),
        React.createElement('span', null, `${aeLayerCount} layers`),
        React.createElement('span', null, `${aeKeyframeCount} keyframes`),
        React.createElement('span', null, `${Math.round(aeCompDuration || 0)}s`)
      )
    ),
    isDesignStage && preview ? renderDesignPreview(preview) : null,
    !isDesignStage && preview ? renderMotionPreview(preview) : null
  )
}

function renderDesignPreview(design) {
  return React.createElement(React.Fragment, null,
    React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' } },
      React.createElement(SourceTypeBadge, { sourceType: extractSourceType(design), size: 'small' }),
      design._heuristicMethod && React.createElement('span', { style: { fontSize: 9, color: '#64748b' } }, `Method: ${design._heuristicMethod}`),
      design._heuristicNote && React.createElement('span', { style: { fontSize: 9, color: '#f59e0b', fontStyle: 'italic' } }, design._heuristicNote),
      design._provenance?._provider && React.createElement('span', { style: { fontSize: 9, color: '#64748b' } }, `Provider: ${design._provenance._provider}`),
      design._provenance?._model && React.createElement('span', { style: { fontSize: 9, color: '#64748b' } }, `Model: ${design._provenance._model}`)
    ),
    React.createElement('div', { className: 'glass-panel', style: { padding: 16 } },
      React.createElement('h3', { style: { margin: 0, color: '#e2e8f0', fontSize: 13, marginBottom: 12 } }, 'Composition'),
      React.createElement('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12 } },
        design.composition
          ? React.createElement('div', null,
              React.createElement('div', { style: { color: '#475569', marginBottom: 4 } }, 'Layout'),
              React.createElement('div', { style: { color: '#94a3b8' } }, design.composition.layout || 'centered')
            )
          : null,
        design.composition?.depth
          ? React.createElement('div', null,
              React.createElement('div', { style: { color: '#475569', marginBottom: 4 } }, 'Depth'),
              React.createElement('div', { style: { color: '#94a3b8' } }, design.composition.depth)
            )
          : null
      )
    ),
    design.color
      ? React.createElement('div', { className: 'glass-panel', style: { padding: 16 } },
          React.createElement('h3', { style: { margin: 0, color: '#e2e8f0', fontSize: 13, marginBottom: 12 } }, 'Color Palette'),
          React.createElement('div', { style: { display: 'flex', gap: 8 } },
            ...Object.entries(design.color).slice(0, 5).map(([k, v]) =>
              typeof v === 'string'
                ? React.createElement('div', { key: k, style: { textAlign: 'center' } },
                    React.createElement('div', { style: { width: 32, height: 32, borderRadius: 6, background: v, border: '1px solid rgba(255,255,255,0.1)', marginBottom: 4 } }),
                    React.createElement('div', { style: { fontSize: 9, color: '#475569' } }, k)
                  )
                : null
            )
          )
        )
      : null,
    design.typography
      ? React.createElement('div', { className: 'glass-panel', style: { padding: 16 } },
          React.createElement('h3', { style: { margin: 0, color: '#e2e8f0', fontSize: 13, marginBottom: 12 } }, 'Typography'),
          React.createElement('div', { style: { fontSize: 12, color: '#94a3b8' } }, design.typography.style || 'modern-premium'),
          design.typography.fontHierarchy
            ? React.createElement('div', { style: { marginTop: 4, display: 'flex', gap: 4 } },
                ...design.typography.fontHierarchy.map((f, i) =>
                  React.createElement('span', { key: i, style: { padding: '2px 8px', borderRadius: 4, fontSize: 10, background: 'rgba(148,163,184,0.08)', color: '#64748b' } }, f)
                )
              )
            : null
        )
      : null,
    design.metadata
      ? React.createElement('div', { className: 'glass-panel', style: { padding: 16 } },
          React.createElement('div', { style: { display: 'flex', gap: 12, fontSize: 11, color: '#475569' } },
            design.metadata.vibe ? React.createElement('span', null, `Vibe: ${design.metadata.vibe}`) : null,
            design.metadata.era ? React.createElement('span', null, `Era: ${design.metadata.era}`) : null,
            design.metadata.inspiration ? React.createElement('span', null, `Inspiration: ${design.metadata.inspiration}`) : null
          )
        )
      : null,
    design.references
      ? React.createElement('div', { className: 'glass-panel', style: { padding: 12 } },
          React.createElement('div', { style: { fontSize: 11, color: '#475569', marginBottom: 6 } }, 'Reference Sources'),
          React.createElement('div', { style: { display: 'flex', gap: 4, flexWrap: 'wrap' } },
            ...design.references.slice(0, 5).map((ref, i) =>
              React.createElement('span', { key: i, style: { padding: '2px 6px', borderRadius: 4, fontSize: 10, background: 'rgba(34,211,238,0.06)', color: '#22d3ee' } }, ref)
            )
          )
        )
      : null
  )
}

function renderMotionPreview(motion) {
  return React.createElement(React.Fragment, null,
    React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' } },
      React.createElement(SourceTypeBadge, { sourceType: extractSourceType(motion), size: 'small' }),
      motion._heuristicMethod && React.createElement('span', { style: { fontSize: 9, color: '#64748b' } }, `Method: ${motion._heuristicMethod}`),
      motion._heuristicNote && React.createElement('span', { style: { fontSize: 9, color: '#f59e0b', fontStyle: 'italic' } }, motion._heuristicNote),
      motion._provenance?._provider && React.createElement('span', { style: { fontSize: 9, color: '#64748b' } }, `Provider: ${motion._provenance._provider}`),
      motion._provenance?._model && React.createElement('span', { style: { fontSize: 9, color: '#64748b' } }, `Model: ${motion._provenance._model}`)
    ),
    React.createElement('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 } },
      React.createElement('div', { className: 'glass-panel', style: { padding: 12, textAlign: 'center' } },
        React.createElement('div', { style: { fontSize: 10, color: '#475569', marginBottom: 4 } }, 'Pacing'),
        React.createElement('div', { style: { fontSize: 13, color: '#22d3ee', fontWeight: 600 } }, motion.pacing?.rhythm || 'cinematic'),
        React.createElement('div', { style: { fontSize: 10, color: '#475569', marginTop: 2 } }, `${(motion.pacing?.energy * 100 || 0).toFixed(0)}% energy`)
      ),
      React.createElement('div', { className: 'glass-panel', style: { padding: 12, textAlign: 'center' } },
        React.createElement('div', { style: { fontSize: 10, color: '#475569', marginBottom: 4 } }, 'Duration'),
        React.createElement('div', { style: { fontSize: 13, color: '#22d3ee', fontWeight: 600 } }, `${(motion.timing?.sceneDuration || 0).toFixed(1)}s`),
        React.createElement('div', { style: { fontSize: 10, color: '#475569', marginTop: 2 } }, `${motion.timing?.stagger || 0}ms stagger`)
      ),
      React.createElement('div', { className: 'glass-panel', style: { padding: 12, textAlign: 'center' } },
        React.createElement('div', { style: { fontSize: 10, color: '#475569', marginBottom: 4 } }, 'Camera'),
        React.createElement('div', { style: { fontSize: 13, color: '#22d3ee', fontWeight: 600 } }, motion.camera?.style || 'cinematic'),
        React.createElement('div', { style: { fontSize: 10, color: '#475569', marginTop: 2 } }, `${motion.camera?.depth || 0}mm, ${motion.camera?.aperture || 0}f`)
      )
    ),
    motion.transitions
      ? React.createElement('div', { className: 'glass-panel', style: { padding: 16 } },
          React.createElement('h3', { style: { margin: 0, color: '#e2e8f0', fontSize: 13, marginBottom: 8 } }, 'Transitions'),
          React.createElement('div', { style: { display: 'flex', gap: 4, flexWrap: 'wrap' } },
            ...motion.transitions.map((t, i) =>
              React.createElement('span', { key: i, style: { padding: '3px 10px', borderRadius: 4, fontSize: 10, background: 'rgba(59,130,246,0.1)', color: '#60a5fa', border: '1px solid rgba(59,130,246,0.2)' } },
                t.type || t, ` ${t.duration ? `${t.duration}s` : ''}`
              )
            )
          )
        )
      : null,
    motion.keyframes
      ? React.createElement('div', { className: 'glass-panel', style: { padding: 16 } },
          React.createElement('h3', { style: { margin: 0, color: '#e2e8f0', fontSize: 13, marginBottom: 8 } }, 'Keyframes'),
          React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
            ...motion.keyframes.slice(0, 5).map((kf, i) =>
              React.createElement('div', { key: i, style: { display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#94a3b8', padding: '4px 0', borderBottom: '1px solid rgba(148,163,184,0.06)' } },
                React.createElement('span', null, kf.label || `Key ${i + 1}`),
                React.createElement('span', { style: { color: '#475569' } }, `t=${kf.time}s`)
              )
            )
          )
        )
      : null,
    motion.effects
      ? React.createElement('div', { className: 'glass-panel', style: { padding: 12 } },
          React.createElement('div', { style: { fontSize: 11, color: '#475569', marginBottom: 6 } }, 'Effects'),
          React.createElement('div', { style: { display: 'flex', gap: 4, flexWrap: 'wrap' } },
            ...motion.effects.map((eff, i) =>
              React.createElement('span', { key: i, style: { padding: '2px 8px', borderRadius: 4, fontSize: 10, background: 'rgba(148,163,184,0.06)', color: '#64748b' } }, eff)
            )
          )
        )
      : null
  )
}
