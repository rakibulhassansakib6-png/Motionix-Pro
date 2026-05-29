class StreamValidator {
  constructor() {
    this.STREAM_TYPES = {
      REAL: 'real',
      FALLBACK: 'fallback',
      DEGRADED: 'degraded',
      INTERRUPTED: 'interrupted',
      TIMEOUT: 'timeout',
      ERROR: 'error'
    }
  }

  classifyStreamResult(result, provider, options = {}) {
    if (!result) {
      return {
        streamType: this.STREAM_TYPES.ERROR,
        isStream: false,
        isSimulated: false,
        isDegraded: false,
        isFallback: false,
        reason: 'No result returned from provider',
        provider: provider || 'unknown',
        model: options.model || 'unknown'
      }
    }

    const classification = {
      provider: result.provider || provider || 'unknown',
      model: result.model || options.model || 'unknown',
      isStream: !!result.isStream,
      isFallback: !!result._fallback,
      isDegraded: false,
      isSimulated: false,
      streamType: this.STREAM_TYPES.REAL,
      reason: null,
      servedBy: result._servedBy || null,
      originalProvider: result._originalProvider || null
    }

    if (result._fallback) {
      classification.isFallback = true
      classification.streamType = this.STREAM_TYPES.FALLBACK
      classification.reason = `Served by fallback provider: ${result._servedBy}`
    }

    if (result._degraded) {
      classification.isDegraded = true
      classification.streamType = this.STREAM_TYPES.DEGRADED
      classification.reason = 'Provider operating in degraded mode'
    }

    if (!result.isStream) {
      classification.streamType = this.STREAM_TYPES.DEGRADED
      classification.isDegraded = true
      classification.isSimulated = true
      classification.reason = 'Provider returned non-streaming response when streaming was requested'
    }

    return classification
  }

  validateStreamContent(stream) {
    if (!stream) {
      return { valid: false, type: 'null', reason: 'Stream content is null or undefined' }
    }

    if (typeof stream[Symbol.asyncIterator] === 'function') {
      return { valid: true, type: 'async-iterable' }
    }

    if (typeof stream.pipe === 'function') {
      return { valid: true, type: 'readable-stream' }
    }

    if (typeof stream === 'string') {
      return { valid: true, type: 'string', reason: 'Stream is a plain string, not an async iterable' }
    }

    if (stream[Symbol.iterator]) {
      return { valid: true, type: 'sync-iterable', reason: 'Stream is sync iterable, may block event loop' }
    }

    return { valid: false, type: 'unknown', reason: 'Stream is not a recognized stream type' }
  }

  buildStreamMetadata(requestId, streamId, classification) {
    return {
      requestId,
      streamId,
      provider: classification.provider,
      model: classification.model,
      streamType: classification.streamType,
      isStream: classification.isStream,
      isFallback: classification.isFallback,
      isDegraded: classification.isDegraded,
      isSimulated: classification.isSimulated,
      reason: classification.reason,
      servedBy: classification.servedBy,
      originalProvider: classification.originalProvider,
      timestamp: Date.now()
    }
  }

  buildStreamCompleteEvent(streamId, metadata) {
    return {
      type: 'complete',
      streamId,
      _streamType: metadata.streamType,
      _provider: metadata.provider,
      _model: metadata.model,
      _tokenCount: metadata.tokenCount || 0,
      _duration: metadata.duration || 0,
      _isFallback: metadata.isFallback || false,
      _isDegraded: metadata.isDegraded || false,
      _isSimulated: metadata.isSimulated || false,
      _reason: metadata.reason || null,
      _interrupted: metadata.interrupted || false,
      _interruptionReason: metadata.interruptionReason || null,
      _completedAt: Date.now()
    }
  }
}

module.exports = { StreamValidator }
