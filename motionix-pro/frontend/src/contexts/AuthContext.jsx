import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react'

const BACKEND_URL = 'http://localhost:3001'
const POLL_INTERVAL_MS = 15000

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [runtimeState, setRuntimeState] = useState({
    connected: false,
    authenticated: false,
    inferenceReady: false,
    cliDetected: false,
    sessionDetected: false,
    error: null
  })
  const [providers, setProviders] = useState([])
  const pollRef = useRef(null)
  const wsEventRef = useRef(null)

  const fetchRuntime = useCallback(async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/runtime/status`)
      if (res.ok) {
        const data = await res.json()
        setRuntimeState(data)
      }
    } catch {}
  }, [])

  const fetchProviders = useCallback(async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/providers`)
      if (res.ok) {
        const data = await res.json()
        const merged = data.map(cp => ({
          id: cp.name,
          label: cp.name.charAt(0).toUpperCase() + cp.name.slice(1),
          status: cp.state || 'disconnected',
          connected: cp.connected || false,
          degraded: cp.degraded || false,
          lastVerified: cp.lastVerified,
          lastError: cp.verificationError || cp.lastError,
          latency: cp.latency,
          models: cp.models || [],
          inferenceReady: cp.inferenceReady || false,
          supportsVision: cp.supportsVision,
          supportsStreaming: cp.supportsStreaming
        }))
        setProviders(merged)
      }
    } catch {}
  }, [])

  useEffect(() => {
    fetchRuntime()
    fetchProviders()

    if (window.EventSource) {
      const es = new EventSource(`${BACKEND_URL}/api/runtime/status`)
      es.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          setRuntimeState(data)
        } catch {}
      }
      wsEventRef.current = es
    }

    pollRef.current = setInterval(() => {
      fetchRuntime()
      fetchProviders()
    }, POLL_INTERVAL_MS)

    return () => {
      if (pollRef.current) clearInterval(pollRef.current)
      if (wsEventRef.current) wsEventRef.current.close()
    }
  }, [fetchRuntime, fetchProviders])

  const getRuntimeStatus = useCallback(() => {
    if (!runtimeState.cliDetected) return { status: 'unavailable', label: 'Gemini CLI not found', color: '#ef4444' }
    if (!runtimeState.sessionDetected) return { status: 'no-session', label: 'Run: gemini login', color: '#f59e0b' }
    if (!runtimeState.inferenceReady) return { status: 'connecting', label: 'Connecting...', color: '#f59e0b' }
    return { status: 'ready', label: 'Runtime ready', color: '#22d3ee' }
  }, [runtimeState])

  const getProviderStatus = useCallback((providerId) => {
    const p = providers.find(pr => pr.id === providerId)
    if (!p) return { status: 'unknown', connected: false }
    return p
  }, [providers])

  return React.createElement(AuthContext.Provider, {
    value: {
      runtimeState,
      providers,
      fetchRuntime,
      fetchProviders,
      getRuntimeStatus,
      getProviderStatus
    }
  }, children)
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
