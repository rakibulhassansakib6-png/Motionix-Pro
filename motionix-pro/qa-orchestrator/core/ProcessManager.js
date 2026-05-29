const { spawn, execSync } = require('child_process');
const path = require('path');
const net = require('net');

class ProcessManager {
  constructor() {
    this.processes = new Map();
    this._shuttingDown = false;
  }

  _findPidsByPort(port) {
    const pids = new Set();
    try {
      const result = execSync(
        `netstat -ano | findstr LISTENING | findstr ":${port}"`,
        { encoding: 'utf8', timeout: 3000 }
      );
      for (const line of result.split('\n')) {
        const parts = line.trim().split(/\s+/);
        const pid = parts[parts.length - 1];
        if (pid && /^\d+$/.test(pid)) pids.add(pid);
      }
    } catch (_) {}
    try {
      const psResult = execSync(
        `powershell -Command "Get-NetTCPConnection -LocalPort ${port} -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess"`,
        { encoding: 'utf8', timeout: 3000 }
      );
      for (const line of psResult.split('\n')) {
        const pid = line.trim();
        if (pid && /^\d+$/.test(pid)) pids.add(pid);
      }
    } catch (_) {}
    return [...pids];
  }

  _killPids(pids) {
    for (const pid of pids) {
      try {
        execSync(`taskkill /F /PID ${pid}`, { timeout: 3000, stdio: 'pipe' });
      } catch (_) {}
    }
  }

  killByPort(port) {
    const pids = this._findPidsByPort(port);
    if (pids.length > 0) this._killPids(pids);
    return pids;
  }

  isPortFree(port) {
    return new Promise(resolve => {
      const socket = new net.Socket();
      socket.setTimeout(1000);
      socket.once('connect', () => {
        socket.destroy();
        resolve(false);
      });
      socket.once('error', () => {
        socket.destroy();
        resolve(true);
      });
      socket.once('timeout', () => {
        socket.destroy();
        resolve(true);
      });
      socket.connect(port, '127.0.0.1');
    });
  }

  async waitForPortUsed(port, timeout = 15000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if (await this.isPortFree(port)) {
        await new Promise(r => setTimeout(r, 400));
        continue;
      }
      return true;
    }
    return false;
  }

  async waitForPortFree(port, timeout = 10000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if (!(await this.isPortFree(port))) {
        await new Promise(r => setTimeout(r, 400));
        continue;
      }
      return true;
    }
    return false;
  }

  _track(id, proc, metadata = {}) {
    this.processes.set(id, {
      proc,
      pid: proc.pid,
      startTime: Date.now(),
      metadata,
    });
    proc.on('exit', (code, signal) => {
      const entry = this.processes.get(id);
      if (entry) entry.exitCode = code;
      if (!this._shuttingDown) {
        setTimeout(() => this.processes.delete(id), 100);
      }
    });
    proc.on('error', err => {
      const entry = this.processes.get(id);
      if (entry) entry.error = err.message;
    });
  }

  async startBackend(config) {
    const existing = this._findPidsByPort(config.port);
    if (existing.length > 0) {
      this._killPids(existing);
      await this.waitForPortFree(config.port, 5000);
    }

    const proc = spawn('node', [config.entry], {
      cwd: config.path,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        ...process.env,
        PORT: String(config.port),
        NODE_ENV: 'development',
        DEV_VERBOSE: 'true',
      },
    });

    this._track('backend', proc, { type: 'backend', port: config.port });

    let output = '';
    const started = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`Backend startup timeout (${config.startTimeout}ms)`));
      }, config.startTimeout || 20000);

      const onData = data => {
        const msg = data.toString();
        output += msg;
        if (msg.includes('running on port')) {
          clearTimeout(timer);
          resolve(true);
        }
      };

      proc.stdout.on('data', onData);
      proc.stderr.on('data', onData);

      proc.on('error', err => {
        clearTimeout(timer);
        reject(err);
      });

      proc.on('exit', code => {
        clearTimeout(timer);
        reject(new Error(`Backend exited with code ${code} before ready`));
      });
    });

    try {
      await started;
      return { ok: true, pid: proc.pid, output };
    } catch (err) {
      await this.killById('backend');
      return { ok: false, error: err.message, output };
    }
  }

  async startFrontend(config) {
    const existing = this._findPidsByPort(config.port);
    if (existing.length > 0) {
      this._killPids(existing);
      await this.waitForPortFree(config.port, 5000);
    }

    const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const proc = spawn(npmCmd, ['start'], {
      cwd: config.path,
      shell: true,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        ...process.env,
        PORT: String(config.port),
        BROWSER: 'none',
        NODE_ENV: 'development',
        WDS_SOCKET_PORT: String(config.port),
        FAST_REFRESH: 'false',
      },
    });

    this._track('frontend', proc, { type: 'frontend', port: config.port });

    let output = '';
    const started = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`Frontend startup timeout (${config.startTimeout}ms)`));
      }, config.startTimeout || 60000);

      const onData = data => {
        const msg = data.toString();
        output += msg;
        if (
          msg.includes('Local:') ||
          msg.includes('localhost:') ||
          msg.includes('You can now view') ||
          msg.includes('Compiled successfully') ||
          msg.includes('compiled with warnings')
        ) {
          clearTimeout(timer);
          resolve(true);
        }
      };

      proc.stdout.on('data', onData);
      proc.stderr.on('data', onData);

      proc.on('error', err => {
        clearTimeout(timer);
        reject(err);
      });

      proc.on('exit', code => {
        clearTimeout(timer);
        reject(new Error(`Frontend exited with code ${code} before ready`));
      });
    });

    try {
      await started;
      return { ok: true, pid: proc.pid, output };
    } catch (err) {
      await this.killById('frontend');
      return { ok: false, error: err.message, output };
    }
  }

  killById(id) {
    const entry = this.processes.get(id);
    if (!entry) return false;
    try { entry.proc.kill('SIGTERM'); } catch (_) {}
    setTimeout(() => {
      try { if (entry.proc.exitCode === null) entry.proc.kill('SIGKILL'); } catch (_) {}
    }, 2000);
    return true;
  }

  async killAll() {
    this._shuttingDown = true;
    const ids = [...this.processes.keys()].reverse();
    for (const id of ids) this.killById(id);
    await new Promise(r => setTimeout(r, 1500));
    for (const id of ids) {
      const entry = this.processes.get(id);
      if (entry && entry.proc.exitCode === null) {
        try { entry.proc.kill('SIGKILL'); } catch (_) {}
      }
    }
    this._shuttingDown = false;
    this.processes.clear();
  }

  getStatus() {
    const status = {};
    for (const [id, entry] of this.processes) {
      status[id] = {
        pid: entry.pid,
        uptime: Date.now() - entry.startTime,
        running: entry.proc.exitCode === null || entry.proc.exitCode === undefined,
        exitCode: entry.exitCode ?? null,
        ...entry.metadata,
      };
    }
    return status;
  }
}

module.exports = { ProcessManager };
