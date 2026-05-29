#!/usr/bin/env node

const path = require('path');
const config = require('./config');
const { OrchestratorEngine } = require('./core/OrchestratorEngine');

const args = process.argv.slice(2);
const options = {
  quick: args.includes('--quick') || args.includes('-q'),
  testOnly: args.includes('--test-only') || args.includes('-t'),
  cleanupOnly: args.includes('--cleanup-only') || args.includes('-c'),
  help: args.includes('--help') || args.includes('-h'),
};

if (options.help) {
  console.log(`
Motionix Pro QA Orchestrator - Autonomous QA + Self-Healing Pipeline

Usage: node index.js [options]

Options:
  -q, --quick        Quick mode: start, quick test, report
  -t, --test-only    Test mode: start services, run tests, report (no patches)
  -c, --cleanup-only Cleanup mode: scan legacy code, report (no services)
  -h, --help         Show this help

Default (full): start services → test → diagnose → patch → retest → verify → report

Report output: ${config.paths.reports}
`);
  process.exit(0);
}

async function main() {
  const engine = new OrchestratorEngine(config);

  process.on('SIGINT', async () => {
    console.log('\n\n[!] Interrupted, cleaning up...');
    await engine.procman.killAll();
    await engine.browser.close();
    process.exit(130);
  });

  process.on('SIGTERM', async () => {
    console.log('\n\n[!] Terminated, cleaning up...');
    await engine.procman.killAll();
    await engine.browser.close();
    process.exit(143);
  });

  process.on('unhandledRejection', (err) => {
    console.error('[!] Unhandled rejection:', err.message);
  });

  const result = await engine.run(options);

  const failed = result.remainingIssues.length > 0;
  process.exit(failed ? 1 : 0);
}

main().catch(err => {
  console.error('Fatal orchestrator error:', err);
  process.exit(1);
});
