const { ExecutionTimeline } = require('../services/ExecutionTimeline')
const { Logger } = require('./Logger')

const timeline = new ExecutionTimeline()

function getTimeline() {
  return timeline
}

function recordEvent(type, data = {}) {
  return timeline.record(type, data)
}

function getLogger(category, opts = {}) {
  return new Logger(category, opts)
}

module.exports = {
  timeline,
  getTimeline,
  recordEvent,
  getLogger
}
