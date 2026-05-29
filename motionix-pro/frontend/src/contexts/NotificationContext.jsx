import React, { createContext, useContext, useState, useCallback, useRef } from 'react'

const NotificationContext = createContext(null)

let notifId = 0

export function NotificationProvider({ children }) {
  const [notifications, setNotifications] = useState([])
  const timersRef = useRef({})

  const addNotification = useCallback((type, message, options = {}) => {
    const id = ++notifId
    const entry = { id, type, message, timestamp: Date.now(), duration: options.duration || 4000, persistent: options.persistent || false }
    setNotifications(prev => [...prev.slice(-8), entry])
    if (!entry.persistent) {
      timersRef.current[id] = setTimeout(() => {
        setNotifications(prev => prev.filter(n => n.id !== id))
        delete timersRef.current[id]
      }, entry.duration)
    }
    return id
  }, [])

  const removeNotification = useCallback((id) => {
    if (timersRef.current[id]) { clearTimeout(timersRef.current[id]); delete timersRef.current[id] }
    setNotifications(prev => prev.filter(n => n.id !== id))
  }, [])

  const clearAll = useCallback(() => {
    Object.values(timersRef.current).forEach(clearTimeout)
    timersRef.current = {}
    setNotifications([])
  }, [])

  const notify = {
    info: (msg, opts) => addNotification('info', msg, opts),
    success: (msg, opts) => addNotification('success', msg, opts),
    warning: (msg, opts) => addNotification('warning', msg, opts),
    error: (msg, opts) => addNotification('error', msg, opts),
    progress: (msg, opts) => addNotification('progress', msg, { ...opts, persistent: true })
  }

  return React.createElement(NotificationContext.Provider, { value: { notifications, addNotification, removeNotification, clearAll, notify } }, children)
}

export function useNotifications() {
  const ctx = useContext(NotificationContext)
  if (!ctx) throw new Error('useNotifications must be used within NotificationProvider')
  return ctx
}