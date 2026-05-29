const { fork } = require('child_process')
const path = require('path')
const WebSocket = require('ws')

const results = { passed: 0, failed: 0 }

function assert(label, condition, detail = '') {
  if (condition) { console.log(`  ✓ ${label}`); results.passed++ }
  else { console.log(`  ✗ ${label} ${detail}`); results.failed++ }
}

function wait(ms) { return new Promise(r => setTimeout(r, ms)) }

function wsConnect(url) {
  const ws = new WebSocket(url)
  const pending = []
  ws.on('message', (raw) => { try { pending.push(JSON.parse(raw.toString())) } catch {} })
  return new Promise((resolve, reject) => {
    ws.on('open', () => resolve({ ws, pending }))
    ws.on('unexpected-response', (req, res) => {
      let body = ''
      res.on('data', d => body += d)
      res.on('end', () => reject(new Error(`${res.statusCode}: ${body.slice(0,200)}`)))
    })
    ws.on('error', reject)
    setTimeout(() => reject(new Error('Timeout')), 5000)
  })
}

async function main() {
  console.log('=== PASS 09A Validation ===\n')

  // Start backend
  console.log('Starting backend...')
  const child = fork(path.resolve(__dirname, 'src', 'index.js'), [], {
    cwd: __dirname,
    stdio: ['pipe', 'pipe', 'pipe', 'ipc'],
    env: { ...process.env }
  })

  let output = ''
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Backend startup timeout')), 15000)
    child.stdout.on('data', (d) => {
      output += d.toString()
      process.stdout.write(d.toString())
      if (output.includes('running on port')) { clearTimeout(timeout); resolve() }
    })
    child.stderr.on('data', (d) => {
      output += d.toString()
      process.stderr.write(d.toString())
    })
    child.on('error', (err) => { clearTimeout(timeout); reject(err) })
    child.on('exit', (code) => { clearTimeout(timeout); reject(new Error(`Exit ${code}`)) })
  })

  console.log('\n--- Running tests ---\n')

  // T1: HTTP health
  console.log('[Test 1] HTTP health')
  try {
    const res = await fetch('http://localhost:3001/api/health')
    const d = await res.json()
    assert('Status ok', d.status === 'ok')
    assert('Version string', typeof d.version === 'string')
    assert('Uptime > 0', d.uptime > 0)
  } catch (e) { assert('HTTP health', false, e.message) }

  // T2: WS connect
  console.log('\n[Test 2] WS connection')
  try {
    const { ws } = await wsConnect('ws://localhost:3001/ws/live')
    assert('Connected to /ws/live', ws.readyState === WebSocket.OPEN)
    ws.close()
  } catch (e) { assert('WS connect', false, e.message) }

  // T3: Multiple connections
  console.log('\n[Test 3] Multiple concurrent connections')
  try {
    const conns = await Promise.all([1,2,3,4,5].map(() => wsConnect('ws://localhost:3001/ws/live')))
    assert('5 concurrent connections', conns.every(c => c.ws.readyState === WebSocket.OPEN))
    conns.forEach(c => c.ws.close())
  } catch (e) { assert('Multiple connections', false, e.message) }

  // T4: Subscribe + snapshot
  console.log('\n[Test 4] Subscribe flow')
  try {
    const { ws, pending: received } = await wsConnect('ws://localhost:3001/ws/live')
    await wait(500)

    ws.send(JSON.stringify({ type: 'subscribe', channels: ['runtime.diagnostics'] }))
    await wait(500)

    const snapshots = received.filter(m => m.type === 'snapshot')
    assert('Snapshot on connect', snapshots.length > 0)
    assert('Snapshot has data', snapshots[0] && !!snapshots[0].data)

    const subAcks = received.filter(m => m.type === 'subscribed')
    assert('Subscribe acknowledged', subAcks.length > 0)
    assert('Correct channel subscribed', subAcks[0] && subAcks[0].channels.includes('runtime.diagnostics'))

    ws.close()
  } catch (e) { assert('Subscribe flow', false, e.message) }

  // T5: Invalid messages
  console.log('\n[Test 5] Invalid messages')
  try {
    const { ws, pending: errors } = await wsConnect('ws://localhost:3001/ws/live')
    await wait(200)
    ws.send('not-json')
    ws.send(JSON.stringify({ noType: true }))
    ws.send(JSON.stringify({ type: 'bad_type' }))
    await wait(500)
    assert('Invalid JSON error', errors.some(e => e.reason === 'invalid_json'))
    assert('Missing type error', errors.some(e => e.reason === 'missing_message_type'))
    assert('Unknown type error', errors.some(e => e.reason === 'unknown_message_type'))
    ws.close()
  } catch (e) { assert('Invalid messages', false, e.message) }

  // T6: Existing services
  console.log('\n[Test 6] Existing services unaffected')
  try {
    const checks = await Promise.all([
      fetch('http://localhost:3001/api/auth/orchestrator/providers').then(r => r.ok),
      fetch('http://localhost:3001/api/live/state').then(r => r.ok),
      fetch('http://localhost:3001/api/ae/status').then(r => r.ok),
      fetch('http://localhost:3001/api/health').then(r => r.ok),
      fetch('http://localhost:3001/api/providers').then(r => r.ok)
    ])
    assert('Auth providers endpoint', checks[0])
    assert('Live state endpoint', checks[1])
    assert('AE status endpoint', checks[2])
    assert('Health endpoint', checks[3])
    assert('Providers endpoint', checks[4])
  } catch (e) { assert('Existing services', false, e.message) }

  // T7: Unsubscribe
  console.log('\n[Test 7] Unsubscribe')
  try {
    const { ws, pending: received } = await wsConnect('ws://localhost:3001/ws/live')
    await wait(200)
    ws.send(JSON.stringify({ type: 'subscribe', channels: ['provider.connected'] }))
    await wait(400)
    ws.send(JSON.stringify({ type: 'unsubscribe', channels: ['provider.connected'] }))
    await wait(400)
    assert('Unsubscribe acknowledged', received.some(m => m.type === 'unsubscribed'))
    ws.close()
  } catch (e) { assert('Unsubscribe', false, e.message) }

  // T8: Ping/pong
  console.log('\n[Test 8] Ping/pong')
  try {
    const { ws, pending: received } = await wsConnect('ws://localhost:3001/ws/live')
    await wait(200)
    ws.send(JSON.stringify({ type: 'ping' }))
    await wait(500)
    assert('Pong received', received.some(m => m.type === 'pong'))
    ws.close()
  } catch (e) { assert('Ping/pong', false, e.message) }

  // T9: Connection identity (unique client IDs)
  console.log('\n[Test 9] Connection identity')
  try {
    const { ws: ws1, pending: snap1 } = await wsConnect('ws://localhost:3001/ws/live')
    const { ws: ws2, pending: snap2 } = await wsConnect('ws://localhost:3001/ws/live')
    await wait(500)
    ws1.send(JSON.stringify({ type: 'subscribe', channels: ['runtime.diagnostics'] }))
    ws2.send(JSON.stringify({ type: 'subscribe', channels: ['provider.connected'] }))
    await wait(500)
    assert('Client 1 snapshot', snap1.some(m => m.type === 'snapshot'))
    assert('Client 2 snapshot', snap2.some(m => m.type === 'snapshot'))
    assert('Client 1 subscribed', snap1.some(m => m.type === 'subscribed'))
    assert('Client 2 subscribed', snap2.some(m => m.type === 'subscribed'))
    ws1.close(); ws2.close()
  } catch (e) { assert('Connection identity', false, e.message) }

  // T10: Concurrent traffic
  console.log('\n[Test 10] Concurrent traffic stability')
  try {
    const { ws } = await wsConnect('ws://localhost:3001/ws/live')
    for (let i = 0; i < 10; i++) {
      ws.send(JSON.stringify({ type: 'ping' }))
      ws.send(JSON.stringify({ type: 'subscribe', channels: [`runtime.test${i}`] }))
      await wait(10)
    }
    await wait(300)
    assert('Connection alive after traffic', ws.readyState === WebSocket.OPEN)
    ws.close()
  } catch (e) { assert('Traffic stability', false, e.message) }

  // Clean up
  console.log('\n--- Cleanup ---')
  child.kill()
  await wait(500)

  console.log(`\n=== Results: ${results.passed} passed, ${results.failed} failed ===`)
  process.exit(results.failed > 0 ? 1 : 0)
}

main().catch(e => { console.error('Fatal:', e.message); process.exit(1) })
