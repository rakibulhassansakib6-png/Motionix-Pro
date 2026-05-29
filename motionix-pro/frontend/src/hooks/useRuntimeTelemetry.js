import { useState, useEffect, useRef, useCallback } from 'react'
import { useLiveSyncContext } from '../contexts/LiveSyncContext'

const TELEMETRY_CHANNELS = ['runtime.diagnostics', 'runtime.telemetry']
const MAX_HISTORY = 50

export function useRuntimeTelemetry() {
  const { subscribe, unsubscribe, isConnected } = useLiveSyncContext()
  const [telemetry, setTelemetry] = useState({
    wsHealth: null,
    providerHealth: null,
    authStatus: null,
    runtimeHealth: null,
    eventBusStats: null
  })
  const [history, setHistory] = useState([])
  const historyRef = useRef([])
  const telemetryRef = useRef({
    wsHealth: null,
    providerHealth: null,
    authStatus: null,
    runtimeHealth: null,
    eventBusStats: null
  })

  const handleDiagnostics = useCallback((event) => {
    const diag = event.diagnostics || event
    const snapshot = diag

    const updated = { ...telemetryRef.current }

    if (snapshot.webSocket) {
      updated.wsHealth = {
        activeConnections: snapshot.webSocket.activeConnections,
        totalConnections: snapshot.webSocket.totalConnections,
        totalDisconnections: snapshot.webSocket.totalDisconnections,
        totalMessagesSent: snapshot.webSocket.totalMessagesSent,
        totalMessagesReceived: snapshot.webSocket.totalMessagesReceived,
        uptime: snapshot.webSocket.uptime,
        destroyed: snapshot.webSocket.destroyed
      }
    }

    if (snapshot.subscriptions) {
      updated.eventBusStats = {
        activeClients: snapshot.subscriptions.activeClients,
        activeChannels: snapshot.subscriptions.activeChannels,
        totalSubscriptions: snapshot.subscriptions.totalSubscriptions
      }
    }

    if (snapshot.telemetry) {
      if (snapshot.telemetry.providers) {
        updated.providerHealth = {
          total: snapshot.telemetry.providers.total,
          connected: snapshot.telemetry.providers.connected,
          degraded: snapshot.telemetry.providers.degraded,
          disconnected: snapshot.telemetry.providers.disconnected,
          providers: snapshot.telemetry.providers.providers
        }
      }
      if (snapshot.telemetry.auth) {
        updated.authStatus = {
          total: snapshot.telemetry.auth.total,
          authenticated: snapshot.telemetry.auth.authenticated,
          expired: snapshot.telemetry.auth.expired,
          states: snapshot.telemetry.auth.states
        }
      }
      if (snapshot.telemetry.health) {
        updated.runtimeHealth = snapshot.telemetry.health
      }
    }

    if (snapshot.eventTrace) {
      updated.eventTrace = snapshot.eventTrace
    }

    telemetryRef.current = updated
    setTelemetry(updated)

    const entry = {
      timestamp: Date.now(),
      wsHealth: updated.wsHealth,
      providerHealth: updated.providerHealth,
      authStatus: updated.authStatus,
      runtimeHealth: updated.runtimeHealth
    }
    historyRef.current = [...historyRef.current.slice(-(MAX_HISTORY - 1)), entry]
    setHistory(historyRef.current)
  }, [])

  const handleTelemetry = useCallback((event) => {
    const snapshot = event.snapshot || event
    const updated = { ...telemetryRef.current }

    if (snapshot.providers) {
      updated.providerHealth = {
        total: snapshot.providers.total,
        connected: snapshot.providers.connected,
        degraded: snapshot.providers.degraded,
        disconnected: snapshot.providers.disconnected,
        providers: snapshot.providers.providers
      }
    }

    if (snapshot.auth) {
      updated.authStatus = {
        total: snapshot.auth.total,
        authenticated: snapshot.auth.authenticated,
        expired: snapshot.auth.expired,
        states: snapshot.auth.states
      }
    }

    if (snapshot.health) {
      updated.runtimeHealth = snapshot.health
    }

    if (snapshot.throughput) {
      updated.eventBusStats = snapshot.throughput
    }

    telemetryRef.current = updated
    setTelemetry(updated)
  }, [])

  useEffect(() => {
    for (const channel of TELEMETRY_CHANNELS) {
      subscribe(channel)
    }

    return () => {
      for (const channel of TELEMETRY_CHANNELS) {
        unsubscribe(channel)
      }
    }
  }, [subscribe, unsubscribe])

  const clearHistory = useCallback(() => {
    historyRef.current = []
    setHistory([])
  }, [])

  return {
    telemetry,
    history,
    isConnected,
    clearHistory
  }
}
