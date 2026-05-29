const { fork } = require('child_process');
const path = require('path');

class TestRunner {
  constructor(workDir) {
    this.workDir = workDir;
    this.results = [];
  }

  async _httpGet(url, timeout = 5000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      return { statusCode: res.status, ok: res.ok, body: await res.text() };
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
  }

  async runIntegrationTest(testFile, timeout = 60000) {
    const testPath = path.resolve(this.workDir, 'backend', testFile);
    const testName = path.basename(testFile);

    return new Promise(resolve => {
      const child = fork(testPath, [], {
        cwd: path.dirname(testPath),
        stdio: ['pipe', 'pipe', 'pipe', 'ipc'],
        env: { ...process.env, NODE_ENV: 'test' },
      });

      let output = '';
      child.stdout.on('data', d => { output += d.toString(); });
      child.stderr.on('data', d => { output += d.toString(); });

      const timer = setTimeout(() => {
        child.kill('SIGKILL');
        resolve({
          name: testName,
          file: testFile,
          passed: false,
          error: `Timeout after ${timeout}ms`,
          output,
        });
      }, timeout);

      child.on('message', msg => {
        if (msg && msg.type === 'result') {
          clearTimeout(timer);
          resolve({
            name: testName,
            file: testFile,
            passed: msg.passed,
            failed: msg.failed,
            detail: `${msg.passed} passed, ${msg.failed} failed`,
            output,
          });
        }
      });

      child.on('exit', code => {
        clearTimeout(timer);
        resolve({
          name: testName,
          file: testFile,
          passed: code === 0,
          exitCode: code,
          detail: code === 0 ? 'exit 0' : `exit ${code}`,
          output,
        });
      });

      child.on('error', err => {
        clearTimeout(timer);
        resolve({
          name: testName,
          file: testFile,
          passed: false,
          error: err.message,
          output,
        });
      });
    });
  }

  async runAllIntegrationTests() {
    const tests = ['test_pass09a.js', 'test_pass09b.js'];
    for (const test of tests) {
      const result = await this.runIntegrationTest(test);
      this.results.push(result);
    }
    return this.results.filter(r => r !== undefined);
  }

  async runHttpEndpointTests(baseUrl) {
    const endpoints = [
      { name: 'Health endpoint', url: `${baseUrl}/api/health`, expect: 200 },
      { name: 'Diagnostics endpoint', url: `${baseUrl}/api/system/diagnostics`, expect: 200 },
      { name: 'Timeline endpoint', url: `${baseUrl}/api/system/diagnostics/timeline`, expect: 200 },
      { name: 'Logs endpoint', url: `${baseUrl}/api/system/diagnostics/logs`, expect: 200 },
      { name: 'Providers endpoint', url: `${baseUrl}/api/providers`, expect: 200 },
      { name: 'Active providers', url: `${baseUrl}/api/providers/active`, expect: 200 },
      { name: 'Auth health', url: `${baseUrl}/api/auth/health/health`, expect: 200 },
      { name: 'Architecture', url: `${baseUrl}/api/system/architecture`, expect: 200 },
      { name: 'Metrics', url: `${baseUrl}/api/system/metrics`, expect: 200 },
      { name: 'System health', url: `${baseUrl}/api/system/health`, expect: 200 },
    ];

    const results = [];
    for (const ep of endpoints) {
      try {
        const res = await this._httpGet(ep.url);
        const code = typeof res.statusCode === 'number' ? res.statusCode : 0;
        const passed = code === ep.expect;
        results.push({
          name: ep.name,
          endpoint: ep.url,
          passed,
          status: code,
          detail: passed ? 'OK' : `Expected ${ep.expect} got ${code} (body: ${(res.body || '').slice(0, 80)})`,
        });
      } catch (err) {
        results.push({
          name: ep.name,
          endpoint: ep.url,
          passed: false,
          error: err.message,
          detail: err.message,
        });
      }
    }

    this.results.push(...results);
    return results;
  }

  getSummary() {
    const passed = this.results.filter(r => r && r.passed).length;
    const total = this.results.filter(r => r).length;
    return { passed, total, rate: total > 0 ? ((passed / total) * 100).toFixed(1) + '%' : '0%' };
  }
}

module.exports = { TestRunner };
