const { fork } = require('child_process')
const path = require('path')
const http = require('http')

const results = { passed: 0, failed: 0 }
const cycles = 2

function assert(label, ok, detail = '') {
  if (ok) { console.log(`  PASS  ${label}`); results.passed++ }
  else { console.log(`  FAIL  ${label} ${detail}`); results.failed++ }
}

function wait(ms) { return new Promise(r => setTimeout(r, ms)) }

function httpGet(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = ''
      res.on('data', c => data += c)
      res.on('end', () => resolve({ status: res.statusCode, body: data }))
    }).on('error', reject)
  })
}

async function runCycle(port) {
  console.log(`\n=== Cycle on port ${port} ===`)

  const child = fork(path.resolve(__dirname, 'src', 'index.js'), [], {
    cwd: __dirname,
    stdio: ['pipe', 'pipe', 'pipe', 'ipc'],
    env: { ...process.env, PORT: String(port) }
  })

  let output = ''
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Startup timeout')), 12000)
    child.stdout.on('data', d => { output += d.toString(); if (output.includes('running on port')) { clearTimeout(timeout); resolve() } })
    child.stderr.on('data', d => { output += d.toString() })
    child.on('error', err => { clearTimeout(timeout); reject(err) })
    child.on('exit', code => { clearTimeout(timeout); reject(new Error(`Exit ${code}`)) })
  })

  await wait(1000)

  // T1: Health
  try {
    const r = await httpGet(`http://localhost:${port}/api/health`)
    const j = JSON.parse(r.body)
    assert(`[${port}] Health endpoint`, r.status === 200 && j.status === 'ok')
  } catch (e) { assert(`[${port}] Health endpoint`, false, e.message) }

  // T2: Auth orchestrator providers
  try {
    const r = await httpGet(`http://localhost:${port}/api/auth/orchestrator/providers`)
    const j = JSON.parse(r.body)
    assert(`[${port}] Auth providers`, r.status === 200 && Array.isArray(j) && j.length === 6)
  } catch (e) { assert(`[${port}] Auth providers`, false, e.message) }

  // T3: Auth health
  try {
    const r = await httpGet(`http://localhost:${port}/api/auth/health/status`)
    assert(`[${port}] Auth health`, r.status === 200)
  } catch (e) { assert(`[${port}] Auth health`, false, e.message) }

  // T4: Expanded diagnostics
  try {
    const r = await httpGet(`http://localhost:${port}/api/auth/orchestrator/diagnostics/expanded`)
    const j = JSON.parse(r.body)
    assert(`[${port}] Expanded diagnostics`, r.status === 200 && j.persistence && j.persistence.vault)
  } catch (e) { assert(`[${port}] Expanded diagnostics`, false, e.message) }

  // T5: Runtime info
  try {
    const r = await httpGet(`http://localhost:${port}/api/system/runtime`)
    const j = JSON.parse(r.body)
    assert(`[${port}] Runtime info`, r.status === 200 && j.success && j.services.length >= 11)
    const hasOauth = j.services.some(s => s.name === 'oauthRateLimiter' && s.active)
    assert(`[${port}] OAuthRateLimiter active`, hasOauth)
    const hasOrch = j.services.some(s => s.name === 'authOrchestrator' && s.active)
    assert(`[${port}] AuthOrchestrator active`, hasOrch)
    const noCallbackServer = j.services.every(s => s.name !== 'localCallbackServer' || !s.active)
    assert(`[${port}] No orphaned callback server`, noCallbackServer)
  } catch (e) { assert(`[${port}] Runtime info`, false, e.message) }

  // T6: System diagnostics
  try {
    const r = await httpGet(`http://localhost:${port}/api/system/diagnostics`)
    const j = JSON.parse(r.body)
    assert(`[${port}] System diagnostics`, r.status === 200 && j.success)
  } catch (e) { assert(`[${port}] System diagnostics`, false, e.message) }

  // T7: Auth adapter diagnostics
  try {
    const r = await httpGet(`http://localhost:${port}/api/auth/adapters/diagnostics`)
    assert(`[${port}] Adapter diagnostics`, r.status === 200)
  } catch (e) { assert(`[${port}] Adapter diagnostics`, false, e.message) }

  // T8: Legacy auth route
  try {
    const r = await httpGet(`http://localhost:${port}/api/auth/providers`)
    assert(`[${port}] Legacy auth providers`, r.status === 200)
  } catch (e) { assert(`[${port}] Legacy auth providers`, false, e.message) }

  // T9: Vault listing
  try {
    const r = await httpGet(`http://localhost:${port}/api/auth/adapters/vault`)
    assert(`[${port}] Vault listing`, r.status === 200)
  } catch (e) { assert(`[${port}] Vault listing`, false, e.message) }

  // T10: Session listing
  try {
    const r = await httpGet(`http://localhost:${port}/api/auth/adapters/sessions`)
    assert(`[${port}] Session listing`, r.status === 200)
  } catch (e) { assert(`[${port}] Session listing`, false, e.message) }

  // Cleanup
  child.kill('SIGTERM')
  await wait(2000)
  try { child.kill('SIGKILL') } catch {}

  const alive = await new Promise(r => {
    try { r(!child.killed) } catch { r(false) }
  })
  assert(`[${port}] Process terminated`, !alive || child.killed, 'Process did not die')
}

async function main() {
  console.log('=== PRODUCTION HARDENING RUNTIME VERIFICATION ===')
  console.log(`Running ${cycles} restart cycles`)

  for (let i = 0; i < cycles; i++) {
    const port = 3090 + i
    try { await runCycle(port) } catch (e) { console.log(`  Cycle ${i + 1} crashed: ${e.message}`); results.failed++ }
  }

  console.log(`\n=== RESULTS: ${results.passed} passed, ${results.failed} failed ===`)
  process.exit(results.failed > 0 ? 1 : 0)
}

main().catch(e => { console.error('Fatal:', e); process.exit(1) })
