const WebSocket = require('ws')
const ws = new WebSocket('ws://localhost:3001/ws/live')
const received = []

ws.on('open', () => {
  console.log('OPEN')
  ws.send(JSON.stringify({ type: 'subscribe', channels: ['runtime.diagnostics'] }))
  console.log('Sent subscribe')
})

ws.on('message', (raw) => {
  const msg = JSON.parse(raw.toString())
  received.push(msg)
  console.log('RCV:', msg.type, JSON.stringify(msg).slice(0, 200))
})

ws.on('unexpected-response', (req, res) => {
  let body = ''
  res.on('data', d => body += d)
  res.on('end', () => console.log('UNEXPECTED:', res.statusCode, body.slice(0,300)))
})

ws.on('error', (e) => console.log('ERR:', e.message))

setTimeout(() => {
  console.log('Total received:', received.length)
  console.log('Types:', received.map(m => m.type))
  ws.close()
  process.exit(0)
}, 3000)

setTimeout(() => { process.exit(1) }, 5000)
