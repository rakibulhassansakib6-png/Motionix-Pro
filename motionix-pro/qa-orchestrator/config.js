const path = require('path');

const ROOT = path.resolve(__dirname, '..');

module.exports = {
  backend: {
    port: 3001,
    path: path.join(ROOT, 'backend'),
    entry: path.join(ROOT, 'backend', 'src', 'index.js'),
    healthEndpoint: '/api/health',
    startTimeout: 20000,
  },
  frontend: {
    port: 3000,
    path: path.join(ROOT, 'frontend'),
    startScript: 'start',
    startTimeout: 60000,
  },
  diagnostics: {
    baseUrl: 'http://localhost:3001',
    pollInterval: 2000,
    timelineLimit: 100,
    logLimit: 200,
  },
  oracle: {
    maxRetries: 3,
    testTimeout: 30000,
    browserTimeout: 15000,
    processStartTimeout: 20000,
  },
  oauth: {
    callbackPort: 9800,
  },
  paths: {
    root: ROOT,
    backend: path.join(ROOT, 'backend'),
    frontend: path.join(ROOT, 'frontend'),
    aePlugin: path.join(ROOT, 'ae-plugin'),
    reports: path.join(__dirname, 'reports'),
  },
  forbidden: {
    patchPatterns: [
      'architecture rewrite',
      'provider removal',
      'auth contract change',
      'database/schema rewrite',
      'mass deletion',
    ],
  },
};
