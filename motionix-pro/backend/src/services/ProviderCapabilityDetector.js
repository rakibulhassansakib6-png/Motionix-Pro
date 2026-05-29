const CAPABILITY_DEFAULTS = {
  openai: { contextWindow: 128000, streaming: true, vision: true, functions: true, maxOutput: 16384 },
  anthropic: { contextWindow: 200000, streaming: true, vision: true, functions: true, maxOutput: 8192 },
  google: { contextWindow: 1048576, streaming: true, vision: true, functions: true, maxOutput: 8192 },
  deepseek: { contextWindow: 128000, streaming: true, vision: false, functions: true, maxOutput: 8192 },
  openrouter: { contextWindow: 128000, streaming: true, vision: true, functions: true, maxOutput: 16384 },
  ollama: { contextWindow: 8192, streaming: true, vision: false, functions: false, maxOutput: 4096 }
}

module.exports = { CAPABILITY_DEFAULTS }
