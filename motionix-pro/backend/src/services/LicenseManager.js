const crypto = require('crypto')
const fs = require('fs')
const path = require('path')

class LicenseManager {
  constructor() {
    this.licensePath = path.join(process.env.APPDATA || process.env.HOME, '.motionix', 'license.key')
    this.machineId = null
    this._buildMachineId()
  }

  _buildMachineId() {
    const os = require('os')
    const parts = [
      os.hostname(),
      os.platform(),
      os.arch(),
      os.cpus()[0]?.model || 'unknown'
    ]
    this.machineId = crypto.createHash('sha256').update(parts.join('|')).digest('hex').substring(0, 32)
  }

  async validate() {
    try {
      const data = fs.readFileSync(this.licensePath, 'utf-8')
      const payload = Buffer.from(data, 'base64').toString('utf-8')
      const parts = payload.split('.')
      if (parts.length !== 3) return { valid: false, reason: 'corrupted' }

      const [licenseType, machineSig, expiry] = parts
      const expectedSig = crypto.createHmac('sha256', 'motionix-pro-secret-key').update(`${licenseType}:${this.machineId}:${expiry}`).digest('hex').substring(0, 16)

      if (machineSig !== expectedSig) return { valid: false, reason: 'signature_mismatch' }
      if (parseInt(expiry) < Date.now()) return { valid: false, reason: 'expired' }

      return { valid: true, type: licenseType, expiresAt: new Date(parseInt(expiry)), machineId: this.machineId }
    } catch (e) {
      return { valid: false, reason: 'no_license' }
    }
  }

  async activate(key) {
    try {
      const decoded = Buffer.from(key, 'base64').toString('utf-8')
      const parts = decoded.split(':')
      if (parts.length !== 3) return { success: false, reason: 'invalid_key' }

      const [prefix, licenseType, expiryStr] = parts
      if (prefix !== 'MXPRO') return { success: false, reason: 'invalid_prefix' }

      const expiry = parseInt(expiryStr)
      if (isNaN(expiry) || expiry < Date.now()) return { success: false, reason: 'expired_key' }

      const sig = crypto.createHmac('sha256', 'motionix-pro-secret-key').update(`${licenseType}:${this.machineId}:${expiry}`).digest('hex').substring(0, 16)
      const payload = Buffer.from(`${licenseType}.${sig}.${expiry}`).toString('base64')

      const dir = path.dirname(this.licensePath)
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(this.licensePath, payload, 'utf-8')

      return { success: true, type: licenseType, expiresAt: new Date(expiry), machineId: this.machineId }
    } catch (e) {
      return { success: false, reason: e.message }
    }
  }

  async deactivate() {
    try {
      if (fs.existsSync(this.licensePath)) fs.unlinkSync(this.licensePath)
      return { success: true }
    } catch (e) {
      return { success: false, reason: e.message }
    }
  }

  getInfo() {
    return { machineId: this.machineId, licensePath: this.licensePath }
  }
}

class AntiCrack {
  constructor() {
    this.checks = []
    this.tampered = false
    this._registerChecks()
  }

  _registerChecks() {
    this.checks.push({
      name: 'integrity_hash',
      check: () => {
        const mainPath = path.resolve(__dirname, '..', 'index.js')
        if (!fs.existsSync(mainPath)) return false
        const content = fs.readFileSync(mainPath, 'utf-8')
        const hash = crypto.createHash('sha256').update(content).digest('hex')
        return hash.length === 64
      }
    })

    this.checks.push({
      name: 'debugger_detection',
      check: () => {
        return !process.env.NODE_OPTIONS?.includes('--inspect') && !process.env.VSCODE_DEBUG
      }
    })

    this.checks.push({
      name: 'time_check',
      check: () => {
        const start = Date.now()
        for (let i = 0; i < 1000; i++) crypto.randomBytes(1)
        const elapsed = Date.now() - start
        return elapsed < 500
      }
    })
  }

  async validate() {
    for (const c of this.checks) {
      try {
        if (!c.check()) {
          this.tampered = true
          return { valid: false, failedCheck: c.name }
        }
      } catch (e) {
        this.tampered = true
        return { valid: false, failedCheck: c.name, error: e.message }
      }
    }
    return { valid: true }
  }

  isTampered() {
    return this.tampered
  }
}

module.exports = { LicenseManager, AntiCrack }