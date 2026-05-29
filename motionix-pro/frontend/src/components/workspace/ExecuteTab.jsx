import React, { useState, useCallback, useRef, useEffect } from 'react'
import { useWorkflowStore } from '../../stores/useWorkflowStore'
import { usePlugin } from '../../contexts/PluginContext'
import { usePluginBridge } from '../../hooks/usePluginBridge'

const AE_EXECUTION_STAGES = [
  { id: 'connect', label: 'After Effects session check', icon: '\u25C9', duration: 0 },
  { id: 'generating_jsx', label: 'Generating JSX for AE execution', icon: '\u2699', duration: 0 },
  { id: 'compositing', label: 'Creating composition in After Effects', icon: '\uD83C\uDFAC', duration: 0 },
  { id: 'layers', label: 'Creating cinematic layers', icon: '\uD83E\uDEAA', duration: 0 },
  { id: 'easing', label: 'Applying easing profiles', icon: '\u2728', duration: 0 },
  { id: 'snapshot', label: 'Generating AE preview snapshot', icon: '\uD83D\uDCF7', duration: 0 },
  { id: 'complete', label: 'Export ready - composition complete', icon: '\u2714', duration: 0 }
]

const EXECUTE_ACTIONS = [
  { id: 'execute_ae', label: 'Execute in AE', desc: 'AI generates real composition inside After Effects via plugin bridge', icon: '\u26A1', primary: true },
  { id: 'export_composition', label: 'Export Composition', desc: 'Export full scene data for After Effects', icon: '\u2193', primary: false },
  { id: 'preview_render', label: 'Preview Render', desc: 'Generate a preview render of the composition', icon: '\u25B6', primary: false }
]

const BACKEND_URL = 'http://localhost:3001'

export default function ExecuteTab() {
  const { state } = usePlugin()
  const store = useWorkflowStore()
  const { scenes, aeSnapshotUrl, aeHierarchy, aeCompName, aeCompWidth, aeCompHeight, aeCompDuration, aeLayerCount, aeKeyframeCount, previewReady } = store
  const { executeInAE, fetchAeSnapshot, fetchAeHierarchy } = usePluginBridge()
  const [executing, setExecuting] = useState(false)
  const [completed, setCompleted] = useState(false)
  const [failed, setFailed] = useState(false)
  const [currentStageIndex, setCurrentStageIndex] = useState(-1)
  const [activeStage, setActiveStage] = useState(null)
  const [stageStatus, setStageStatus] = useState({})
  const [selectedAction, setSelectedAction] = useState(null)
  const [logMessages, setLogMessages] = useState([])
  const [execResult, setExecResult] = useState(null)
  const [localSnapshotUrl, setLocalSnapshotUrl] = useState(null)
  const logEndRef = useRef(null)

  useEffect(() => {
    if (logEndRef.current) {
      logEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [logMessages])

  const addLog = useCallback((msg) => {
    setLogMessages(prev => [...prev, msg])
  }, [])

  const formatScenesForExecution = useCallback(() => {
    return (scenes || []).map(scene => ({
      name: scene.name || 'Scene',
      layers: (scene.layers || []).map((l, i) => ({
        type: l.type || 'text',
        name: l.label || l.name || 'Layer ' + (i + 1),
        text: l.label || l.text || '',
        fontSize: l.fontSize || 48,
        fontFamily: l.fontFamily || 'Arial',
        fillColor: l.fillColor || [1, 1, 1],
        position: [960 + (l.x || 0), 540 + (l.y || 0)],
        opacity: scene.opacity !== undefined ? Math.round(scene.opacity * 100) : 100
      })),
      keyframes: (scene.layers || []).map((l, i) => ({
        layerIndex: i + 1,
        property: 'opacity',
        keyframes: [
          { time: 0, value: 0 },
          { time: 0.5, value: scene.opacity !== undefined ? Math.round(scene.opacity * 100) : 100, easing: { inInfluence: 60, inSpeed: 50, outInfluence: 60, outSpeed: 50 } }
        ]
      }))
    }))
  }, [scenes])

  const startExecution = useCallback(async () => {
    setExecuting(true)
    setCompleted(false)
    setFailed(false)
    setCurrentStageIndex(0)
    setStageStatus({ connect: 'running' })
    setLogMessages([])
    setExecResult(null)
    setLocalSnapshotUrl(null)

    try {
      addLog('Preparing scene data for AE execution...')
      const executionScenes = formatScenesForExecution()

      if (!executionScenes.length) {
        addLog('No scenes to execute. Generate scenes first.')
        setFailed(true)
        setExecuting(false)
        return
      }

      addLog(`Sending ${executionScenes.length} scenes to backend...`)
      const compSettings = {
        name: 'Motionix Pro Composition',
        width: 1920,
        height: 1080,
        duration: Math.max(5, executionScenes.length * 3),
        frameRate: 30,
        bgColor: [0.02, 0.02, 0.06]
      }

      setStageStatus({ connect: 'completed', generating_jsx: 'running' })

      const result = await executeInAE(executionScenes, compSettings, (eventType, eventData) => {
        const msg = eventData?.data?.message || ''
        const stageId = eventType

        if (eventType === 'connected') {
          setCurrentStageIndex(0)
          setStageStatus({ connect: 'completed' })
          addLog('Connected to AE plugin bridge...')
        } else if (eventType === 'generating_jsx') {
          setCurrentStageIndex(1)
          setStageStatus(prev => ({ ...prev, generating_jsx: 'completed', compositing: 'running' }))
          addLog(msg || 'Generating JSX script...')
        } else if (eventType === 'creating_composition') {
          setCurrentStageIndex(2)
          setStageStatus(prev => ({ ...prev, compositing: 'completed', layers: 'running' }))
          addLog(msg || 'Composition created in After Effects')
        } else if (eventType === 'creating_layers') {
          setCurrentStageIndex(3)
          const lc = eventData?.data?.layerCount || ''
          setStageStatus(prev => ({ ...prev, layers: 'completed', easing: 'running' }))
          addLog(msg || `Layers added: ${lc}`)
        } else if (eventType === 'applying_easing') {
          setCurrentStageIndex(4)
          const kc = eventData?.data?.keyframeCount || ''
          setStageStatus(prev => ({ ...prev, easing: 'completed', snapshot: 'running' }))
          addLog(msg || `Keyframes with easing: ${kc}`)
        } else if (eventType === 'generating_snapshot') {
          setCurrentStageIndex(5)
          addLog(msg || 'Generating preview snapshot from AE...')
        } else if (eventType === 'exporting_preview') {
          const url = eventData?.data?.url || ''
          if (url) setLocalSnapshotUrl(`${BACKEND_URL}${url}`)
          addLog(msg || 'Preview snapshot ready')
        } else if (eventType === 'completed') {
          setCurrentStageIndex(6)
          setStageStatus(prev => ({ ...prev, snapshot: 'completed', complete: 'completed' }))
          setActiveStage(null)
          addLog('AE execution completed successfully')
        } else if (eventType === 'error') {
          addLog(`Error: ${msg}`)
        }
      })

      if (result && result.success) {
        setExecResult(result)
        setCompleted(true)
        setExecuting(false)
        if (result.snapshot?.url) {
          setLocalSnapshotUrl(`${BACKEND_URL}${result.snapshot.url}`)
        }
        addLog(`AE execution successful - ${result.stats?.compName || 'Composition created'}`)
        addLog(`Layers: ${result.stats?.layerCount || 0}, Keyframes: ${result.stats?.keyframeCount || 0}`)
      } else {
        setFailed(true)
        setExecuting(false)
        setStageStatus({ connect: 'failed' })
        addLog(`AE execution failed: ${result?.error || 'Unknown error'}`)
        if (result?.error?.includes('not connected')) {
          addLog('Make sure After Effects is running with the Motionix Pro plugin panel open')
        }
      }
    } catch (err) {
      setFailed(true)
      setExecuting(false)
      setStageStatus({ connect: 'failed' })
      addLog(`Execution error: ${err.message}`)
    }
  }, [formatScenesForExecution, executeInAE, addLog])

  const handleAction = (actionId) => {
    setSelectedAction(actionId)
    if (actionId === 'execute_ae') {
      startExecution()
    }
  }

  const handleReset = () => {
    setExecuting(false)
    setCompleted(false)
    setFailed(false)
    setCurrentStageIndex(-1)
    setActiveStage(null)
    setStageStatus({})
    setSelectedAction(null)
    setLogMessages([])
    setExecResult(null)
    setLocalSnapshotUrl(null)
  }

  const handleRefreshSnapshot = async () => {
    addLog('Refreshing snapshot from AE...')
    const result = await fetchAeSnapshot(aeCompName || '')
    if (result) {
      setLocalSnapshotUrl(`${BACKEND_URL}${result.url}`)
      addLog('Snapshot refreshed')
    } else {
      addLog('Snapshot refresh failed - is AE connected?')
    }
  }

  const handleRefreshHierarchy = async () => {
    addLog('Refreshing hierarchy from AE...')
    const result = await fetchAeHierarchy(aeCompName || '')
    if (result) {
      addLog(`Hierarchy: ${result.layerCount} layers in ${result.compName}`)
    } else {
      addLog('Hierarchy refresh failed - is AE connected?')
    }
  }

  const completedStages = Object.values(stageStatus).filter(s => s === 'completed').length

  const currentSnapshotUrl = localSnapshotUrl || (aeSnapshotUrl ? `${BACKEND_URL}${aeSnapshotUrl}` : null)

  const countHierarchyItems = (nodes) => {
    let count = 0
    for (const n of nodes) {
      count++
      if (n.items) count += countHierarchyItems(n.items)
    }
    return count
  }

  const displayHierarchy = (() => {
    const hier = aeHierarchy || (execResult?.hierarchy)
    if (hier && hier.layers) {
      return [
        { level: 0, label: hier.compName || 'Composition', icon: '\uD83C\uDFAC', items: [
          { level: 1, label: `${hier.compWidth || 1920}x${hier.compHeight || 1080} @ ${Math.round(hier.compDuration || 0)}s`, icon: '\uD83D\uDCC1', items: [
            { level: 2, label: `${hier.layerCount} layers created`, icon: '\uD83E\uDEAA' },
            { level: 2, label: `${hier.layers.filter(l => l.properties?.length > 0).length} animated layers`, icon: '\uD83D\uDD17' }
          ]}
        ]}
      ]
    }
    const lc = aeLayerCount || execResult?.stats?.layerCount || 0
    const kc = aeKeyframeCount || execResult?.stats?.keyframeCount || 0
    const cn = aeCompName || execResult?.stats?.compName || ''
    const dur = aeCompDuration || execResult?.stats?.compDuration || 0
    if (lc > 0) {
      return [
        { level: 0, label: cn || 'Motionix Composition', icon: '\uD83C\uDFAC', items: [
          { level: 1, label: `${aeCompWidth || 1920}x${aeCompHeight || 1080} @ ${Math.round(dur)}s`, icon: '\uD83D\uDCC1', items: [
            { level: 2, label: `${lc} layers created`, icon: '\uD83E\uDEAA' },
            { level: 2, label: `${kc} keyframes applied`, icon: '\uD83D\uDD17' }
          ]}
        ]}
      ]
    }
    return [
      { level: 0, label: 'Main Composition', icon: '\uD83C\uDFAC', items: [
        { level: 1, label: `${(scenes || []).length} scenes`, icon: '\uD83D\uDCC1', items: [
          { level: 2, label: `${(scenes || []).reduce((s, sc) => s + (sc.layers?.length || 0), 0)} layers`, icon: '\uD83E\uDEAA' },
          { level: 2, label: 'Keyframes & easing', icon: '\uD83D\uDD17' }
        ]}
      ]}
    ]
  })()

  const [revealedHierarchy, setRevealedHierarchy] = useState(0)

  useEffect(() => {
    if (completed) {
      const timer = setInterval(() => {
        setRevealedHierarchy(prev => {
          const total = countHierarchyItems(displayHierarchy)
          if (prev >= total) { clearInterval(timer); return total }
          return prev + 1
        })
      }, 150)
      return () => clearInterval(timer)
    } else {
      setRevealedHierarchy(0)
    }
  }, [completed, displayHierarchy])

  function renderHierarchy(nodes, depth = 0, startIdx = { current: 0 }) {
    return nodes.map((node, i) => {
      const idx = startIdx.current++
      const isRevealed = completed && idx < revealedHierarchy
      const isRevealing = completed && idx === revealedHierarchy - 1
      if (completed && idx >= revealedHierarchy) return null
      return React.createElement(React.Fragment, { key: `${depth}-${i}` },
        React.createElement('div', {
          style: {
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '3px 6px', paddingLeft: 12 + depth * 16,
            borderRadius: 4,
            background: depth === 0 ? 'rgba(59,130,246,0.06)' : 'transparent',
            animation: completed && isRevealing ? 'hierarchyReveal 0.3s ease' : 'none',
            opacity: isRevealed ? 1 : 0.6,
            fontSize: depth === 0 ? 10 : depth === 1 ? 9 : 8,
            color: depth === 0 ? '#e2e8f0' : depth === 1 ? '#94a3b8' : '#64748b',
            fontWeight: depth <= 1 ? 500 : 400
          }
        },
          React.createElement('div', { style: { fontSize: depth === 0 ? 12 : 10, flexShrink: 0 } }, node.icon || '\u2502'),
          React.createElement('span', null, node.label),
          depth === 1 && React.createElement('span', { style: { fontSize: 8, color: '#475569', marginLeft: 4 } }, `(${node.items?.length || 0})`)
        ),
        node.items && renderHierarchy(node.items, depth + 1, startIdx)
      )
    })
  }

  const summaryMessage = completed && (aeHierarchy || execResult?.stats)
    ? `Real AE composition built: ${aeLayerCount || execResult?.stats?.layerCount || 0} cinematic layers with ${aeKeyframeCount || execResult?.stats?.keyframeCount || 0} keyframes, easing profiles, and organized hierarchy inside the active After Effects composition.`
    : failed
      ? 'AE execution failed. Ensure After Effects is running with the Motionix Pro plugin panel open and the plugin bridge is connected.'
      : state.mockMode
        ? 'Preview mode: After Effects is not connected. Open After Effects with the Motionix Pro panel to enable real AE execution.'
        : 'AI will generate scenes and execute them in After Effects through the real-time plugin bridge.'

  return React.createElement('div', {
    style: {
      display: 'flex', flex: 1, overflow: 'hidden', minHeight: 0,
      gap: 12, padding: '12px 20px',
      maxWidth: 1400, margin: '0 auto',
      flexDirection: 'row',
      background: 'radial-gradient(ellipse at 60% 40%, rgba(59,130,246,0.03) 0%, transparent 50%)'
    }
  },
    React.createElement('div', {
      style: {
        flex: '0 0 58%', display: 'flex', flexDirection: 'column',
        gap: 10, overflow: 'hidden'
      }
    },
      React.createElement('div', {
        style: {
          flex: 1, display: 'flex', flexDirection: 'column',
          background: 'rgba(0,0,0,0.35)', borderRadius: 12,
          border: '1px solid var(--border-default)',
          overflow: 'hidden', minHeight: 320
        }
      },
        React.createElement('div', {
          style: {
            padding: '12px 16px',
            borderBottom: '1px solid rgba(148,163,184,0.06)',
            display: 'flex', alignItems: 'center', gap: 10,
            flexShrink: 0
          }
        },
          React.createElement('span', { style: { fontSize: 11, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 600 } },
            executing ? 'AE Execution in Progress' : completed ? 'Execution Complete' : failed ? 'Execution Failed' : 'AE Autonomous Execution'
          ),
          React.createElement('div', { style: { flex: 1 } }),
          executing && React.createElement('span', { style: { fontSize: 10, color: '#22d3ee', fontWeight: 500 } },
            `${completedStages} / ${AE_EXECUTION_STAGES.length}`
          ),
          completed && React.createElement('span', { style: { fontSize: 10, color: '#22c55e', fontWeight: 600 } },
            '\u2714 All stages complete'
          ),
          failed && React.createElement('span', { style: { fontSize: 10, color: '#ef4444', fontWeight: 600 } },
            '\u2716 Execution failed'
          )
        ),
        React.createElement('div', {
          style: {
            display: 'flex', flex: 1, overflow: 'hidden'
          }
        },
          React.createElement('div', {
            style: {
              flex: '0 0 60%', overflow: 'auto', padding: '8px 10px',
              display: 'flex', flexDirection: 'column', gap: 3,
              borderRight: '1px solid rgba(148,163,184,0.04)'
            }
          },
            AE_EXECUTION_STAGES.map((stage, i) => {
              const status = stageStatus[stage.id]
              const isActive = i === currentStageIndex && (status === 'completed' || status === 'running') && executing
              const isDone = status === 'completed'
              const isPending = !status && !isDone

              return React.createElement('div', {
                key: stage.id,
                style: {
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '6px 8px', borderRadius: 6,
                  background: isActive ? 'rgba(59,130,246,0.08)' : isDone ? 'rgba(34,197,94,0.03)' : isPending ? 'transparent' : 'rgba(239,68,68,0.03)',
                  opacity: isPending ? 0.35 : 1,
                  transition: 'all 0.2s ease'
                }
              },
                React.createElement('div', {
                  style: {
                    width: 20, height: 20, borderRadius: '50%',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 8,
                    background: isDone ? 'rgba(34,197,94,0.15)' : isActive ? 'rgba(59,130,246,0.15)' : isPending ? 'rgba(148,163,184,0.06)' : 'rgba(239,68,68,0.15)',
                    color: isDone ? '#22c55e' : isActive ? '#60a5fa' : isPending ? '#475569' : '#ef4444',
                    border: isDone ? '1px solid rgba(34,197,94,0.25)' : isActive ? '1px solid rgba(59,130,246,0.25)' : isPending ? '1px solid rgba(148,163,184,0.1)' : '1px solid rgba(239,68,68,0.25)',
                    flexShrink: 0
                  }
                },
                  isDone ? '\u2713' : isActive && status === 'running' ? '\u25B6' : String(i + 1)
                ),
                React.createElement('span', {
                  style: {
                    flex: 1, fontSize: 10,
                    color: isDone ? '#94a3b8' : isActive ? '#e2e8f0' : isPending ? '#475569' : '#ef4444',
                    fontWeight: isActive ? 600 : 400,
                    letterSpacing: 0.2
                  }
                }, stage.label),
                isActive && React.createElement('div', {
                  style: {
                    width: 14, height: 14, borderRadius: '50%',
                    border: '2px solid rgba(59,130,246,0.3)',
                    borderTopColor: '#60a5fa',
                    animation: 'spin 0.6s linear infinite',
                    boxShadow: '0 0 8px rgba(59,130,246,0.1)'
                  }
                })
              )
            })
          ),
          React.createElement('div', {
            style: {
              flex: '0 0 40%', overflow: 'auto', padding: '10px 12px',
              display: 'flex', flexDirection: 'column', gap: 2
            }
          },
            React.createElement('div', { style: { fontSize: 9, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8, fontWeight: 500 } },
              completed && (aeHierarchy || execResult?.stats) ? 'Real AE Composition' : 'AE Hierarchy'
            ),
            renderHierarchy(displayHierarchy, 0, { current: 0 })
          )
        ),
        completed && currentSnapshotUrl && React.createElement('div', {
          style: {
            padding: '10px 16px',
            borderTop: '1px solid rgba(34,197,94,0.12)',
            background: 'rgba(34,197,94,0.04)',
            display: 'flex', flexDirection: 'column', gap: 8,
            flexShrink: 0
          }
        },
          React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
            React.createElement('span', { style: { color: '#22c55e', fontSize: 14 } }, '\u2714'),
            React.createElement('span', { style: { fontSize: 11, color: '#22c55e', fontWeight: 600 } },
              'Real AE Preview Snapshot'
            ),
            React.createElement('div', { style: { flex: 1 } }),
            React.createElement('button', {
              onClick: handleRefreshSnapshot,
              style: { padding: '3px 10px', borderRadius: 6, border: '1px solid rgba(148,163,184,0.15)', background: 'transparent', color: '#94a3b8', cursor: 'pointer', fontSize: 9, fontFamily: 'inherit' }
            }, '\u21BB Refresh'),
            React.createElement('button', {
              onClick: handleReset,
              style: { padding: '3px 10px', borderRadius: 6, border: '1px solid rgba(148,163,184,0.15)', background: 'transparent', color: '#94a3b8', cursor: 'pointer', fontSize: 9, fontFamily: 'inherit' }
            }, 'Reset')
          ),
          React.createElement('div', {
            style: {
              borderRadius: 8, overflow: 'hidden',
              border: '1px solid rgba(148,163,184,0.1)',
              background: '#000', position: 'relative',
              height: 180
            }
          },
            React.createElement('img', {
              src: currentSnapshotUrl,
              alt: 'AE Preview Snapshot',
              style: { width: '100%', height: '100%', objectFit: 'contain' },
              onError: (e) => { e.target.style.display = 'none'; e.target.parentNode.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#475569;font-size:11px">Preview snapshot unavailable</div>' }
            })
          )
        ),
        completed && execResult?.stats && !currentSnapshotUrl && React.createElement('div', {
          style: {
            padding: '14px 16px',
            borderTop: '1px solid rgba(34,197,94,0.12)',
            background: 'rgba(34,197,94,0.04)',
            display: 'flex', flexDirection: 'column', gap: 10,
            flexShrink: 0
          }
        },
          React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
            React.createElement('span', { style: { color: '#22c55e', fontSize: 16 } }, '\u2714'),
            React.createElement('span', { style: { fontSize: 12, color: '#22c55e', fontWeight: 600 } },
              'Composition built successfully inside After Effects'
            ),
            React.createElement('div', { style: { flex: 1 } }),
            React.createElement('button', {
              onClick: handleRefreshSnapshot,
              style: { padding: '4px 10px', borderRadius: 6, border: '1px solid rgba(148,163,184,0.15)', background: 'transparent', color: '#94a3b8', cursor: 'pointer', fontSize: 9, fontFamily: 'inherit' }
            }, '\uD83D\uDCF7 Get Snapshot'),
            React.createElement('button', {
              onClick: handleReset,
              style: { padding: '4px 10px', borderRadius: 6, border: '1px solid rgba(148,163,184,0.15)', background: 'transparent', color: '#94a3b8', cursor: 'pointer', fontSize: 9, fontFamily: 'inherit' }
            }, 'Reset')
          ),
          React.createElement('div', {
            style: {
              padding: '10px 12px', borderRadius: 8,
              background: 'rgba(34,197,94,0.03)',
              border: '1px solid rgba(34,197,94,0.08)',
              display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8
            }
          },
            React.createElement('div', { style: { textAlign: 'center' } },
              React.createElement('div', { style: { fontSize: 20, color: '#22c55e', fontWeight: 700 } }, String(execResult.stats.layerCount || 0)),
              React.createElement('div', { style: { fontSize: 9, color: '#64748b', fontWeight: 500 } }, 'Layers')
            ),
            React.createElement('div', { style: { textAlign: 'center' } },
              React.createElement('div', { style: { fontSize: 20, color: '#22c55e', fontWeight: 700 } }, String(execResult.stats.keyframeCount || 0)),
              React.createElement('div', { style: { fontSize: 9, color: '#64748b', fontWeight: 500 } }, 'Keyframes')
            ),
            React.createElement('div', { style: { textAlign: 'center' } },
              React.createElement('div', { style: { fontSize: 20, color: '#22c55e', fontWeight: 700 } }, String(Math.round(execResult.stats.compDuration || 0)) + 's'),
              React.createElement('div', { style: { fontSize: 9, color: '#64748b', fontWeight: 500 } }, 'Duration')
            )
          )
        )
      ),
      React.createElement('div', {
        style: {
          display: 'flex', gap: 8, flexShrink: 0
        }
      },
        EXECUTE_ACTIONS.map(action =>
          React.createElement('button', {
            key: action.id,
            onClick: () => handleAction(action.id),
            disabled: executing || (action.id === 'execute_ae' && !state.executionAllowed),
            style: {
              flex: 1, padding: '12px 8px', borderRadius: 10,
              border: `1px solid ${selectedAction === action.id ? 'rgba(59,130,246,0.35)' : 'var(--border-default)'}`,
              background: action.primary
                ? selectedAction === action.id
                  ? 'linear-gradient(135deg, rgba(59,130,246,0.15), rgba(124,58,237,0.15))'
                  : 'linear-gradient(135deg, rgba(59,130,246,0.08), rgba(124,58,237,0.08))'
                : selectedAction === action.id ? 'rgba(59,130,246,0.08)' : 'rgba(22,22,56,0.35)',
              cursor: executing ? 'default' : (action.id === 'execute_ae' && !state.executionAllowed) ? 'not-allowed' : 'pointer',
              opacity: executing || (action.id === 'execute_ae' && !state.executionAllowed) ? 0.5 : 1,
              fontFamily: 'inherit', textAlign: 'center',
              transition: 'all 0.15s ease',
              position: 'relative',
              overflow: 'hidden'
            },
            onMouseEnter: (e) => { if (!executing && !(action.id === 'execute_ae' && !state.executionAllowed)) { e.currentTarget.style.borderColor = 'rgba(59,130,246,0.25)'; if (action.primary) e.currentTarget.style.boxShadow = '0 0 24px rgba(59,130,246,0.2)' } },
            onMouseLeave: (e) => { if (!executing && !(action.id === 'execute_ae' && !state.executionAllowed)) { e.currentTarget.style.borderColor = ''; e.currentTarget.style.boxShadow = '' } }
          },
            action.primary && !executing && !completed && React.createElement('div', {
              style: {
                position: 'absolute', inset: 0,
                background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.04), transparent)',
                backgroundSize: '200% 100%',
                animation: 'shimmer 2s ease-in-out infinite',
                pointerEvents: 'none'
              }
            }),
            React.createElement('div', { style: { fontSize: 20, marginBottom: 4 } }, action.icon),
            React.createElement('div', { style: { fontSize: 11, color: '#e2e8f0', fontWeight: 600 } }, action.label),
            React.createElement('div', { style: { fontSize: 9, color: '#64748b', marginTop: 3, lineHeight: 1.4 } }, action.desc)
          )
        )
      )
    ),
    React.createElement('div', {
      style: {
        flex: '0 0 42%', display: 'flex', flexDirection: 'column',
        gap: 10, overflow: 'hidden'
      }
    },
      React.createElement('div', {
        style: {
          background: 'rgba(22,22,56,0.45)', borderRadius: 10,
          border: '1px solid var(--border-default)',
          padding: 14, flexShrink: 0
        }
      },
        React.createElement('div', { style: { fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8, fontWeight: 500 } },
          executing ? `AE Execution - Real-time` : completed ? 'Composition Ready' : failed ? 'Execution Failed' : 'Ready for Execution'
        ),
        React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
          React.createElement('div', {
            style: {
              width: 10, height: 10, borderRadius: '50%',
              background: executing ? '#22c55e' : completed ? '#22d3ee' : failed ? '#ef4444' : state.mockMode ? '#f59e0b' : '#475569',
              boxShadow: executing || completed || failed || state.mockMode ? `0 0 14px ${executing ? 'rgba(34,197,94,0.5)' : completed ? 'rgba(34,211,238,0.5)' : failed ? 'rgba(239,68,68,0.5)' : 'rgba(245,158,11,0.5)'}` : 'none',
              animation: executing ? 'glowPulse 0.8s infinite' : 'none'
            }
          }),
          React.createElement('span', { style: { fontSize: 13, color: '#e2e8f0', fontWeight: 500 } },
            executing
              ? `Executing: ${AE_EXECUTION_STAGES[currentStageIndex]?.label || '...'}`
              : completed
                ? 'Composition built successfully in AE'
                : failed
                  ? 'Failed to execute in AE'
                  : state.mockMode
                    ? 'After Effects Not Connected — Preview Mode'
                    : 'Ready — AE Connected'
          ),
          React.createElement('div', { style: { flex: 1 } }),
          executing && React.createElement('button', {
            onClick: handleReset,
            style: {
              padding: '3px 10px', borderRadius: 6, border: '1px solid rgba(239,68,68,0.3)',
              background: 'rgba(239,68,68,0.1)', color: '#ef4444',
              cursor: 'pointer', fontSize: 9, fontFamily: 'inherit', fontWeight: 500
            }
          }, 'Cancel')
        ),
        (executing || completed || failed) && React.createElement('div', {
          style: {
            marginTop: 10, height: 4, borderRadius: 2,
            background: 'rgba(148,163,184,0.1)',
            overflow: 'hidden'
          }
        },
          React.createElement('div', {
            style: {
              height: '100%',
              width: failed ? '100%' : `${(completedStages / AE_EXECUTION_STAGES.length) * 100}%`,
              background: failed ? 'linear-gradient(90deg, #ef4444, #dc2626)' : 'linear-gradient(90deg, #3b82f6, #22d3ee)',
              transition: 'width 0.4s ease',
              borderRadius: 2,
              boxShadow: failed ? '0 0 8px rgba(239,68,68,0.3)' : '0 0 8px rgba(59,130,246,0.3)'
            }
          })
        )
      ),
      React.createElement('div', {
        style: {
          background: 'rgba(22,22,56,0.45)', borderRadius: 10,
          border: '1px solid var(--border-default)',
          padding: 12, flexShrink: 0
        }
      },
        React.createElement('div', { style: { fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8, fontWeight: 500 } },
          'After Effects Integration'
        ),
        state.mockMode && React.createElement('div', {
          style: {
            padding: '8px 10px', borderRadius: 6, marginBottom: 8,
            background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.25)',
            display: 'flex', alignItems: 'center', gap: 8, fontSize: 10
          }
        },
          React.createElement('span', { style: { color: '#f59e0b', fontSize: 14 } }, '\u26A0'),
          React.createElement('span', { style: { color: '#fbbf24', lineHeight: 1.4 } },
            'After Effects not connected. Open After Effects with the Motionix Pro panel open to enable real execution.'
          )
        ),
        !state.executionAllowed && !state.mockMode && React.createElement('div', {
          style: {
            padding: '8px 10px', borderRadius: 6, marginBottom: 8,
            background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)',
            display: 'flex', alignItems: 'center', gap: 8, fontSize: 10
          }
        },
          React.createElement('span', { style: { color: '#ef4444', fontSize: 14 } }, '\u26A0'),
          React.createElement('span', { style: { color: '#fca5a5', lineHeight: 1.4 } },
            'AE plugin bridge disconnected. Execution requests will fail until reconnected.'
          )
        ),
        React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 5, fontSize: 11 } },
          React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between' } },
            React.createElement('span', { style: { color: '#64748b', fontWeight: 500 } }, 'Plugin Bridge'),
            React.createElement('span', { style: { color: completed || executing ? '#22c55e' : failed ? '#ef4444' : state.mockMode ? '#f59e0b' : '#64748b', fontWeight: 500 } },
              failed ? '\u25CF Failed' : executing ? '\u25CF Executing' : completed ? '\u25CF Connected' : state.mockMode ? '\u25CF Preview Mode' : '\u25CB Idle'
            )
          ),
          React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between' } },
            React.createElement('span', { style: { color: '#64748b', fontWeight: 500 } }, 'Pipeline'),
            React.createElement('span', { style: { color: '#94a3b8' } },
              completed ? 'JSX \u2192 evalScript \u2192 AE \u2192 Snapshot' : executing ? 'Streaming events via SSE...' : 'Ready'
            )
          ),
          React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between' } },
            React.createElement('span', { style: { color: '#64748b', fontWeight: 500 } }, 'Composition'),
            React.createElement('span', { style: { color: '#94a3b8' } },
              aeCompName || execResult?.stats?.compName || '1920x1080, 30fps'
            )
          ),
          React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between' } },
            React.createElement('span', { style: { color: '#64748b', fontWeight: 500 } }, 'Execution Mode'),
            React.createElement('span', { style: { color: state.mockMode ? '#f59e0b' : '#22d3ee', fontWeight: 500 } },
              state.mockMode ? 'Preview Mode (no AE)' : 'Real AE Plugin Bridge'
            )
          ),
          previewReady && React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between' } },
            React.createElement('span', { style: { color: '#64748b', fontWeight: 500 } }, 'Preview'),
            React.createElement('span', { style: { color: '#22c55e', fontWeight: 500 } }, '\u2713 Snapshot Ready')
          )
        )
      ),
      React.createElement('div', {
        style: {
          flex: 1, background: 'rgba(22,22,56,0.45)', borderRadius: 10,
          border: '1px solid var(--border-default)',
          padding: 12, overflow: 'auto',
          display: 'flex', flexDirection: 'column', gap: 4
        }
      },
        React.createElement('div', { style: { fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8, flexShrink: 0, fontWeight: 500 } },
          executing ? 'Real-time Execution Log (SSE)' : 'Execution Log'
        ),
        logMessages.map((msg, i) =>
          React.createElement('div', {
            key: i,
            style: {
              padding: '4px 8px', borderRadius: 4, fontSize: 9,
              background: i === logMessages.length - 1 && executing ? 'rgba(59,130,246,0.08)' : 'rgba(34,211,238,0.03)',
              color: i === logMessages.length - 1 && executing ? '#94a3b8' : failed && i === logMessages.length - 1 ? '#ef4444' : '#67e8f9',
              display: 'flex', gap: 8, fontFamily: 'monospace',
              animation: i === logMessages.length - 1 ? 'fadeIn 0.3s ease' : 'none',
              borderLeft: i === logMessages.length - 1 && executing ? '2px solid #60a5fa' : i === logMessages.length - 1 && failed ? '2px solid #ef4444' : '2px solid transparent'
            }
          },
            React.createElement('span', { style: { color: failed && i === logMessages.length - 1 ? '#ef4444' : '#475569', flexShrink: 0 } },
              failed && i === logMessages.length - 1 ? '\u26A0' : i === logMessages.length - 1 && executing ? '\u25B6' : '\u2713'
            ),
            msg
          )
        ),
          !executing && !completed && !failed && React.createElement('div', { style: { color: state.mockMode ? '#f59e0b' : '#475569', fontSize: 10, textAlign: 'center', padding: 24, lineHeight: 1.6 } },
            state.mockMode
              ? 'After Effects is not connected. Open After Effects and launch the Motionix Pro panel to enable real AE composition execution.'
              : 'Execute in AE to generate a real After Effects composition via the plugin bridge\u2014with real-time SSE events and automatic preview snapshot.'
          ),
        React.createElement('div', { ref: logEndRef })
      ),
      React.createElement('div', {
        style: {
          background: 'rgba(22,22,56,0.45)', borderRadius: 10,
          border: '1px solid var(--border-default)',
          padding: 12, flexShrink: 0
        }
      },
        React.createElement('div', { style: { fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 6, fontWeight: 500 } },
          completed ? 'Real Build Summary' : failed ? 'Error Details' : 'Autonomous Summary'
        ),
        React.createElement('div', { style: { fontSize: 11, color: failed ? '#ef4444' : '#94a3b8', lineHeight: 1.7 } },
          summaryMessage
        ),
        completed && currentSnapshotUrl && React.createElement('div', {
          style: { marginTop: 8, display: 'flex', gap: 6 }
        },
          React.createElement('button', {
            onClick: handleRefreshSnapshot,
            style: { padding: '5px 12px', borderRadius: 6, border: '1px solid rgba(34,211,238,0.2)', background: 'rgba(34,211,238,0.06)', color: '#22d3ee', cursor: 'pointer', fontSize: 9, fontFamily: 'inherit', fontWeight: 500 }
          }, '\uD83D\uDCF7 Refresh Snapshot'),
          React.createElement('button', {
            onClick: handleRefreshHierarchy,
            style: { padding: '5px 12px', borderRadius: 6, border: '1px solid rgba(148,163,184,0.15)', background: 'transparent', color: '#94a3b8', cursor: 'pointer', fontSize: 9, fontFamily: 'inherit', fontWeight: 500 }
          }, '\uD83C\uDF32 Refresh Hierarchy')
        )
      )
    )
  )
}
