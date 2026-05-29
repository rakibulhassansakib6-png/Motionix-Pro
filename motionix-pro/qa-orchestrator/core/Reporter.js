const fs = require('fs');
const path = require('path');

class Reporter {
  constructor(reportDir) {
    this.reportDir = reportDir;
    this.data = {
      sessionId: `qa-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      startTime: new Date().toISOString(),
      endTime: null,
      duration: 0,
      phases: [],
      services: {},
      tests: [],
      diagnostics: {},
      patches: [],
      cleanup: [],
      issues: [],
      verified: [],
      traceIds: [],
      staleFilesRemoved: [],
      remainingIssues: [],
    };
  }

  addPhase(name, status, details = {}) {
    this.data.phases.push({
      name,
      status,
      timestamp: new Date().toISOString(),
      ...details,
    });
  }

  addTestResult(result) {
    this.data.tests.push(result);
  }

  addDiagnosticsSnapshot(snapshot) {
    this.data.diagnostics = snapshot;
  }

  addPatch(patch) {
    this.data.patches.push(patch);
  }

  addCleanupAction(action) {
    this.data.cleanup.push(action);
  }

  addIssue(issue) {
    this.data.issues.push(issue);
  }

  addRemainingIssue(issue) {
    this.data.remainingIssues.push(issue);
  }

  addVerifiedFlow(flow) {
    this.data.verified.push(flow);
  }

  addStaleRemoved(file, reason) {
    this.data.staleFilesRemoved.push({ file, reason });
  }

  addTraceId(traceId, context) {
    this.data.traceIds.push({
      traceId,
      context,
      timestamp: new Date().toISOString(),
    });
  }

  finalize() {
    this.data.endTime = new Date().toISOString();
    this.data.duration = new Date(this.data.endTime) - new Date(this.data.startTime);
    return this.data;
  }

  generateMarkdown() {
    const d = this.finalize();
    const lines = [];

    lines.push('# Motionix Pro QA Orchestrator Report\n');
    lines.push(`**Session:** \`${d.sessionId}\``);
    lines.push(`**Duration:** ${(d.duration / 1000).toFixed(1)}s`);
    lines.push(`**Started:** ${d.startTime}`);
    lines.push(`**Ended:** ${d.endTime}\n`);

    lines.push('## Execution Phases\n');
    lines.push('| Phase | Status |');
    lines.push('|---|---|');
    for (const phase of d.phases) {
      lines.push(`| ${phase.name} | ${phase.status} |`);
    }

    if (Object.keys(d.services).length > 0) {
      lines.push('\n## Services\n');
      lines.push('| Service | PID | Uptime (ms) | Running |');
      lines.push('|---|---|---|---|');
      for (const [name, info] of Object.entries(d.services)) {
        lines.push(
          `| ${name} | ${info.pid || '-'} | ${info.uptime || '-'} | ${info.running ? '✅' : '❌'} |`
        );
      }
    }

    if (d.tests.length > 0) {
      lines.push('\n## Tests Executed\n');
      lines.push('| Test | Passed | Details |');
      lines.push('|---|---|---|');
      for (const test of d.tests) {
        const icon = test.passed ? '✅' : '❌';
        lines.push(
          `| ${test.name || test.file || 'test'} | ${icon} | ${test.error || test.status || test.detail || '-'} |`
        );
      }
      const passed = d.tests.filter(t => t.passed).length;
      const total = d.tests.length;
      lines.push(`\n**Test Summary:** ${passed}/${total} passed\n`);
    }

    const totalPatches = d.patches.length + d.staleFilesRemoved.length;
    if (totalPatches > 0) {
      lines.push('## Fixes Applied\n');

      if (d.patches.length > 0) {
        lines.push('### Patches\n');
        lines.push('| File | Type | Detail |');
        lines.push('|---|---|---|');
        for (const p of d.patches) {
          lines.push(`| ${p.file || '?'} | ${p.type || '?'} | ${p.detail || '-'} |`);
        }
      }

      if (d.staleFilesRemoved.length > 0) {
        lines.push('\n### Stale Files Removed\n');
        lines.push('| File | Reason |');
        lines.push('|---|---|');
        for (const s of d.staleFilesRemoved) {
          lines.push(`| ${s.file} | ${s.reason} |`);
        }
      }

      if (d.cleanup.length > 0) {
        lines.push('\n### Other Cleanup\n');
        lines.push('| Action | File |');
        lines.push('|---|---|');
        for (const c of d.cleanup) {
          lines.push(`| ${c.reason || 'removed'} | ${c.file || '-'} |`);
        }
      }
    }

    if (d.verified.length > 0) {
      lines.push('\n## Verified Working Flows\n');
      for (const flow of d.verified) {
        lines.push(`- ✅ ${flow}`);
      }
    }

    if (d.remainingIssues.length > 0) {
      lines.push('\n## Remaining Issues\n');
      for (const issue of d.remainingIssues) {
        lines.push(`- **${issue.severity || 'unknown'}**: ${issue.detail} (${issue.file || '?'})`);
      }
    }

    if (d.traceIds.length > 0) {
      lines.push('\n## Trace IDs for Failures\n');
      lines.push('| TraceId | Context |');
      lines.push('|---|---|');
      for (const t of d.traceIds) {
        lines.push(`| \`${t.traceId}\` | ${t.context} |`);
      }
    }

    const diagSummary = d.diagnostics && typeof d.diagnostics === 'object'
      ? `Providers: ${JSON.stringify(d.diagnostics.providers || {})}, WS: ${JSON.stringify(d.diagnostics.websocket || {})}`
      : 'N/A';
    lines.push('\n## Diagnostics Summary\n');
    lines.push(`\`\`\`\n${diagSummary}\n\`\`\`\n`);

    lines.push('---');
    lines.push(`_Report generated by Motionix Pro QA Orchestrator | Session ${d.sessionId}_`);

    return lines.join('\n');
  }

  writeReport() {
    if (!fs.existsSync(this.reportDir)) {
      fs.mkdirSync(this.reportDir, { recursive: true });
    }

    const d = this.finalize();
    const md = this.generateMarkdown();
    const json = JSON.stringify(d, null, 2);

    const ts = new Date().toISOString().replace(/[:.]/g, '-');
    const mdFile = path.join(this.reportDir, `report-${ts}.md`);
    const jsonFile = path.join(this.reportDir, `report-${ts}.json`);

    fs.writeFileSync(mdFile, md, 'utf8');
    fs.writeFileSync(jsonFile, json, 'utf8');

    process.stdout.write('\n' + '='.repeat(60) + '\n');
    process.stdout.write('  QA ORCHESTRATOR FINAL REPORT\n');
    process.stdout.write('='.repeat(60) + '\n');
    process.stdout.write(md);
    process.stdout.write('\n' + '='.repeat(60) + '\n');
    process.stdout.write(`Report saved: ${mdFile}\n`);
    process.stdout.write(`JSON data:   ${jsonFile}\n`);
    process.stdout.write('='.repeat(60) + '\n\n');

    return { mdFile, jsonFile, report: d };
  }
}

module.exports = { Reporter };
