const fs = require('fs');
const path = require('path');

class LegacyCleanup {
  constructor(workDir) {
    this.workDir = workDir;
    this.removed = [];
    this.scanResults = {};
  }

  async scan() {
    const results = {};

    results.emptyFiles = await this._scanEmptyFiles();
    results.staleDirs = await this._scanStaleDirectoryPatterns();
    results.commentedRoutes = await this._scanCommentedRoutes();
    results.duplicateFiles = await this._findDuplicateBaseNames();

    this.scanResults = results;
    return results;
  }

  async _scanEmptyFiles() {
    const empty = [];
    const files = this._walkFiles('src', ['.js', '.jsx']);
    for (const file of files) {
      try {
        const stat = fs.statSync(path.join(this.workDir, file));
        if (stat.size < 30) {
          const content = fs.readFileSync(path.join(this.workDir, file), 'utf8').trim();
          if (content.length < 20 || content === '' || content === "'use strict';" || content === '"use strict";') {
            empty.push({ file, size: stat.size, content: content.slice(0, 50) });
          }
        }
      } catch (_) {}
    }
    return empty;
  }

  async _scanStaleDirectoryPatterns() {
    const stale = [];
    const patterns = [
      'stale', 'legacy', 'obsolete', 'old', 'deprecated',
      'experimental', 'experiments', 'prototype', 'sandbox',
      'backup', 'temp', 'tmp', 'archive', '_old', '_backup',
    ];

    const walk = (dir) => {
      let entries;
      try {
        entries = fs.readdirSync(path.join(this.workDir, dir), { withFileTypes: true });
      } catch (_) { return; }
      for (const entry of entries) {
        const full = dir ? `${dir}/${entry.name}` : entry.name;
        if (entry.isDirectory()) {
          const base = path.basename(entry.name).toLowerCase();
          if (patterns.some(p => base === p || base.startsWith(p) || base.endsWith(p))) {
            stale.push(full);
          } else if (!entry.name.startsWith('.') && entry.name !== 'node_modules' && entry.name !== 'build') {
            walk(full);
          }
        }
      }
    };
    walk('');
    return stale;
  }

  async _scanCommentedRoutes() {
    const dead = [];
    const routeFiles = this._walkFiles('src', ['.js']);
    for (const file of routeFiles) {
      try {
        const content = fs.readFileSync(path.join(this.workDir, file), 'utf8');
        const lines = content.split('\n');
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i].trim();
          if (line.startsWith('//') &&
            (line.includes('router.') || line.includes('app.') ||
             line.includes('Route') || line.includes('.get(') ||
             line.includes('.post(') || line.includes('.put(') ||
             line.includes('.delete(') || line.includes('.patch('))) {
            dead.push({ file, line: i + 1, content: line.replace('//', '').trim() });
          }
        }
      } catch (_) {}
    }
    return dead;
  }

  async _findDuplicateBaseNames() {
    const nameMap = {};
    const files = this._walkFiles('', ['.js', '.jsx']);
    for (const file of files) {
      if (file.startsWith('node_modules/') || file.startsWith('build/')) continue;
      const base = path.basename(file);
      if (!nameMap[base]) nameMap[base] = [];
      nameMap[base].push(file);
    }
    const duplicates = [];
    for (const [name, paths] of Object.entries(nameMap)) {
      if (paths.length > 1) {
        duplicates.push({ name, paths });
      }
    }
    return duplicates;
  }

  _walkFiles(subdir, extensions) {
    const results = [];
    const startDir = path.join(this.workDir, subdir);
    if (!fs.existsSync(startDir)) return results;

    const walk = (dir) => {
      let entries;
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch (_) { return; }
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        const rel = path.relative(this.workDir, full);
        if (entry.isDirectory()) {
          if (entry.name !== 'node_modules' && entry.name !== 'build' && entry.name !== '.git' &&
              entry.name !== 'coverage' && entry.name !== 'reports' && !entry.name.startsWith('.')) {
            walk(full);
          }
        } else if (entry.isFile() && extensions.includes(path.extname(entry.name))) {
          results.push(rel);
        }
      }
    };
    walk(startDir);
    return results;
  }

  async removeStaleFile(filePath, reason) {
    const fullPath = path.join(this.workDir, filePath);
    if (fs.existsSync(fullPath)) {
      try {
        const stat = fs.statSync(fullPath);
        if (stat.isDirectory()) {
          fs.rmSync(fullPath, { recursive: true, force: true });
        } else {
          fs.unlinkSync(fullPath);
        }
        this.removed.push({ file: filePath, reason });
        return { removed: true, file: filePath };
      } catch (err) {
        return { removed: false, file: filePath, error: err.message };
      }
    }
    return { removed: false, file: filePath, error: 'not found' };
  }

  async cleanupApproved(approvedPatterns = []) {
    const results = [];
    await this.scan();

    if (approvedPatterns.includes('emptyFiles')) {
      for (const entry of this.scanResults.emptyFiles) {
        const r = await this.removeStaleFile(entry.file, 'Empty/minimal file - legacy cleanup');
        results.push(r);
      }
    }

    if (approvedPatterns.includes('staleDirs')) {
      for (const dir of this.scanResults.staleDirs) {
        const r = await this.removeStaleFile(dir, 'Stale directory pattern - legacy cleanup');
        results.push(r);
      }
    }

    return results;
  }

  getSummary() {
    return {
      removed: this.removed,
      scanResults: this.scanResults,
      totalRemoved: this.removed.length,
      emptyFiles: this.scanResults.emptyFiles ? this.scanResults.emptyFiles.length : 0,
      staleDirs: this.scanResults.staleDirs ? this.scanResults.staleDirs.length : 0,
      commentedRoutes: this.scanResults.commentedRoutes ? this.scanResults.commentedRoutes.length : 0,
      duplicateSets: this.scanResults.duplicateFiles ? this.scanResults.duplicateFiles.length : 0,
    };
  }
}

module.exports = { LegacyCleanup };
