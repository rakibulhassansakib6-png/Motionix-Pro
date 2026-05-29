const axios = require('axios');
const WebSocket = require('ws');

class DiagnosticsClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.api = axios.create({
      baseURL: `${baseUrl}/api/system`,
      timeout: 5000,
      validateStatus: () => true,
    });
    this.restApi = axios.create({
      baseURL: baseUrl,
      timeout: 5000,
      validateStatus: () => true,
    });
  }

  async healthCheck() {
    try {
      const res = await this.restApi.get('/api/health');
      return { ok: res.status === 200, status: res.status, data: res.data };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  async getDiagnostics() {
    try {
      const res = await this.api.get('/diagnostics');
      return { ok: res.status === 200, status: res.status, data: res.data };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  async getTimeline(params = {}) {
    try {
      const res = await this.api.get('/diagnostics/timeline', { params });
      return { ok: res.status === 200, status: res.status, data: res.data };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  async getLogs(params = {}) {
    try {
      const res = await this.api.get('/diagnostics/logs', { params });
      return { ok: res.status === 200, status: res.status, data: res.data };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  async getActiveProviders() {
    try {
      const res = await this.restApi.get('/api/providers/active');
      return { ok: res.status === 200, status: res.status, data: res.data };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  async getAuthHealth() {
    try {
      const res = await this.restApi.get('/api/auth/health');
      return { ok: res.status === 200, status: res.status, data: res.data };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  async getMetrics() {
    try {
      const res = await this.api.get('/metrics');
      return { ok: res.status === 200, status: res.status, data: res.data };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  async checkWebSocket() {
    return new Promise(resolve => {
      const timer = setTimeout(() => {
        resolve({ ok: false, error: 'WebSocket connection timeout (5s)' });
      }, 5000);

      try {
        const ws = new WebSocket('ws://localhost:3001/ws/live');
        ws.on('open', () => {
          clearTimeout(timer);
          ws.send(JSON.stringify({ type: 'subscribe', channel: 'runtime.heartbeat' }));
          resolve({ ok: true, ws });
        });
        ws.on('error', err => {
          clearTimeout(timer);
          resolve({ ok: false, error: err.message });
        });
        ws.on('unexpected-response', (req, resp) => {
          clearTimeout(timer);
          resolve({ ok: false, error: `HTTP ${resp.statusCode}` });
        });
      } catch (err) {
        clearTimeout(timer);
        resolve({ ok: false, error: err.message });
      }
    });
  }

  async getErrorTimeline() {
    const result = await this.getTimeline({ limit: 200 });
    if (!result.ok) return result;
    const allEvents = result.data.events || result.data || [];
    const errors = (Array.isArray(allEvents) ? allEvents : []).filter(
      e =>
        (e.type && e.type.toLowerCase().includes('error')) ||
        e.level === 'error' ||
        e.status === 'error' ||
        (e.metadata && e.metadata.status === 'error')
    );
    return { ok: true, errors, total: allEvents.length };
  }

  async postCrashReport(report) {
    try {
      const res = await this.api.post('/diagnostics/crash', report);
      return { ok: res.status === 200, data: res.data };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  async postLogs(logs) {
    try {
      const res = await this.api.post('/logs/ingest', { logs });
      return { ok: res.status === 200, data: res.data };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  async checkExistingEndpoints() {
    const endpoints = [
      '/api/auth/orchestrator/providers',
      '/api/live/state',
      '/api/ae/status',
      '/api/providers',
      '/api/system/architecture',
    ];
    const results = {};
    for (const ep of endpoints) {
      try {
        const res = await this.restApi.get(ep);
        results[ep] = { ok: res.status >= 200 && res.status < 500, status: res.status };
      } catch (err) {
        results[ep] = { ok: false, error: err.message };
      }
    }
    return results;
  }
}

module.exports = { DiagnosticsClient };
