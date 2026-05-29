class VerificationEngine {
  constructor(diagnosticsClient) {
    this.diagnostics = diagnosticsClient;
    this.results = [];
  }

  _record(type, name, passed, detail = '') {
    this.results.push({ type, name, passed, detail, timestamp: Date.now() });
    return passed;
  }

  async verifyHttp(endpoint, expectedStatus = 200) {
    try {
      const res = await this.diagnostics.restApi.get(endpoint);
      return this._record(
        'http',
        `GET ${endpoint}`,
        res.status === expectedStatus,
        res.status === expectedStatus ? `status ${res.status}` : `expected ${expectedStatus} got ${res.status}`
      );
    } catch (err) {
      return this._record('http', `GET ${endpoint}`, false, err.message);
    }
  }

  async verifyHealth() {
    const result = await this.diagnostics.healthCheck();
    return this._record(
      'health',
      'System health check',
      result.ok && result.data && result.data.status === 'ok',
      result.ok ? JSON.stringify(result.data) : result.error
    );
  }

  async verifyDiagnosticsAvailable() {
    const result = await this.diagnostics.getDiagnostics();
    return this._record(
      'diagnostics',
      'Diagnostics API',
      result.ok && result.data && result.data.success,
      result.ok ? 'available' : result.error
    );
  }

  async verifyTimelineNoErrors() {
    const result = await this.diagnostics.getErrorTimeline();
    const passed = result.ok && result.errors.length === 0;
    return this._record(
      'timeline',
      'Timeline error-free',
      passed,
      result.ok ? `${result.errors.length} errors in ${result.total} events` : result.error
    );
  }

  async verifyWebSocket() {
    const result = await this.diagnostics.checkWebSocket();
    if (result.ws) {
      try { result.ws.close(); } catch (_) {}
    }
    return this._record(
      'websocket',
      'WebSocket connectivity',
      result.ok,
      result.ok ? 'connected' : result.error
    );
  }

  async verifyProviders() {
    const result = await this.diagnostics.getActiveProviders();
    const passed = result.ok && result.data && result.data.success !== false;
    const providerCount = result.data && result.data.data
      ? Object.keys(result.data.data).length
      : (result.data && result.data.providers ? Object.keys(result.data.providers).length : 0);
    return this._record(
      'providers',
      'Provider states available',
      passed,
      passed ? `${providerCount} providers` : (result.error || 'no providers')
    );
  }

  async verifyLogs() {
    const result = await this.diagnostics.getLogs({ level: 'error', limit: 50 });
    const errorCount = result.ok
      ? ((result.data && result.data.logs ? result.data.logs : result.data.entries || []).length)
      : -1;
    const passed = result.ok && (errorCount === 0);
    return this._record(
      'logs',
      'No error-level logs',
      passed,
      result.ok ? `${errorCount} error logs` : result.error
    );
  }

  async verifyAllEndpoints() {
    const endpoints = [
      '/api/health',
      '/api/system/diagnostics',
      '/api/system/diagnostics/timeline',
      '/api/system/diagnostics/logs',
      '/api/system/health',
      '/api/providers/active',
      '/api/auth/health',
      '/api/system/metrics',
    ];
    let passed = 0;
    for (const ep of endpoints) {
      if (await this.verifyHttp(ep)) passed++;
    }
    return { passed, total: endpoints.length };
  }

  async comprehensiveVerify() {
    await Promise.all([
      this.verifyHealth(),
      this.verifyDiagnosticsAvailable(),
      this.verifyTimelineNoErrors(),
      this.verifyWebSocket(),
      this.verifyProviders(),
      this.verifyLogs(),
    ]);
    return this.getSummary();
  }

  getSummary() {
    const passed = this.results.filter(r => r.passed).length;
    const total = this.results.length;
    return {
      passed,
      total,
      rate: total > 0 ? ((passed / total) * 100).toFixed(1) + '%' : '0%',
      results: this.results,
    };
  }
}

module.exports = { VerificationEngine };
