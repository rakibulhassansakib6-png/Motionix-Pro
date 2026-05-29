const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');

class WorkspaceSessionManager extends EventEmitter {
  constructor(opts = {}) {
    super();
    this.basePath = opts.workspacePath || './data/workspace';
    this.sessions = new Map();
    this.activeSession = null;
    this.autoSaveInterval = opts.autoSaveInterval || 30000;
    this._saveTimer = null;
  }

  async initialize() {
    if (!fs.existsSync(this.basePath)) fs.mkdirSync(this.basePath, { recursive: true });
    this._startAutoSave();
  }

  async create(name, metadata = {}) {
    const id = `ws_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const session = {
      id, name, createdAt: Date.now(), updatedAt: Date.now(), lastActiveAt: Date.now(),
      collections: [], moodboards: [], searches: [], preferences: {}, state: 'active', ...metadata
    };
    this.sessions.set(id, session);
    this.activeSession = id;
    this.emit('session:created', { id, name });
    return session;
  }

  async save(sessionId) {
    const session = this.sessions.get(sessionId || this.activeSession);
    if (!session) return;
    session.updatedAt = Date.now();
    const filePath = path.join(this.basePath, `${session.id}.json`);
    fs.writeFileSync(filePath, JSON.stringify(session, null, 2));
  }

  async saveAll() {
    for (const id of this.sessions.keys()) await this.save(id);
  }

  async load(sessionId) {
    const filePath = path.join(this.basePath, `${sessionId}.json`);
    if (!fs.existsSync(filePath)) return null;
    try {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      this.sessions.set(sessionId, data);
      return data;
    } catch { return null; }
  }

  async restore(sessionId) {
    const session = await this.load(sessionId);
    if (session) {
      this.activeSession = sessionId;
      session.state = 'active';
      session.lastActiveAt = Date.now();
      this.emit('session:restored', { id: sessionId });
    }
    return session;
  }

  async close(sessionId) {
    const session = this.sessions.get(sessionId || this.activeSession);
    if (!session) return;
    session.state = 'closed';
    await this.save(sessionId);
    if (this.activeSession === sessionId) this.activeSession = null;
    this.emit('session:closed', { id: sessionId });
  }

  listSessions() {
    if (!fs.existsSync(this.basePath)) return [];
    return fs.readdirSync(this.basePath).filter(f => f.endsWith('.json')).map(f => {
      try { return JSON.parse(fs.readFileSync(path.join(this.basePath, f), 'utf8')); } catch { return null; }
    }).filter(Boolean).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  getSession(sessionId) {
    return this.sessions.get(sessionId || this.activeSession) || null;
  }

  updatePreferences(prefs) {
    const session = this.sessions.get(this.activeSession);
    if (session) Object.assign(session.preferences, prefs);
  }

  _startAutoSave() {
    this._saveTimer = setInterval(() => this.saveAll(), this.autoSaveInterval);
    this._saveTimer.unref();
  }

  getState() {
    return { active: this.activeSession, total: this.sessions.size, path: this.basePath };
  }

  destroy() {
    if (this._saveTimer) clearInterval(this._saveTimer);
    this.sessions.clear();
    this.removeAllListeners();
  }
}

module.exports = WorkspaceSessionManager;
