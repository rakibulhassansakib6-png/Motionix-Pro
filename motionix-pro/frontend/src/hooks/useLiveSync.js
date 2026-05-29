import { useState, useEffect, useRef, useCallback } from 'react'
import { useLiveSyncContext } from '../contexts/LiveSyncContext'

export function useLiveSync(channels = []) {
  const { subscribe, unsubscribe, isConnected, connectionState } = useLiveSyncContext()
  const [events, setEvents] = useState([])
  const [latestEvent, setLatestEvent] = useState(null)
  const eventsRef = useRef([])
  const channelsRef = useRef(channels)

  channelsRef.current = channels

  const handleEvent = useCallback((event) => {
    const now = Date.now()
    const entry = { ...event, receivedAt: now }
    eventsRef.current = [...eventsRef.current.slice(-49), entry]
    setEvents(eventsRef.current)
    setLatestEvent(entry)
  }, [])

  useEffect(() => {
    const currentChannels = channelsRef.current
    if (!currentChannels || currentChannels.length === 0) return

    for (const channel of currentChannels) {
      subscribe(channel)
    }

    return () => {
      for (const channel of currentChannels) {
        unsubscribe(channel)
      }
    }
  }, [subscribe, unsubscribe])

  const clearEvents = useCallback(() => {
    eventsRef.current = []
    setEvents([])
    setLatestEvent(null)
  }, [])

  return {
    events,
    latestEvent,
    isConnected,
    connectionState,
    clearEvents,
  }
}
