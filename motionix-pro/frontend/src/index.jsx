import React from 'react'
import ReactDOM from 'react-dom/client'
import './styles/globals.css'
import UnifiedCreativeWorkspace from './components/workspace/UnifiedCreativeWorkspace'
import { PluginProvider } from './contexts/PluginContext'
import { AuthProvider } from './contexts/AuthContext'
import { NotificationProvider } from './contexts/NotificationContext'
import { LiveSyncProvider } from './contexts/LiveSyncContext'
import ErrorBoundary from './components/ErrorBoundary'
import { Logger } from './utils/Logger'

const log = new Logger('System')
log.info('Frontend mounting')

const root = ReactDOM.createRoot(document.getElementById('root'))
root.render(
  React.createElement(React.StrictMode, null,
    React.createElement(ErrorBoundary, { name: 'LiveSyncProvider' },
      React.createElement(LiveSyncProvider, null,
        React.createElement(ErrorBoundary, { name: 'AuthProvider' },
          React.createElement(AuthProvider, null,
            React.createElement(ErrorBoundary, { name: 'PluginProvider' },
              React.createElement(PluginProvider, null,
                React.createElement(ErrorBoundary, { name: 'NotificationProvider' },
                  React.createElement(NotificationProvider, null,
                    React.createElement(UnifiedCreativeWorkspace)
                  )
                )
              )
            )
          )
        )
      )
    )
  )
)