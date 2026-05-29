import { useState, useEffect, useRef, useCallback } from 'react'
import { useLiveSyncContext } from '../contexts/LiveSyncContext'

const TRACE_CHANNELS = ['runtime.diagnostics']
const MAX_TRACES = 100

export function useEventTrace() {
  const { subscribe, unsubscribe, isConnected } = useLiveSyncContext()
  const [wsReconnects, setWsReconnects] = useState([])
  const [providerTransitions, setProviderTransitions] = useState([])
  const [authTransitions, setAuthTransitions] = useState([])
  const [entitlementRefreshes, setEntitlementRefreshes] = useState([])
  const wsReconnectsRef = useRef([])
  const providerTransitionsRef = useRef([])
  const authTransitionsRef = useRef([])
  const entitlementRefreshesRef = useRef([])

  const handleDiagnostics = useCallback((event) => {
    const diag = event.diagnostics || event

    if (diag.reconnectHistory && Array.isArray(diag.reconnectHistory)) {
      wsReconnectsRef.current = [...wsReconnectsRef.current, ...diag.reconnectHistory].slice(-MAX_TRACES)
      setWsReconnects(wsReconnectsRef.current)
    }

    if (diag.providerTransitions && Array.isArray(diag.providerTransitions)) {
      providerTransitionsRef.current = [...providerTransitionsRef.current, ...diag.providerTransitions].slice(-MAX_TRACES)
      setProviderTransitions(providerTransitionsRef.current)
    }

    if (diag.authTransitions && Array.isArray(diag.authTransitions)) {
      authTransitionsRef.current = [...authTransitionsRef.current, ...diag.authTransitions].slice(-MAX_TRACES)
      setAuthTransitions(authTransitionsRef.current)
    }

    if (diag.entitlementRefreshes && Array.isArray(diag.entitlementRefreshes)) {
      entitlementRefreshesRef.current = [...entitlementRefreshesRef.current, ...diag.entitlementRefreshes].slice(-MAX_TRACES)
      setEntitlementRefreshes(entitlementRefreshesRef.current)
    }
  }, [])

  useEffect(() => {
    for (const channel of TRACE_CHANNELS) {
      subscribe(channel)
    }

    return () => {
      for (const channel of TRACE_CHANNELS) {
        unsubscribe(channel)
      }
    }
  }, [subscribe, unsubscribe])

  const clearTraces = useCallback(() => {
    wsReconnectsRef.current = []
    providerTransitionsRef.current = []
    authTransitionsRef.current = []
    entitlementRefreshesRef.current = []
    setWsReconnects([])
    setProviderTransitions([])
    setAuthTransitions([])
    setEntitlementRefreshes([])
  }, [])

  return {
    wsReconnects,
    providerTransitions,
    authTransitions,
    entitlementRefreshes,
    isConnected,
    clearTraces
  }
}
