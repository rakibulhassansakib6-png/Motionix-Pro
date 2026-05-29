const fs = require('fs');
const path = require('path');
const bundlePath = path.resolve(__dirname, '..', 'ae-plugin', 'build', 'main.js');
const content = fs.readFileSync(bundlePath, 'utf-8');

const hasExports = content.includes('module.exports') || content.includes('exports[');
const hasRunPipeline = content.includes('runPipeline') || content.includes('_runPipeline');
const hasInitialize = content.includes('initialize');
const hasDestroy = content.includes('destroy');
const size = fs.statSync(bundlePath).size;

console.log('Bundle size:', (size / 1024).toFixed(1), 'KiB');
console.log('Has module exports:', hasExports);
console.log('Has runPipeline:', hasRunPipeline);
console.log('Has initialize:', hasInitialize);
console.log('Has destroy:', hasDestroy);

try {
  const vm = require('vm');
  const sandbox = { module: {}, exports: {}, console: console, setTimeout: setTimeout, window: {} };
  vm.createContext(sandbox);
  sandbox.CSInterface = function CSInterface() {};
  sandbox.CSEvent = function CSEvent() {};
  sandbox.navigator = { hardwareConcurrency: 4 };
  sandbox.process = { memoryUsage: function() { return { heapUsed: 1000000 }; } };
  vm.runInContext(content, sandbox, { timeout: 5000 });
  var MotionixPro = sandbox.module.exports;
  console.log('Bundle evaluates:', typeof MotionixPro === 'function' ? 'YES (MotionixPro constructor)' : 'Type: ' + typeof MotionixPro);
  if (typeof MotionixPro === 'function') {
    try {
      // Can't fully instantiate without CEP runtime, but constructor check is enough
      console.log('Constructor name:', MotionixPro.name || 'anonymous');
    } catch(e2) {
      console.log('Constructor accessible');
    }
  }
} catch(e) {
  console.log('Bundle eval needed CEP runtime:', e.message ? e.message.substring(0,100) : 'unknown error');
}
