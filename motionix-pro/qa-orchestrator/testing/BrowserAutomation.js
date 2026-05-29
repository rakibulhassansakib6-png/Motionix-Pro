class BrowserAutomation {
  constructor() {
    this.browser = null;
    this.context = null;
    this.page = null;
    this._available = false;
    this._loadError = null;
    this._playwright = null;
  }

  async init() {
    try {
      this._playwright = require('playwright');
      this._available = true;
    } catch (err) {
      this._loadError = err.message;
      this._available = false;
    }
  }

  async launch(headless = true) {
    if (!this._available) {
      return {
        ok: false,
        error: `Playwright not available: ${this._loadError || 'not installed'}. Run: npm install playwright && npx playwright install chromium`,
      };
    }

    try {
      this.browser = await this._playwright.chromium.launch({
        headless,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu'],
      });
      this.context = await this.browser.newContext({
        viewport: { width: 1280, height: 800 },
        ignoreHTTPSErrors: true,
      });
      this.page = await this.context.newPage();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  async navigate(url, timeout = 30000) {
    if (!this.page) return { ok: false, error: 'Browser not launched' };
    try {
      await this.page.goto(url, { waitUntil: 'domcontentloaded', timeout });
      // Wait for the app to render
      await this.page.waitForTimeout(2000);
      return { ok: true, url };
    } catch (err) {
      return { ok: false, error: err.message, url };
    }
  }

  async checkSelector(selector, timeout = 5000) {
    if (!this.page) return { found: false, error: 'Browser not launched' };
    try {
      await this.page.waitForSelector(selector, { timeout });
      const text = await this.page.textContent(selector).catch(() => null);
      return { found: true, text: (text || '').trim().slice(0, 200) };
    } catch (err) {
      return { found: false, error: err.message };
    }
  }

  async checkText(text, timeout = 5000) {
    if (!this.page) return { found: false };
    try {
      await this.page.waitForFunction(
        t => document.body.innerText.includes(t),
        text,
        { timeout }
      );
      return { found: true };
    } catch (_) {
      return { found: false };
    }
  }

  async diagnosticsPanelChecks() {
    const results = [];
    const checks = [
      { name: 'Diagnostics panel (button)', selectors: ['button:has-text("Diagnostics")', '[data-testid="diagnostics-button"]', '.diagnostics-btn'] },
      { name: 'Diagnostics panel (text)', selectors: ['text=Timeline', 'text=Providers', 'text=Logs'] },
      { name: 'Provider status UI', selectors: ['[data-testid="provider-status"]', '.provider-indicator', 'text=Provider'] },
      { name: 'Auth status UI', selectors: ['[data-testid="auth-status"]', '.auth-indicator', 'text=Auth'] },
      { name: 'Connection status', selectors: ['[data-testid="ws-status"]', '[data-testid="connection-status"]', '.connection-dot'] },
    ];

    for (const check of checks) {
      let found = false;
      let detail = '';
      for (const sel of check.selectors) {
        const result = await this.checkSelector(sel, 2000);
        if (result.found) {
          found = true;
          detail = sel;
          break;
        }
      }
      results.push({ name: check.name, passed: found, detail });
    }

    return results;
  }

  async screenshot(filePath) {
    if (!this.page) return { ok: false };
    try {
      await this.page.screenshot({ path: filePath, fullPage: true });
      return { ok: true, path: filePath };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  async getPageTitle() {
    if (!this.page) return null;
    try {
      return await this.page.title();
    } catch (_) {
      return null;
    }
  }

  async getConsoleLogs() {
    if (!this.page) return [];
    const logs = [];
    this.page.on('console', msg => logs.push({ type: msg.type(), text: msg.text() }));
    return logs;
  }

  async close() {
    if (this.browser) {
      try {
        await this.browser.close();
      } catch (_) {}
      this.browser = null;
      this.context = null;
      this.page = null;
    }
  }
}

module.exports = { BrowserAutomation };
