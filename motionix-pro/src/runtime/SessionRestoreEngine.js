const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');
const WorkspaceSessionManager = require('./WorkspaceSessionManager');
const CrashSafeStatePersistence = require('./CrashSafeStatePersistence');

class SessionRestoreEngine extends EventEmitter {
  constructor(opts = {}) {
    super();
    this.sessions = new WorkspaceSessionManager(opts);
    this.persistence = new CrashSafeStatePersistence(opts);
    this.lastHeartbeat = 0;
    this.heartbeatInterval = opts.heartbeatInterval || 15000;
    this._beatTimer = null;
  }

  async initialize() {
    await this.sessions.initialize();
    await this.persistence.initialize();
    this._startHeartbeat();
  }

  async startSession(name, metadata = {}) {
    const session = await this.sessions.create(name, metadata);
    await this.persistence.checkpoint(`session_${session.id}`, { id: session.id, name, createdAt: Date.now() });
    this.emit('session:started', { id: session.id, name });
    return session;
  }

  async restoreLast() {
    const sessions = this.sessions.listSessions();
    const active = sessions.find(s => s.state === 'active') || sessions[0];
    if (!active) return null;
    return this.restoreSession(active.id);
  }

  async restoreSession(sessionId) {
    const session = await this.sessions.restore(sessionId);
    if (session) {
      const ckpt = await this.persistence.loadCheckpoint(`session_${sessionId}`);
      if (ckpt) Object.assign(session, ckpt);
      this.emit('session:restored', { id: sessionId });
    }
    return session;
  }

  async closeSession(sessionId) {
    await this.sessions.close(sessionId);
    this.emit('session:closed', { id: sessionId });
  }

  async saveRecoveryPoint(label) {
    const snapshot = {
      activeSession: this.sessions.activeSession,
      sessions: this.sessions.listSessions().slice(0, 5),
      timestamp: Date.now(),
      label
    };
    await this.persistence.checkpoint('recovery_point', snapshot);
    this.emit('recovery:saved', { label });
  }

  async restoreRecoveryPoint() {
    const snapshot = await this.persistence.loadCheckpoint('recovery_point');
    if (!snapshot) return null;
    if (snapshot.activeSession) await this.restoreSession(snapshot.activeSession);
    this.emit('recovery:restored', { timestamp: snapshot.timestamp });
    return snapshot;
  }

  async heartbeat() {
    this.lastHeartbeat = Date.now();
    await this.persistence.persist('heartbeat', { time: this.lastHeartbeat });
  }

  async hasCrashed() {
    const last = await this.persistence.load('heartbeat');
    if (!last) return false;
    return Date.now() - last.time > this.heartbeatInterval * 3;
  }

  _startHeartbeat() {
    this._beatTimer = setInterval(() => this.heartbeat(), this.heartbeatInterval);
    this._beatTimer.unref();
  }

  getState() {
    return { lastHeartbeat: this.lastHeartbeat, sessions: this.sessions.getState() };
  }

  destroy() {
    if (this._beatTimer) clearInterval(this._beatTimer);
    this.sessions.destroy();
    this.persistence.destroy();
    this.removeAllListeners();
  }
}

module.exports = SessionRestoreEngine;
