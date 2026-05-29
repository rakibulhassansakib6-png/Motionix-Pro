import React, { useState, useEffect, useCallback } from 'react'
import { useNotifications } from '../../contexts/NotificationContext'
import { usePlugin } from '../../contexts/PluginContext'

export default function SmartNotificationSystem() {
  const { notifications, removeNotification, clearAll } = useNotifications()
  const { state } = usePlugin()
  const [dismissed, setDismissed] = useState(new Set())

  useEffect(() => {
    if (state.errors?.length > 0) {
      state.errors.slice(-1).forEach(err => {
      })
    }
  }, [state.errors])

  const dismiss = useCallback((id) => {
    setDismissed(prev => new Set([...prev, id]))
    setTimeout(() => removeNotification(id), 200)
  }, [removeNotification])

  const visible = notifications.filter(n => !dismissed.has(n.id))

  if (visible.length === 0) return null

  return React.createElement(React.Fragment, null,
    React.createElement('div', {
      style: {
        position: 'fixed', top: 12, right: 12, zIndex: 9998,
        display: 'flex', flexDirection: 'column', gap: 6, maxWidth: 380,
        pointerEvents: 'none'
      }
    },
      visible.map((n, i) => React.createElement(NotificationToast, {
        key: n.id, notification: n, onDismiss: dismiss, index: i
      }))
    ),
    visible.length > 1 && React.createElement('button', {
      onClick: clearAll,
      style: {
        position: 'fixed', top: 8, right: 8, zIndex: 9999,
        background: 'rgba(20,20,48,0.8)', border: '1px solid var(--border-default)',
        borderRadius: 6, color: '#475569', fontSize: 9, cursor: 'pointer',
        padding: '2px 8px', fontFamily: 'inherit'
      }
    }, `Clear all (${visible.length})`)
  )
}

function NotificationToast({ notification, onDismiss, index }) {
  const typeColors = {
    info: { border: 'rgba(59,130,246,0.3)', text: '#93c5fd', bg: 'rgba(59,130,246,0.08)' },
    success: { border: 'rgba(34,197,94,0.3)', text: '#86efac', bg: 'rgba(34,197,94,0.08)' },
    warning: { border: 'rgba(245,158,11,0.3)', text: '#fde68a', bg: 'rgba(245,158,11,0.08)' },
    error: { border: 'rgba(239,68,68,0.3)', text: '#fca5a5', bg: 'rgba(239,68,68,0.08)' },
    progress: { border: 'rgba(59,130,246,0.3)', text: '#93c5fd', bg: 'rgba(59,130,246,0.08)' }
  }
  const colors = typeColors[notification.type] || typeColors.info

  return React.createElement('div', {
    onClick: () => onDismiss(notification.id),
    style: {
      padding: '10px 14px', borderRadius: 8, fontSize: 12, lineHeight: 1.4,
      background: 'rgba(20,20,48,0.95)', backdropFilter: 'blur(16px)',
      border: `1px solid ${colors.border}`,
      color: colors.text,
      boxShadow: '0 4px 24px rgba(0,0,0,0.4)',
      cursor: 'pointer', pointerEvents: 'auto',
      transform: `translateY(${index * 4}px)`,
      transition: 'all 0.2s ease'
    }
  },
    notification.type === 'progress'
      ? React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
          React.createElement('div', { style: { width: 12, height: 12, border: '2px solid rgba(59,130,246,0.2)', borderTopColor: '#3b82f6', borderRadius: '50%', animation: 'spin 0.6s linear infinite' } }),
          React.createElement('span', null, notification.message)
        )
      : notification.message
  )
}