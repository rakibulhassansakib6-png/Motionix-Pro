const { spawn } = require('child_process')
const path = require('path')

const BACKEND_DIR = path.resolve(__dirname, 'backend')
const FRONTEND_DIR = path.resolve(__dirname, 'frontend')

console.log('Starting backend...')
const backend = spawn('node', ['src/index.js'], {
  cwd: BACKEND_DIR,
  stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, PORT: '3001', NO_COLOR: '1' },
  shell: true,
  windowsHide: true
})
backend.stdout.on('data', d => process.stdout.write(`[BACKEND] ${d}`))
backend.stderr.on('data', d => process.stderr.write(`[BACKEND] ${d}`))

backend.on('exit', code => console.log(`Backend exited: ${code}`))

console.log('Starting frontend...')
const frontend = spawn('npm', ['start'], {
  cwd: FRONTEND_DIR,
  stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, BROWSER: 'none', PORT: '3000', WDS_SOCKET_PORT: '3000' },
  shell: true,
  windowsHide: true
})
frontend.stdout.on('data', d => process.stdout.write(`[FRONTEND] ${d}`))
frontend.stderr.on('data', d => process.stderr.write(`[FRONTEND] ${d}`))

frontend.on('exit', code => console.log(`Frontend exited: ${code}`))

process.on('SIGTERM', () => { backend.kill(); frontend.kill(); process.exit() })
process.on('SIGINT', () => { backend.kill(); frontend.kill(); process.exit() })

console.log('Waiting for servers...')
