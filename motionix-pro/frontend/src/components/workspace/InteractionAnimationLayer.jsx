import React, { useState, useCallback } from 'react'

export default function InteractionAnimationLayer({ children }) {
  const [animating, setAnimating] = useState(null)

  const withTransition = useCallback((key) => {
    return {
      style: {
        transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
        opacity: animating === key ? 0.8 : 1,
        transform: animating === key ? 'scale(0.98)' : 'scale(1)'
      },
      onMouseEnter: () => setAnimating(key),
      onMouseLeave: () => setAnimating(null)
    }
  }, [animating])

  const transitionPresets = {
    fast: 'all 0.15s ease',
    normal: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
    slow: 'all 0.3s ease',
    panel: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
    spring: 'all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)'
  }

  return React.createElement('div', { style: { position: 'relative' } },
    children
  )
}

export function MicroInteraction({ children, type = 'scale', duration = 'fast' }) {
  const [active, setActive] = useState(false)
  const transitions = { fast: '0.15s', normal: '0.2s', slow: '0.3s' }
  const dur = transitions[duration] || '0.2s'

  const transformMap = {
    scale: active ? 'scale(0.97)' : 'scale(1)',
    lift: active ? 'translateY(-1px)' : 'translateY(0)',
    press: active ? 'scale(0.95)' : 'scale(1)',
    glow: active ? 'scale(1.02)' : 'scale(1)'
  }

  const childrenWithProps = React.Children.map(children, child => {
    if (React.isValidElement(child)) {
      return React.cloneElement(child, {
        style: {
          ...child.props.style,
          transition: `all ${dur} cubic-bezier(0.4, 0, 0.2, 1)`,
          transform: transformMap[type] || transformMap.scale
        },
        onMouseEnter: (e) => { setActive(true); child.props.onMouseEnter?.(e) },
        onMouseLeave: (e) => { setActive(false); child.props.onMouseLeave?.(e) },
        onMouseDown: (e) => { if (type === 'press') setActive(true); child.props.onMouseDown?.(e) },
        onMouseUp: (e) => { setActive(false); child.props.onMouseUp?.(e) }
      })
    }
    return child
  })

  return childrenWithProps
}

export function PanelTransition({ children, visible }) {
  return React.createElement('div', {
    style: {
      animation: visible ? 'slideInUp 0.2s ease' : 'none',
      opacity: visible ? 1 : 0,
      transition: 'opacity 0.2s ease'
    }
  }, children)
}