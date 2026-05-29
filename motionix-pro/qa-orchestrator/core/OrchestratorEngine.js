const { ProcessManager } = require('./ProcessManager');
const { DiagnosticsClient } = require('./DiagnosticsClient');
const { Reporter } = require('./Reporter');
const { TestRunner } = require('../testing/TestRunner');
const { BrowserAutomation } = require('../testing/BrowserAutomation');
const { VerificationEngine } = require('../testing/VerificationEngine');
const { PatchEngine } = require('../patching/PatchEngine');
const { LegacyCleanup } = require('../patching/LegacyCleanup');

class OrchestratorEngine {
  constructor(config) {
    this.config = config;
    this.procman = new ProcessManager();
    this.diagnostics = new DiagnosticsClient(`http://localhost:${config.backend.port}`);
    this.testRunner = new TestRunner(config.paths.root);
    this.browser = new BrowserAutomation();
    this.verifier = new VerificationEngine(this.diagnostics);
    this.patcher = new PatchEngine(config.paths.root, config.forbidden.patchPatterns);
    this.cleanup = new LegacyCleanup(config.paths.root);
    this.reporter = new Reporter(config.paths.reports);

    this.state = {
      phase: 'init',
      iteration: 0,
      retries: {},
      blocked: false,
      fatal: null,
    };
  }

  async run(options = {}) {
    const { quick = false, testOnly = false, cleanupOnly = false } = options;

    this.reporter.addPhase('init', 'started', { mode: quick ? 'quick' : 'full' });
    console.log('\n' + '='.repeat(60));
    console.log('  Motionix Pro QA Orchestrator');
    console.log('  Autonomous QA + Self-Healing Pipeline');
    console.log('='.repeat(60) + '\n');
    console.log(`Session: ${this.reporter.data.sessionId}`);
    console.log(`Mode: ${quick ? 'quick' : 'full'}`);
    console.log(`Backend port: ${this.config.backend.port}`);
    console.log(`Frontend port: ${this.config.frontend.port}\n`);

    try {
      if (cleanupOnly) {
        console.log('[Cleanup-Only Mode]\n');
        this.reporter.addPhase('cleanup-scan', 'started');
        await this._detectLegacy();
        await this._generateReport();
        return this.reporter.finalize();
      }

      if (testOnly) {
        console.log('[Test-Only Mode]\n');
        this.reporter.addPhase('connect', 'started');

        const health = await this.diagnostics.healthCheck();
        const backendWasRunning = health.ok;
        if (backendWasRunning) {
          console.log(`  Backend running (uptime ${health.data.uptime.toFixed(1)}s)`);
          console.log('  Running HTTP endpoint tests before integration tests\n');
          await this._executeHttpTests();
        } else {
          console.log('  No backend running - HTTP tests will be skipped\n');
        }

        await this._executeIntegrationTests(backendWasRunning);
        await this._checkDiagnostics();
        await this._generateReport();
        return this.reporter.finalize();
      }

      const servicesUp = await this._startServices();
      if (!servicesUp) {
        this.state.blocked = true;
        this.reporter.addIssue({ severity: 'fatal', detail: 'Failed to start services', file: 'orchestrator' });
        await this._cleanup();
        await this._generateReport();
        return this.reporter.finalize();
      }

      await this.browser.init();

      while (this.state.phase !== 'complete' && !this.state.blocked) {
        this.state.iteration++;

        switch (this.state.phase) {
          case 'init':
            await this._transition('test', 'services started');
            break;

          case 'test':
            await this._executeTests();
            await this._checkDiagnostics();
            break;

          case 'diagnose':
            await this._diagnoseIssues();
            break;

          case 'patch':
            await this._patchAndCleanup();
            break;

          case 'retest':
            await this._restartAndRetest();
            break;

          case 'verify':
            await this._verifyFixes();
            break;

          case 'final-test':
            await this._comprehensiveVerify();
            break;

          case 'cleanup':
            await this._cleanup();
            break;

          case 'report':
            await this._generateReport();
            this.state.phase = 'complete';
            break;

          default:
            this.state.blocked = true;
        }
      }
    } catch (err) {
      console.error(`\n[FATAL] ${err.message}`);
      this.reporter.addIssue({ severity: 'fatal', detail: err.message, file: 'orchestrator' });
      this.state.fatal = err;
    } finally {
      await this.procman.killAll();
      await this.browser.close();
    }

    if (!this.state.fatal && this.state.phase !== 'complete') {
      if (this.state.phase !== 'report' && this.state.phase !== 'cleanup') {
        await this._cleanup();
      }
      if (this.state.phase !== 'report') {
        await this._generateReport();
      }
    }

    return this.reporter.finalize();
  }

  async _startServices() {
    console.log('[Phase] Starting services...\n');

    const backend = await this.procman.startBackend(this.config.backend);
    if (!backend.ok) {
      console.error(`  FAILED to start backend: ${backend.error}`);
      return false;
    }
    console.log(`  Backend started (PID ${backend.pid})`);

    const portOpen = await this.procman.waitForPortUsed(this.config.backend.port, 15000);
    if (!portOpen) {
      console.error('  FAILED: Backend port not in use');
      return false;
    }
    console.log(`  Backend listening on port ${this.config.backend.port}`);

    await new Promise(r => setTimeout(r, 1000));

    const health = await this.diagnostics.healthCheck();
    if (health.ok) {
      console.log(`  Health check: OK (uptime ${health.data.uptime.toFixed(1)}s)`);
    } else {
      console.warn(`  Health check: ${health.error || 'unavailable'}`);
    }

    if (!this.config.frontend) {
      this.reporter.addPhase('start-services', 'passed', { detail: 'backend only' });
      this.reporter.setServices(this.procman.getStatus());
      return true;
    }

    console.log('');
    const frontend = await this.procman.startFrontend(this.config.frontend);
    if (frontend.ok) {
      console.log(`  Frontend started (PID ${frontend.pid})`);
      await new Promise(r => setTimeout(r, 3000));
    } else {
      console.warn(`  Frontend start: ${frontend.error} (continuing without)`);
    }

    this.reporter.addPhase('start-services', 'passed', { detail: 'services running' });
    this.reporter.setServices(this.procman.getStatus());
    return true;
  }

  async _executeHttpTests() {
    console.log('\n[Phase] HTTP endpoint tests...\n');
    const results = await this.testRunner.runHttpEndpointTests(`http://localhost:${this.config.backend.port}`);
    for (const r of results) {
      this.reporter.addTestResult(r);
      const icon = r.passed ? '✓' : '✗';
      console.log(`  ${icon} ${r.name}: ${r.detail || r.status}`);
    }
    const p = results.filter(r => r.passed).length;
    console.log(`\n  HTTP tests: ${p}/${results.length} passed\n`);
  }

  async _executeIntegrationTests(killBackend) {
    if (killBackend) {
      console.log('[Phase] Preparing for integration tests...');
      console.log('  Stopping existing backend...\n');
      this.procman.killById('backend');
      await new Promise(r => setTimeout(r, 1000));
      this.procman.killByPort(this.config.backend.port);
      await new Promise(r => setTimeout(r, 2000));
    }

    console.log('[Phase] Running integration tests...\n');
    this.testRunner.results = [];
    const integrationResults = await this.testRunner.runAllIntegrationTests();
    for (const r of integrationResults) {
      this.reporter.addTestResult(r);
      const icon = r.passed ? '✓' : '✗';
      console.log(`  ${icon} ${r.name}: ${r.detail || r.error || 'OK'}`);
    }
    const p = integrationResults.filter(r => r.passed).length;
    console.log(`\n  Integration tests: ${p}/${integrationResults.length} passed`);

    console.log('');
    console.log('[Phase] Restoring backend...');
    this.procman.killByPort(this.config.backend.port);
    await new Promise(r => setTimeout(r, 1000));
    const restored = await this.procman.startBackend(this.config.backend);
    if (restored.ok) {
      console.log(`  Backend restored (PID ${restored.pid})`);
      await this.procman.waitForPortUsed(this.config.backend.port, 15000);
      await new Promise(r => setTimeout(r, 1000));
    } else {
      console.warn(`  WARNING: Backend restore failed: ${restored.error}\n`);
    }
  }

  async _executeTests() {
    console.log('\n[Phase] Running tests...\n');
    this.testRunner.results = [];
    let passed = 0;
    let total = 0;

    const backendRunning = await this.diagnostics.healthCheck().then(r => r.ok).catch(() => false);

    if (backendRunning) {
      const httpResults = await this.testRunner.runHttpEndpointTests(`http://localhost:${this.config.backend.port}`);
      for (const r of httpResults) {
        this.reporter.addTestResult(r);
        if (r.passed) passed++;
        total++;
        const icon = r.passed ? '✓' : '✗';
        console.log(`  ${icon} ${r.name}: ${r.detail || r.status}`);
      }
      console.log('');

      this.procman.killById('backend');
      await new Promise(r => setTimeout(r, 1000));
      this.procman.killByPort(this.config.backend.port);
      await new Promise(r => setTimeout(r, 2000));
    } else {
      console.log('  No backend running - HTTP tests skipped\n');
    }

    console.log('  Running integration tests...');
    const integrationResults = await this.testRunner.runAllIntegrationTests();
    for (const r of integrationResults) {
      this.reporter.addTestResult(r);
      if (r.passed) passed++;
      total++;
      const icon = r.passed ? '✓' : '✗';
      console.log(`  ${icon} ${r.name}: ${r.detail || r.error || 'OK'}`);
    }

    console.log('');
    console.log('  Restoring backend...');
    this.procman.killByPort(this.config.backend.port);
    await new Promise(r => setTimeout(r, 1000));
    const restored = await this.procman.startBackend(this.config.backend);
    if (restored.ok) {
      console.log(`  Backend restored (PID ${restored.pid})`);
      await this.procman.waitForPortUsed(this.config.backend.port, 15000);
      await new Promise(r => setTimeout(r, 1000));
    } else {
      console.warn(`  WARNING: Backend restore failed: ${restored.error}`);
    }

    console.log(`\n  Test summary: ${passed}/${total} passed`);

    if (this.state.phase === 'retest' || this.state.phase === 'final-test') return;

    if (total > 0 && passed === total) {
      await this._transition('final-test', 'all tests passed');
    } else {
      await this._transition('diagnose', `${total - passed} tests failed`);
    }
  }

  async _checkDiagnostics() {
    console.log('\n[Phase] Checking diagnostics...\n');

    const diag = await this.diagnostics.getDiagnostics();
    if (diag.ok) {
      this.reporter.addDiagnosticsSnapshot(diag.data.diagnostics || diag.data);
      console.log(`  Diagnostics API: available`);
      console.log(`  TraceId: ${diag.data.diagnostics?.traceId || diag.data.traceId || 'N/A'}`);
    } else {
      console.warn(`  Diagnostics API: ${diag.error}`);
    }

    const wsResult = await this.diagnostics.checkWebSocket();
    if (wsResult.ok) {
      console.log(`  WebSocket: connected`);
      try { wsResult.ws.close(); } catch (_) {}
    } else {
      console.warn(`  WebSocket: ${wsResult.error}`);
    }
  }

  async _diagnoseIssues() {
    console.log('\n[Phase] Diagnosing issues...\n');

    const issues = [];

    const verifyResult = await this.verifier.comprehensiveVerify();
    const failedVerifications = verifyResult.results.filter(r => !r.passed);
    for (const v of failedVerifications) {
      issues.push({
        severity: 'verification',
        detail: `${v.name}: ${v.detail}`,
        file: 'verification',
      });
    }

    const patchIssues = await this.patcher.detectIssues();
    for (const pi of patchIssues.slice(0, 20)) {
      issues.push(pi);
      console.log(`  Detected: ${pi.file}:${pi.line} - ${pi.type}`);
    }

    const timeline = await this.diagnostics.getErrorTimeline();
    if (timeline.ok && timeline.errors.length > 0) {
      for (const err of timeline.errors.slice(0, 10)) {
        issues.push({
          severity: 'timeline-error',
          detail: `Timeline event: ${err.type} - ${err.message || JSON.stringify(err).slice(0, 100)}`,
          file: 'timeline',
        });
        this.reporter.addTraceId(err.traceId || 'N/A', err.message || 'Timeline error');
      }
      console.log(`  Found ${timeline.errors.length} error events in timeline`);
    }

    const logs = await this.diagnostics.getLogs({ level: 'error', limit: 20 });
    if (logs.ok && logs.data) {
      const errorLogs = logs.data.logs || logs.data.entries || [];
      if (errorLogs.length > 0) {
        console.log(`  Found ${errorLogs.length} error-level log entries`);
      }
    }

    for (const issue of issues) {
      this.reporter.addIssue(issue);
    }

    if (issues.length === 0) {
      console.log('  No issues detected');
      await this._transition('final-test', 'clean diagnostics');
      return;
    }

    console.log(`\n  Total issues: ${issues.length}`);
    const patchable = issues.filter(i => i.severity === 'medium' || i.severity === 'low');
    if (patchable.length > 0) {
      await this._transition('patch', `${patchable.length} patchable issues`);
    } else {
      await this._transition('final-test', 'non-patchable issues only');
    }
  }

  async _patchAndCleanup() {
    console.log('\n[Phase] Patching issues...\n');

    const patchResults = await this.patcher.applyAllAutoFixes();
    const applied = patchResults.filter(r => r.applied);
    for (const p of applied) {
      this.reporter.addPatch(p);
      console.log(`  ✓ ${p.file}: ${p.detail || p.type}`);
    }
    const failed = patchResults.filter(r => !r.applied);
    for (const f of failed) {
      if (f.reason !== 'unknown-type') {
        console.log(`  - ${f.issue?.file || '?'}: ${f.reason}`);
      }
    }

    const detectedCount = this.patcher.getSummary().detected;
    console.log(`\n  Patches applied: ${applied.length}/${detectedCount}`);

    await this._transition('retest', `${applied.length} patches applied`);
  }

  async _restartAndRetest() {
    console.log('\n[Phase] Restarting and retesting...\n');

    const backend = this.procman.processes.get('backend');
    if (backend && backend.proc.exitCode === null) {
      console.log('  Restarting backend...');
      this.procman.killById('backend');
      await new Promise(r => setTimeout(r, 2000));

      const restarted = await this.procman.startBackend(this.config.backend);
      if (!restarted.ok) {
        console.error(`  FAILED to restart backend: ${restarted.error}`);
        this.reporter.addIssue({ severity: 'fatal', detail: 'Backend restart failed after patching', file: 'orchestrator' });
        this.state.blocked = true;
        return;
      }
      console.log(`  Backend restarted (PID ${restarted.pid})`);

      const portOpen = await this.procman.waitForPortUsed(this.config.backend.port, 15000);
        if (!portOpen) {
          console.error('  FAILED: Backend port not in use after restart');
          this.state.blocked = true;
          return;
        }
      await new Promise(r => setTimeout(r, 1000));
      console.log('  Backend ready\n');
    }

    await this._executeTests();
    await this._transition('verify', 'retest complete');
  }

  async _verifyFixes() {
    console.log('\n[Phase] Verifying fixes...\n');

    const summary = this.verifier.getSummary();
    const timeline = await this.diagnostics.getErrorTimeline();
    const timelineClean = timeline.ok && timeline.errors.length === 0;

    const allPassed = summary.passed === summary.total && timelineClean;

    if (allPassed) {
      console.log('  All verifications passed');
      this.reporter.addVerifiedFlow('All diagnostics checks');
      this.reporter.addVerifiedFlow('Timeline error-free');
      await this._transition('final-test', 'fixes verified');
    } else {
      const retryCount = this.state.retries['verify'] || 0;
      this.state.retries['verify'] = retryCount + 1;

      if (retryCount < this.config.oracle.maxRetries) {
        console.log(`  ${summary.total - summary.passed} verifications failed, timeline errors: ${!timelineClean}`);
        console.log(`  Retry ${retryCount + 1}/${this.config.oracle.maxRetries}`);
        await this._transition('diagnose', 're-diagnosing after patch');
      } else {
        console.log('  Max retries reached, proceeding with remaining issues');
        for (const r of summary.results.filter(r => !r.passed)) {
          this.reporter.addRemainingIssue({ severity: 'verification', detail: r.detail, file: r.name });
        }
        await this._transition('final-test', 'max retries, continuing');
      }
    }
  }

  async _comprehensiveVerify() {
    console.log('\n[Phase] Comprehensive verification...\n');

    const diagResult = await this.diagnostics.getDiagnostics();
    if (diagResult.ok) {
      this.reporter.addDiagnosticsSnapshot(diagResult.data.diagnostics || diagResult.data);
    }

    const summary = await this.verifier.comprehensiveVerify();
    console.log(`  Verification: ${summary.passed}/${summary.total} passed (${summary.rate})`);

    for (const r of summary.results) {
      const icon = r.passed ? '✓' : '✗';
      console.log(`  ${icon} ${r.name}: ${r.detail}`);
    }

    const browserResults = await this._tryBrowserTests();
    for (const r of browserResults) {
      this.reporter.addTestResult(r);
    }

    await this._detectLegacy();

    if (summary.passed === summary.total) {
      this.reporter.addVerifiedFlow('Comprehensive diagnostics verification');
    }

    await this._transition('cleanup', 'comprehensive verification done');
  }

  async _tryBrowserTests() {
    if (!this.browser._available) {
      console.log('\n  [Browser tests skipped - Playwright not installed]');
      return [];
    }

    console.log('\n  Running browser tests...');
    const results = [];

    const launch = await this.browser.launch(true);
    if (!launch.ok) {
      results.push({ name: 'Browser launch', passed: false, error: launch.error });
      return results;
    }

    const nav = await this.browser.navigate(`http://localhost:${this.config.frontend.port}`, 30000);
    if (!nav.ok) {
      results.push({ name: 'Frontend navigation', passed: false, error: nav.error });
      await this.browser.close();
      return results;
    }
    results.push({ name: 'Frontend loads', passed: true, detail: nav.url });
    console.log('  ✓ Frontend page loads');

    const diagChecks = await this.browser.diagnosticsPanelChecks();
    for (const check of diagChecks) {
      results.push({ name: `UI: ${check.name}`, passed: check.passed, detail: check.detail });
      const icon = check.passed ? '✓' : '○';
      console.log(`  ${icon} ${check.name}: ${check.passed ? 'found' : 'not found'}`);
    }

    await this.browser.close();
    return results;
  }

  async _detectLegacy() {
    console.log('\n[Phase] Legacy code detection...\n');

    const scan = await this.cleanup.scan();

    if (scan.emptyFiles && scan.emptyFiles.length > 0) {
      console.log(`  Empty/minimal files: ${scan.emptyFiles.length}`);
      for (const e of scan.emptyFiles.slice(0, 10)) {
        console.log(`    ${e.file} (${e.size}B)`);
      }
    }

    if (scan.staleDirs && scan.staleDirs.length > 0) {
      console.log(`  Stale directory patterns: ${scan.staleDirs.length}`);
    }

    if (scan.commentedRoutes && scan.commentedRoutes.length > 0) {
      console.log(`  Commented-out routes: ${scan.commentedRoutes.length}`);
      for (const r of scan.commentedRoutes.slice(0, 10)) {
        console.log(`    ${r.file}:${r.line} - ${r.content.slice(0, 80)}`);
      }
    }

    if (scan.duplicateFiles && scan.duplicateFiles.length > 0) {
      console.log(`  Duplicate basename sets: ${scan.duplicateFiles.length}`);
      for (const d of scan.duplicateFiles.slice(0, 5)) {
        console.log(`    ${d.name}:`);
        for (const p of d.paths) console.log(`      - ${p}`);
      }
    }

    const total = this.cleanup.getSummary();
    console.log(`\n  Total legacy patterns found: ${total.totalRemoved || 0} removed, ${JSON.stringify({ empty: total.emptyFiles, staleDirs: total.staleDirs, commentedRoutes: total.commentedRoutes, duplicates: total.duplicateSets })}`);

    for (const r of this.cleanup.removed) {
      this.reporter.addStaleRemoved(r.file, r.reason);
    }
  }

  async _cleanup() {
    console.log('\n[Phase] Cleaning up...\n');
    console.log('  Stopping all processes...');
    await this.procman.killAll();
    await this.browser.close();
    const pids = this.procman.killByPort(this.config.backend.port);
    if (pids.length > 0) console.log(`  Killed ${pids.length} orphaned backend process(es)`);
    const fpids = this.procman.killByPort(this.config.frontend.port);
    if (fpids.length > 0) console.log(`  Killed ${fpids.length} orphaned frontend process(es)`);
    console.log('  Cleanup complete');

    this.reporter.addPhase('cleanup', 'completed');
    await this._transition('report', 'cleanup done');
  }

  async _generateReport() {
    this.reporter.addPhase('complete', 'completed');
    const report = this.reporter.writeReport();

    const summary = {
      phases: this.reporter.data.phases.length,
      tests: this.reporter.data.tests.length,
      patches: this.reporter.data.patches.length,
      staleRemoved: this.reporter.data.staleFilesRemoved.length,
      remaining: this.reporter.data.remainingIssues.length,
      verified: this.reporter.data.verified.length,
      duration: (this.reporter.data.duration / 1000).toFixed(1) + 's',
    };

    console.log('\n' + '='.repeat(60));
    console.log('  ORCHESTRATION COMPLETE');
    console.log('='.repeat(60));
    console.log(`  Session:  ${this.reporter.data.sessionId}`);
    console.log(`  Duration: ${summary.duration}`);
    console.log(`  Phases:   ${summary.phases}`);
    console.log(`  Tests:    ${summary.tests}`);
    if (summary.patches > 0) console.log(`  Patches:  ${summary.patches}`);
    if (summary.staleRemoved > 0) console.log(`  Stale:    ${summary.staleRemoved} files removed`);
    console.log(`  Verified: ${summary.verified} flows`);
    console.log(`  Issues:   ${summary.remaining} remaining`);
    console.log(`  Report:   ${report.mdFile}`);
    console.log('='.repeat(60) + '\n');

    this.state.phase = 'complete';
  }

  async _transition(nextPhase, reason) {
    const prev = this.state.phase;
    this.reporter.addPhase(prev, 'completed', { duration: `${((Date.now() - (this.reporter.data.startTime ? new Date(this.reporter.data.startTime).getTime() : Date.now())) / 1000).toFixed(1)}s`, next: nextPhase, reason });
    this.state.phase = nextPhase;
  }
}

module.exports = { OrchestratorEngine };
