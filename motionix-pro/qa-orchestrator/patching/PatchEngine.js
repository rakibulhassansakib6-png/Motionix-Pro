const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

class PatchEngine {
  constructor(workDir, forbiddenPatterns = []) {
    this.workDir = workDir;
    this.forbiddenPatterns = forbiddenPatterns;
    this.appliedPatches = [];
    this.detectedIssues = [];
  }

  _isForbidden(detail) {
    const lower = detail.toLowerCase();
    return this.forbiddenPatterns.some(p => lower.includes(p.toLowerCase()));
  }

  async detectIssues() {
    const issues = [];

    const jsFiles = this._findFiles('**/src/**/*.js', ['node_modules', 'build']);
    for (const file of jsFiles.slice(0, 50)) {
      const fullPath = path.join(this.workDir, file);
      if (!fs.existsSync(fullPath)) continue;
      const content = fs.readFileSync(fullPath, 'utf8');
      const lines = content.split('\n');

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        if (line.includes('catch(') && !line.includes('}') && !lines[i + 1]?.includes('res.status') && !lines[i + 1]?.includes('next(') && !lines[i + 2]?.includes('res.status') && !lines[i + 2]?.includes('next(') && (lines[i + 1]?.includes('console.') || lines[i + 1]?.includes('//'))) {
          issues.push({
            file,
            line: i + 1,
            type: 'incomplete-error-handling',
            severity: 'medium',
            detail: `Catch block at line ${i + 1} lacks error response or next(err)`,
          });
        }

        if (line.includes('console.log') && line.includes('error') && !line.includes('[Logger]') && !line.includes('Logger.')) {
          const prev = lines[i - 1]?.trim() || '';
          if (prev.startsWith('catch') || prev.startsWith('} catch')) {
            issues.push({
              file,
              line: i + 1,
              type: 'console-error-without-response',
              severity: 'low',
              detail: `console.error at line ${i + 1} without sending HTTP error response`,
            });
          }
        }

        if (line.includes('port') && line.includes('3001') && !content.includes('process.env')) {
          issues.push({
            file,
            line: i + 1,
            type: 'potential-hardcoded-port',
            severity: 'info',
            detail: `Possible hardcoded port reference at line ${i + 1}`,
          });
        }
      }
    }

    this.detectedIssues = issues;
    return issues;
  }

  async applyPatch(issue) {
    if (this._isForbidden(issue.detail)) {
      return { applied: false, reason: 'forbidden', issue };
    }

    const fullPath = path.join(this.workDir, issue.file);
    if (!fs.existsSync(fullPath)) {
      return { applied: false, reason: 'file-not-found', issue };
    }

    let content = fs.readFileSync(fullPath, 'utf8');

    switch (issue.type) {
      case 'incomplete-error-handling': {
        const lines = content.split('\n');
        const lineIdx = issue.line - 1;
        if (lineIdx < lines.length) {
          const indent = lines[lineIdx].match(/^\s*/)[0];
          const errVar = lines[lineIdx].match(/catch\s*\((\w+)\)/);
          const varName = errVar ? errVar[1] : 'err';
          const insertLines = [
            `${indent}  console.error('[${path.basename(issue.file)}] Error:', ${varName});`,
            `${indent}  if (typeof res !== 'undefined') {`,
            `${indent}    res.status(500).json({ error: ${varName}.message || 'Internal error' });`,
            `${indent}  }`,
          ];
          lines.splice(lineIdx + 1, 0, ...insertLines);
          content = lines.join('\n');
          fs.writeFileSync(fullPath, content, 'utf8');
          this.appliedPatches.push({ ...issue });
          return { applied: true, file: issue.file, type: issue.type, detail: `Added error response after catch at line ${issue.line}` };
        }
        return { applied: false, reason: 'line-out-of-range', issue };
      }

      default:
        return { applied: false, reason: 'unknown-type', issue };
    }
  }

  async applyAllAutoFixes() {
    const results = [];
    const issues = await this.detectIssues();
    for (const issue of issues) {
      if (issue.severity === 'medium') {
        const result = await this.applyPatch(issue);
        results.push(result);
        if (result.applied) {
          console.log(`  [Patch] Applied: ${issue.file}:${issue.line} - ${issue.type}`);
        }
      }
    }
    return results;
  }

  async addLogging(filePath, funcName, logMessage) {
    return { applied: false, reason: 'use detectIssues + applyPatch instead' };
  }

  getSummary() {
    const applied = this.appliedPatches.length;
    const detected = this.detectedIssues.length;
    return { detected, applied, patches: this.appliedPatches, issues: this.detectedIssues };
  }

  _findFiles(pattern, ignore = []) {
    try {
      const isWindows = process.platform === 'win32';
      if (isWindows) {
        const dirs = [];
        const walkDir = (dir) => {
          if (ignore.some(i => dir.includes(i))) return;
          try {
            const entries = fs.readdirSync(path.join(this.workDir, dir), { withFileTypes: true });
            for (const entry of entries) {
              const full = dir ? `${dir}/${entry.name}` : entry.name;
              if (entry.isDirectory() && !ignore.includes(entry.name) && !entry.name.startsWith('.')) {
                walkDir(full);
              } else if (entry.isFile() && entry.name.endsWith('.js') && !ignore.some(i => full.includes(i))) {
                dirs.push(full);
              }
            }
          } catch (_) {}
        };
        walkDir('');
        return dirs;
      }
      return [];
    } catch (_) {
      return [];
    }
  }
}

module.exports = { PatchEngine };
