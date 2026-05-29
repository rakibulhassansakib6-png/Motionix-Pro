import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react'
import { FrontendLiveSyncManager } from '../utils/FrontendLiveSyncManager'

const BACKEND_URL = 'http://localhost:3001'

const LiveSyncContext = createContext(null)

export function LiveSyncProvider({ children, options = {} }) {
  const backendUrl = options.backendUrl || BACKEND_URL
  const [connectionState, setConnectionState] = useState('disconnected')
  const [isConnected, setIsConnected] = useState(false)
  const [lastEvent, setLastEvent] = useState(null)
  const managerRef = useRef(null)
  const lastEventRef = useRef(null)

  useEffect(() => {
    const manager = new FrontendLiveSyncManager(backendUrl, {
      onConnectionChange: (info) => {
        setConnectionState(info.state)
        setIsConnected(info.connected)
      },
      onSnapshot: (data) => {
        const event = { type: 'snapshot', data, timestamp: Date.now() }
        lastEventRef.current = event
        setLastEvent(event)
      },
    })

    manager.start()
    managerRef.current = manager

    return () => {
      manager.destroy()
      managerRef.current = null
    }
  }, [backendUrl])

  const subscribe = useCallback((channel) => {
    managerRef.current?.subscribe(channel)
  }, [])

  const unsubscribe = useCallback((channel) => {
    managerRef.current?.unsubscribe(channel)
  }, [])

  const value = {
    isConnected,
    connectionState,
    lastEvent,
    subscribe,
    unsubscribe,
  }

  return React.createElement(LiveSyncContext.Provider, { value }, children)
}

export function useLiveSyncContext() {
  const ctx = useContext(LiveSyncContext)
  if (!ctx) throw new Error('useLiveSyncContext must be used within LiveSyncProvider')
  return ctx
}
