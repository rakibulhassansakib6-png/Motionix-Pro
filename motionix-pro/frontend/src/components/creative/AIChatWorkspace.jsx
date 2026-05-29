import React, { useState, useRef, useEffect, useCallback } from 'react'
import { usePlugin } from '../../contexts/PluginContext'
import { useNotifications } from '../../contexts/NotificationContext'
import { useWorkflowStore } from '../../stores/useWorkflowStore'

const BACKEND_URL = 'http://localhost:3001'

function getBadgeInfo(event) {
  const streamType = event._streamType || 'unknown'
  if (streamType === 'fallback') return { label: 'FALLBACK', color: '#f59e0b', bg: 'rgba(245,158,11,0.12)', title: 'Fallback activated — AI provider unavailable, using alternative. NOT fully AI generated.' }
  if (streamType === 'degraded') return { label: 'DEGRADED', color: '#f97316', bg: 'rgba(249,115,22,0.12)', title: 'Degraded mode — AI response incomplete or simulated. NOT fully AI generated.' }
  if (streamType === 'interrupted') return { label: 'INTERRUPTED', color: '#ef4444', bg: 'rgba(239,68,68,0.12)', title: 'Stream interrupted — connection lost before completion.' }
  if (streamType === 'timeout') return { label: 'TIMEOUT', color: '#dc2626', bg: 'rgba(220,38,38,0.12)', title: 'Stream timed out — no response received within time limit.' }
  if (streamType === 'error') return { label: 'ERROR', color: '#ef4444', bg: 'rgba(239,68,68,0.12)', title: 'Stream error — unexpected failure occurred.' }
  return null
}

export default function AIChatWorkspace({ readOnly }) {
  const { state, dispatch } = usePlugin()
  const { notify } = useNotifications()
  const setScenes = useWorkflowStore(s => s.setScenes)
  const messages = state.chatMessages || []
  const messagesRef = useRef(messages)
  messagesRef.current = messages
  const setMessages = (updater) => {
    const prev = messagesRef.current
    const next = typeof updater === 'function' ? updater(prev) : updater
    messagesRef.current = next
    dispatch({ type: 'SET_CHAT_MESSAGES', payload: next })
  }
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [streamState, setStreamState] = useState(null)
  const [streamBadge, setStreamBadge] = useState(null)
  const endRef = useRef(null)
  const sendRef = useRef(null)
  const abortRef = useRef(null)

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  const cancelStream = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort()
      abortRef.current = null
    }
    setStreaming(false)
    setStreamState(null)
    setStreamBadge(null)
    setMessages(prev => {
      const updated = [...prev]
      const last = { ...updated[updated.length - 1] }
      if (last.role === 'assistant' && last.streaming) {
        last.streaming = false
        last.interrupted = true
        if (!last.text) last.text = '(stream cancelled)'
        updated[updated.length - 1] = last
      }
      return updated
    })
  }, [])

  const handleSend = useCallback(async () => {
    if (!input.trim() || streaming) return
    const userMsg = { role: 'user', text: input, timestamp: Date.now() }
    setMessages(prev => [...prev, userMsg])
    setInput('')
    setStreaming(true)
    dispatch({ type: 'SET_STREAM_ACTIVE', payload: true })
    setStreamState('connecting')
    setStreamBadge(null)

    const controller = new AbortController()
    abortRef.current = controller
    const placeholder = { role: 'assistant', text: '', timestamp: Date.now(), streaming: true }
    setMessages(prev => [...prev, placeholder])

    let accumulatedText = ''
    let hasReceivedTokens = false
    let streamType = 'real'
    let streamReason = null

    try {
      const res = await fetch(`${BACKEND_URL}/api/ai/chat/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: input,
          references: state.references.map(r => ({ title: r.title, caption: r.caption, url: r.url })),
          styleProfile: state.cinematicSettings || null,
          mood: null,
          provider: state.providerSettings?.activeProvider || 'google',
          model: state.providerSettings?.activeModel || 'gemini-2.0-flash'
        }),
        signal: controller.signal
      })

      if (!res.ok) {
        const fallbackRes = await fetch(`${BACKEND_URL}/api/ai/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: input,
            references: state.references.map(r => ({ title: r.title, caption: r.caption, url: r.url })),
            styleProfile: state.cinematicSettings || null,
            mood: null,
            provider: state.providerSettings?.activeProvider || 'google',
            model: state.providerSettings?.activeModel || 'gemini-2.0-flash'
          }),
          signal: controller.signal
        })
        if (!fallbackRes.ok) throw new Error(`API error: ${fallbackRes.status}`)
        const fallbackData = await fallbackRes.json()
        if (fallbackData.success && fallbackData.message) {
          setMessages(prev => {
            const updated = [...prev]
            const last = { ...updated[updated.length - 1] }
            last.text = fallbackData.message
            last.streaming = false
            updated[updated.length - 1] = last
            return updated
          })
          dispatchResult(fallbackData.message, fallbackData)
        }
        setStreamState(null)
        dispatch({ type: 'SET_STREAM_ACTIVE', payload: false })
        setStreaming(false)
        return
      }

      setStreamState('streaming')
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const jsonStr = line.slice(6).trim()
          if (!jsonStr) continue
          try {
            const event = JSON.parse(jsonStr)

            if (event.type === 'stream-start') {
              streamType = event._streamType || 'real'
              setStreamState('streaming')
              continue
            }

            if (event.type === 'fallback-activated') {
              streamType = 'fallback'
              streamReason = event._reason
              setStreamBadge({ label: 'FALLBACK', color: '#f59e0b', bg: 'rgba(245,158,11,0.12)', reason: event._reason })
              continue
            }

            if (event.type === 'degraded-warning') {
              streamType = 'degraded'
              streamReason = event._reason
              setStreamBadge({ label: 'DEGRADED', color: '#f97316', bg: 'rgba(249,115,22,0.12)', reason: event._reason })
              continue
            }

            if (event.type === 'provider-unavailable') {
              streamType = 'error'
              hasReceivedTokens = true
              setStreamBadge({ label: 'PROVIDER UNAVAILABLE', color: '#ef4444', bg: 'rgba(239,68,68,0.12)', reason: event._reason })
              if (event.message || event._reason) {
                accumulatedText = event.message || event._reason || 'Provider unavailable'
                setMessages(prev => {
                  const updated = [...prev]
                  const last = { ...updated[updated.length - 1] }
                  last.text = accumulatedText
                  updated[updated.length - 1] = last
                  return updated
                })
              }
              continue
            }

            if (event.type === 'provider-error') {
              streamType = 'error'
              hasReceivedTokens = true
              setStreamBadge({ label: 'PROVIDER ERROR', color: '#dc2626', bg: 'rgba(220,38,38,0.12)', reason: event._reason })
              if (event.message || event._reason) {
                accumulatedText = event.message || event._reason || 'Provider error'
                setMessages(prev => {
                  const updated = [...prev]
                  const last = { ...updated[updated.length - 1] }
                  last.text = accumulatedText
                  updated[updated.length - 1] = last
                  return updated
                })
              }
              continue
            }

            if (event.type === 'stream-warning') {
              if (event._streamType === 'degraded') {
                streamType = 'degraded'
                setStreamBadge({ label: 'DEGRADED', color: '#f97316', bg: 'rgba(249,115,22,0.12)', reason: event._reason })
              }
              continue
            }

            if (event.type === 'timeout') {
              setStreamBadge({ label: 'TIMEOUT', color: '#dc2626', bg: 'rgba(220,38,38,0.12)', reason: event._reason })
              setStreamState('interrupted')
              setMessages(prev => {
                const updated = [...prev]
                const last = { ...updated[updated.length - 1] }
                last.streaming = false
                last.interrupted = true
                last.text = accumulatedText || '(stream timed out)'
                updated[updated.length - 1] = last
                return updated
              })
              dispatchResult(accumulatedText || '(stream timed out)', null)
              continue
            }

            if (event.type === 'token') {
              if (!hasReceivedTokens) {
                hasReceivedTokens = true
                setStreamState('streaming')
              }
              accumulatedText += event.content
              setMessages(prev => {
                const updated = [...prev]
                const last = { ...updated[updated.length - 1] }
                last.text = accumulatedText
                updated[updated.length - 1] = last
                return updated
              })
            } else if (event.type === 'complete') {
              hasReceivedTokens = true
              setMessages(prev => {
                const updated = [...prev]
                const last = { ...updated[updated.length - 1] }
                last.text = event.message || accumulatedText
                last.streaming = false
                last._streamType = event._streamType || streamType
                last._tokenCount = event._tokenCount
                last._isDegraded = event._isDegraded
                last._isFallback = event._isFallback
                last._isSimulated = event._isSimulated
                last._reason = event._reason
                updated[updated.length - 1] = last
                return updated
              })
              dispatchResult(accumulatedText, event)
              setStreamState('completed')
              hasReceivedTokens = true
            } else if (event.type === 'error') {
              hasReceivedTokens = true
              setStreamBadge({ label: 'ERROR', color: '#ef4444', bg: 'rgba(239,68,68,0.12)', reason: event._reason || event.error })
              setStreamState('error')
              const errorText = accumulatedText || `Error: ${event.error || event._reason || 'Streaming failed'}`
              setMessages(prev => {
                const updated = [...prev]
                const last = { ...updated[updated.length - 1] }
                last.streaming = false
                last.error = true
                last.text = errorText
                updated[updated.length - 1] = last
                return updated
              })
              dispatchResult(errorText, null)
            }
          } catch {}
        }
      }
      // Finalize message if no complete/error event was received
      if (!hasReceivedTokens) {
        const fallbackText = accumulatedText || '(no response)'
        setMessages(prev => {
          const updated = [...prev]
          const last = { ...updated[updated.length - 1] }
          if (last.streaming) {
            last.streaming = false
            last.text = fallbackText
            last._streamType = streamType
          }
          updated[updated.length - 1] = last
          return updated
        })
        dispatchResult(fallbackText, null)
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        const cancelText = accumulatedText || '(cancelled)'
        setMessages(prev => {
          const updated = [...prev]
          const last = { ...updated[updated.length - 1] }
          if (last.streaming) {
            last.streaming = false
            last.interrupted = true
            last.text = cancelText
            updated[updated.length - 1] = last
          }
          return updated
        })
        dispatchResult(cancelText, null)
      } else {
        const errorText = 'Error: Failed to get creative direction. Please check your provider connection and try again.'
        setMessages(prev => {
          const updated = [...prev]
          const last = { ...updated[updated.length - 1] }
          last.text = errorText
          last.streaming = false
          last.error = true
          updated[updated.length - 1] = last
          return updated
        })
        dispatchResult(errorText, null)
      }
    }

    function dispatchResult(text, data) {
      const direction = data && data.creativeDirection ? data.creativeDirection : null
      const scenes = data && data.scenes && data.scenes.length > 0 ? data.scenes : null
      const isCinematic = direction || scenes || (data && data.motionPlan)
      if (direction) {
        dispatch({ type: 'SET_CREATIVE_DIRECTION', payload: direction })
      }
      if (scenes) {
        dispatch({ type: 'SET_CHAT_SCENES', payload: scenes })
        setScenes(scenes.map(s => ({
          id: s.id, name: s.title, duration: s.duration || 2, active: s.id === 1,
          camera: s.camera || '', transition: s.transition || '', motion: s.motion || '',
          emotion: s.emotion || '', pacing: s.pacing || '', movement: s.movement || '',
          motionType: 'cinematic_weighted', transitionType: 'crossfade',
          easing: 'ease_in_out', speed: 0.5, intensity: 0.5,
          cameraZoom: 0, cameraPan: 0, cameraDepth: 0.5, cameraShake: 0,
          cinematicIntensity: 0.5, opacity: 1, scale: 1, blur: 0,
          positionX: 0, positionY: 0, timingOffset: 0,
          fontCategory: 'sans-serif', fontWeight: 600, tracking: 0,
          cinematicPreset: 'cinematic',
          layers: [
            { id: `${s.id}_text_1`, type: 'text', label: 'Title Text', x: 0, y: -40, fontSize: 48 },
            { id: `${s.id}_text_2`, type: 'text', label: 'Subtitle', x: 0, y: 40, fontSize: 24 }
          ]
        })))
      }
      if (data && data.motionPlan) dispatch({ type: 'SET_MOTION_PLAN', payload: data.motionPlan })
      if (data && data.reasoning) dispatch({ type: 'SET_CHAT_REASONING', payload: data.reasoning })
      if (isCinematic) {
        dispatch({ type: 'SET_ANALYSIS', payload: { creativeDirection: direction, scenes: scenes, motionPlan: data && data.motionPlan } })
      }
    }
    dispatch({ type: 'SET_STREAM_ACTIVE', payload: false })
    setStreaming(false)
    setStreamState(null)
    setTimeout(() => setStreamBadge(null), 5000)
  }, [input, streaming, state.references, state.cinematicSettings, state.providerSettings, dispatch, setScenes])

  sendRef.current = handleSend

  useEffect(() => {
    window.__chatSend = (text) => {
      setInput(text)
      setTimeout(() => { if (sendRef.current) sendRef.current() }, 100)
    }
    return () => { delete window.__chatSend }
  }, [])

  const [showSuggestions, setShowSuggestions] = useState(suggestions)

  const applySuggestion = (suggestion) => {
    setInput(suggestion)
    if (window.__chatSend) window.__chatSend(suggestion)
  }

  if (readOnly) {
    return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
      messages.map((msg, i) => React.createElement(ChatMessage, { key: i, message: msg, compact: true })),
      showSuggestions.length > 0 && React.createElement('div', { style: { display: 'flex', gap: 4, flexWrap: 'wrap' } },
        showSuggestions.slice(0, 4).map((s, i) => React.createElement('button', {
          key: i, onClick: () => applySuggestion(s),
          style: { padding: '3px 8px', borderRadius: 5, border: '1px solid var(--border-default)', cursor: 'pointer', fontSize: 9, fontFamily: 'inherit', background: 'rgba(59,130,246,0.06)', color: '#94a3b8' }
        }, s))
      ),
      React.createElement('div', { ref: endRef })
    )
  }

  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', height: '100%', gap: 8 } },
    streamBadge && React.createElement('div', {
      title: streamBadge.title || '',
      style: { display: 'flex', alignItems: 'center', gap: 6, padding: '4px 8px', borderRadius: 4, fontSize: 10, background: streamBadge.bg, color: streamBadge.color, border: `1px solid ${streamBadge.color}33` }
    },
      React.createElement('span', { style: { fontWeight: 700, fontSize: 9, letterSpacing: '0.5px' } }, streamBadge.label),
      streamBadge.reason && React.createElement('span', { style: { opacity: 0.8 } }, streamBadge.reason),
      React.createElement('button', {
        onClick: () => setStreamBadge(null),
        style: { marginLeft: 'auto', background: 'none', border: 'none', color: streamBadge.color, cursor: 'pointer', fontSize: 11, opacity: 0.6 }
      }, '\u2715')
    ),
    React.createElement('div', { style: { flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 8, padding: 4 } },
      messages.map((msg, i) => React.createElement(ChatMessage, { key: i, message: msg })),
      React.createElement('div', { ref: endRef })
    ),
    showSuggestions.length > 0 && React.createElement('div', { style: { display: 'flex', gap: 4, flexWrap: 'wrap', padding: '4px 0' } },
      showSuggestions.slice(0, 4).map((s, i) => React.createElement('button', {
        key: i, onClick: () => applySuggestion(s),
        style: { padding: '4px 10px', borderRadius: 6, border: '1px solid var(--border-default)', cursor: 'pointer', fontSize: 10, fontFamily: 'inherit', background: 'rgba(59,130,246,0.06)', color: '#94a3b8', transition: 'all 0.15s ease' }
      }, s))
    ),
    React.createElement('div', { style: { display: 'flex', gap: 6, alignItems: 'flex-end' } },
      React.createElement('textarea', {
        value: input, onChange: (e) => setInput(e.target.value),
        placeholder: 'Describe your creative direction...',
        onKeyDown: (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() } },
        rows: 2,
        style: { flex: 1, padding: '10px 12px', borderRadius: 8, resize: 'none', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-default)', color: '#e2e8f0', fontSize: 12, fontFamily: 'inherit', lineHeight: 1.5, outline: 'none' }
      }),
      streaming && React.createElement('button', {
        onClick: cancelStream,
        style: { padding: '10px 16px', borderRadius: 8, border: 'none', cursor: 'pointer', background: 'rgba(239,68,68,0.2)', color: '#fca5a5', fontSize: 12, fontWeight: 600, fontFamily: 'inherit', alignSelf: 'flex-end' }
      }, '\u2715 Cancel'),
      !streaming && React.createElement('button', {
        onClick: handleSend, disabled: !input.trim(),
        style: { padding: '10px 16px', borderRadius: 8, border: 'none', cursor: !input.trim() ? 'default' : 'pointer', background: !input.trim() ? 'rgba(59,130,246,0.15)' : 'linear-gradient(135deg, #3b82f6, #8b5cf6)', color: 'white', fontSize: 12, fontWeight: 600, fontFamily: 'inherit', opacity: !input.trim() ? 0.5 : 1, alignSelf: 'flex-end' }
      }, 'Send')
    )
  )
}

const suggestions = []

function ChatMessage({ message, compact }) {
  const isUser = message.role === 'user'
  const badge = getBadgeInfo(message)

  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', alignItems: isUser ? 'flex-end' : 'flex-start', gap: 2 } },
    React.createElement('div', {
      style: { maxWidth: '85%', padding: compact ? '5px 10px' : '8px 12px', borderRadius: 6, fontSize: compact ? 10 : 12, lineHeight: 1.5, background: isUser ? 'rgba(59,130,246,0.12)' : message.error ? 'rgba(239,68,68,0.1)' : 'rgba(20,20,48,0.6)', border: `1px solid ${isUser ? 'rgba(59,130,246,0.2)' : message.error ? 'rgba(239,68,68,0.2)' : 'var(--border-default)'}`, color: isUser ? '#93c5fd' : message.error ? '#fca5a5' : '#e2e8f0' }
    },
      message.text || React.createElement('span', { style: { color: '#475569' } }, '...'),
      message.streaming && React.createElement('span', { style: { animation: 'pulse 1s infinite', marginLeft: 2 } }, '\u258C'),
      message.interrupted && !message.error && React.createElement('span', { style: { color: '#f87171', fontSize: 9, marginLeft: 4 } }, '(interrupted)')
    ),
    badge && React.createElement('span', { style: { fontSize: 8, padding: '1px 5px', borderRadius: 3, color: badge.color, background: badge.bg, marginTop: 2 } }, badge.label)
  )
}
