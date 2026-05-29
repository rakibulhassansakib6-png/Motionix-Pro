const fs = require('fs')
const path = require('path')

const SESSIONS_DIR = path.resolve(__dirname, '../../data/sessions')
const SESSION_TTL_MS = 86400000 * 30
const CLEANUP_INTERVAL_MS = 3600000

class SessionPersistenceService {
  constructor() {
    this.currentSession = null
    this.sessions = new Map()
    this._cleanupCount = 0
    this._ensureDir()
    this._startCleanupTimer()
  }

  _ensureDir() {
    if (!fs.existsSync(SESSIONS_DIR)) {
      fs.mkdirSync(SESSIONS_DIR, { recursive: true })
    }
  }

  _startCleanupTimer() {
    this._cleanupTimer = setInterval(() => this._cleanupStaleSessions(), CLEANUP_INTERVAL_MS)
    if (this._cleanupTimer.unref) this._cleanupTimer.unref()
  }

  _cleanupStaleSessions() {
    try {
      if (!fs.existsSync(SESSIONS_DIR)) return
      const files = fs.readdirSync(SESSIONS_DIR).filter(f => f.endsWith('.json'))
      let removed = 0
      for (const file of files) {
        try {
          const fp = path.join(SESSIONS_DIR, file)
          const raw = fs.readFileSync(fp, 'utf-8')
          const session = JSON.parse(raw)
          if (!session || session.isActive === false) {
            const age = Date.now() - (session.updatedAt || session.createdAt || 0)
            if (age > SESSION_TTL_MS) {
              fs.unlinkSync(fp)
              const id = session.id || file
              this.sessions.delete(id)
              if (this.currentSession === id) this.currentSession = null
              removed++
            }
          }
        } catch (e) {
          const fp = path.join(SESSIONS_DIR, file)
          try {
            const stat = fs.statSync(fp)
            if (Date.now() - stat.mtimeMs > SESSION_TTL_MS) {
              fs.unlinkSync(fp)
              removed++
            }
          } catch {}
        }
      }
      if (removed > 0) {
        this._cleanupCount += removed
        console.log(`[SessionPersistence] Cleanup removed ${removed} stale sessions (total: ${this._cleanupCount})`)
      }
    } catch {}
  }

  _sessionPath(sessionId) {
    return path.join(SESSIONS_DIR, `${sessionId}.json`)
  }

  createSession(metadata = {}) {
    const session = {
      id: 'session_' + Date.now(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      metadata: {
        prompt: metadata.prompt || '',
        name: metadata.name || `Session ${new Date().toLocaleDateString()}`,
        ...metadata
      },
      storyboard: null,
      scenes: [],
      creativeDirection: null,
      previewState: null,
      executionHistory: [],
      aeSyncState: null,
      workflowStage: 1,
      cinematicSettings: null,
      isActive: true
    }
    this.sessions.set(session.id, session)
    this.currentSession = session.id
    this._save(session)
    return session.id
  }

  saveSceneData(sessionId, data) {
    const session = this._getSession(sessionId)
    if (!session) return false
    if (data.scenes !== undefined) session.scenes = data.scenes
    if (data.storyboard !== undefined) session.storyboard = data.storyboard
    if (data.creativeDirection !== undefined) session.creativeDirection = data.creativeDirection
    if (data.previewState !== undefined) session.previewState = data.previewState
    if (data.workflowStage !== undefined) session.workflowStage = data.workflowStage
    if (data.cinematicSettings !== undefined) session.cinematicSettings = data.cinematicSettings
    if (data.aeSyncState !== undefined) session.aeSyncState = data.aeSyncState
    session.updatedAt = Date.now()
    this._save(session)
    return true
  }

  addExecutionRecord(sessionId, record) {
    const session = this._getSession(sessionId)
    if (!session) return false
    session.executionHistory.push({
      id: record.id || 'exec_' + Date.now(),
      type: record.type || 'execution',
      status: record.status || 'completed',
      timestamp: Date.now(),
      duration: record.duration || 0,
      error: record.error || null,
      details: record.details || {}
    })
    if (session.executionHistory.length > 100) {
      session.executionHistory = session.executionHistory.slice(-100)
    }
    session.updatedAt = Date.now()
    this._save(session)
    return true
  }

  getSession(sessionId) {
    if (!sessionId) {
      if (this.currentSession) return this.sessions.get(this.currentSession) || null
      return null
    }
    let session = this.sessions.get(sessionId)
    if (!session) {
      session = this._load(sessionId)
      if (session) this.sessions.set(sessionId, session)
    }
    return session || null
  }

  getSessionSummary(sessionId) {
    const session = this.getSession(sessionId)
    if (!session) return null
    return {
      id: session.id,
      name: session.metadata.name,
      prompt: session.metadata.prompt?.slice(0, 100),
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
      sceneCount: session.scenes?.length || 0,
      executionCount: session.executionHistory?.length || 0,
      workflowStage: session.workflowStage,
      isActive: session.isActive,
      hasStoryboard: !!session.storyboard,
      hasPreview: !!session.previewState
    }
  }

  listSessions() {
    const sessions = []
    try {
      const files = fs.readdirSync(SESSIONS_DIR).filter(f => f.endsWith('.json'))
      for (const file of files) {
        try {
          const data = JSON.parse(fs.readFileSync(path.join(SESSIONS_DIR, file), 'utf-8'))
          sessions.push({
            id: data.id,
            name: data.metadata?.name || file,
            prompt: data.metadata?.prompt?.slice(0, 80) || '',
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
            sceneCount: data.scenes?.length || 0,
            executionCount: data.executionHistory?.length || 0,
            workflowStage: data.workflowStage || 1,
            isActive: data.isActive !== false
          })
        } catch {}
      }
    } catch {}
    return sessions.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
  }

  restoreSession(sessionId) {
    const session = this.getSession(sessionId)
    if (!session) return null
    session.isActive = true
    session.updatedAt = Date.now()
    this.currentSession = sessionId
    this._save(session)
    return {
      id: session.id,
      scenes: session.scenes || [],
      storyboard: session.storyboard || null,
      creativeDirection: session.creativeDirection || null,
      previewState: session.previewState || null,
      executionHistory: session.executionHistory || [],
      workflowStage: session.workflowStage || 1,
      cinematicSettings: session.cinematicSettings || null,
      aeSyncState: session.aeSyncState || null,
      metadata: session.metadata
    }
  }

  closeSession(sessionId) {
    const session = this.getSession(sessionId)
    if (!session) return false
    session.isActive = false
    session.updatedAt = Date.now()
    this._save(session)
    if (this.currentSession === sessionId) this.currentSession = null
    return true
  }

  deleteSession(sessionId) {
    this.sessions.delete(sessionId)
    const filePath = this._sessionPath(sessionId)
    try { if (fs.existsSync(filePath)) fs.unlinkSync(filePath) } catch {}
    if (this.currentSession === sessionId) this.currentSession = null
    return true
  }

  getCurrentSessionData() {
    if (!this.currentSession) return null
    return this.getSession(this.currentSession)
  }

  getActiveSessionId() {
    return this.currentSession
  }

  _getSession(sessionId) {
    let session = this.sessions.get(sessionId)
    if (!session) {
      session = this._load(sessionId)
      if (session) this.sessions.set(sessionId, session)
    }
    return session || null
  }

  _save(session) {
    try {
      const filePath = this._sessionPath(session.id)
      const tmpPath = filePath + '.tmp'
      fs.writeFileSync(tmpPath, JSON.stringify(session, null, 2))
      fs.renameSync(tmpPath, filePath)
    } catch (e) { console.warn(`[SessionPersistence] Save failed for ${session.id}: ${e.message}`) }
  }

  _load(sessionId) {
    try {
      const filePath = this._sessionPath(sessionId)
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf-8')
        const parsed = JSON.parse(raw)
        if (!this._validateSession(parsed)) {
          console.warn(`[SessionPersistence] Session ${sessionId} failed validation, rejecting`)
          return null
        }
        return parsed
      }
    } catch (e) {
      console.warn(`[SessionPersistence] Load failed for ${sessionId}: ${e.message}`)
    }
    return null
  }

  _validateSession(session) {
    if (!session || typeof session !== 'object') return false
    if (!session.id || typeof session.id !== 'string') return false
    if (!session.createdAt || typeof session.createdAt !== 'number') return false
    if (session.metadata && typeof session.metadata !== 'object') return false
    return true
  }

  triggerCleanup() {
    this._cleanupStaleSessions()
    return this._cleanupCount
  }

  getPersistenceDiagnostics() {
    const files = []
    try {
      const entries = fs.readdirSync(SESSIONS_DIR).filter(f => f.endsWith('.json'))
      for (const file of entries) {
        const fp = path.join(SESSIONS_DIR, file)
        try {
          const stat = fs.statSync(fp)
          files.push({ file, size: stat.size, modified: stat.mtimeMs })
        } catch { files.push({ file }) }
      }
    } catch {}
    return {
      sessionsDir: SESSIONS_DIR,
      totalFiles: files.length,
      activeSession: this.currentSession,
      inMemoryCount: this.sessions.size,
      cleanupCount: this._cleanupCount,
      files
    }
  }

  destroy() {
    if (this._cleanupTimer) {
      clearInterval(this._cleanupTimer)
      this._cleanupTimer = null
    }
    this.sessions.clear()
    this.currentSession = null
  }
}

module.exports = { SessionPersistenceService }
