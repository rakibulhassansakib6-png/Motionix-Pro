module.exports = {
  port: parseInt(process.env.PORT, 10) || 3001,
  "version": process.env.APP_VERSION || "1.0.0",
  "corsOrigins": (process.env.CORS_ORIGINS || "*").split(","),
  "ai": {
    "defaultProvider": process.env.DEFAULT_AI_PROVIDER || "openai",
    "defaultModel": process.env.DEFAULT_AI_MODEL || "gpt-4o",
    "timeout": parseInt(process.env.AI_TIMEOUT, 10) || 120000,
    "maxRetries": parseInt(process.env.AI_MAX_RETRIES, 10) || 3,
    "tokenBudget": parseInt(process.env.AI_TOKEN_BUDGET, 10) || 200000,
    "temperature": parseFloat(process.env.AI_TEMPERATURE || "0.7")
  },
  "performance": {
    "maxConcurrentTasks": parseInt(process.env.MAX_CONCURRENT_TASKS, 10) || 3,
    "taskTimeout": parseInt(process.env.TASK_TIMEOUT, 10) || 300000,
    "memoryLimit": parseInt(process.env.MEMORY_LIMIT_MB, 10) || 4096,
    "workerThreads": parseInt(process.env.WORKER_THREADS, 10) || 2
  },
  "providers": {
    "openai": {
      "baseUrl": process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
      "apiKey": process.env.OPENAI_API_KEY || "",
      "models": (process.env.OPENAI_MODELS || "gpt-4o,gpt-4o-mini,gpt-4-turbo").split(","),
      "supportsVision": true,
      "supportsStreaming": true
    },
    "anthropic": {
      "baseUrl": process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com/v1",
      "apiKey": process.env.ANTHROPIC_API_KEY || "",
      "models": (process.env.ANTHROPIC_MODELS || "claude-3-5-sonnet,claude-3-opus,claude-3-haiku").split(","),
      "supportsVision": true,
      "supportsStreaming": true
    },
    "google": {
      "baseUrl": process.env.GOOGLE_AI_BASE_URL || "https://generativelanguage.googleapis.com/v1",
      "apiKey": process.env.GOOGLE_AI_API_KEY || "",
      "models": (process.env.GOOGLE_AI_MODELS || "gemini-3.1-pro,gemini-2.5-pro,gemini-2.5-flash,gemini-2.0-flash").split(","),
      "supportsVision": true,
      "supportsStreaming": true
    },
    "deepseek": {
      "baseUrl": process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com/v1",
      "apiKey": process.env.DEEPSEEK_API_KEY || "",
      "models": (process.env.DEEPSEEK_MODELS || "deepseek-chat,deepseek-reasoner").split(","),
      "supportsVision": false,
      "supportsStreaming": true
    },
    "openrouter": {
      "baseUrl": process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1",
      "apiKey": process.env.OPENROUTER_API_KEY || "",
      "models": (process.env.OPENROUTER_MODELS || "openai/gpt-4o,anthropic/claude-3.5-sonnet").split(","),
      "supportsVision": true,
      "supportsStreaming": true
    },
    "ollama": {
      "baseUrl": process.env.OLLAMA_BASE_URL || "http://localhost:11434",
      "apiKey": "",
      "models": (process.env.OLLAMA_MODELS || "llama3,mistral,gemma").split(","),
      "supportsVision": false,
      "supportsStreaming": true,
      "local": true
    }
  },
  "cache": {
    "ttl": parseInt(process.env.CACHE_TTL, 10) || 3600,
    "maxSize": parseInt(process.env.CACHE_MAX_SIZE, 10) || 500,
    "compressionEnabled": process.env.CACHE_COMPRESSION !== "false"
  },
  "runtime": {
    "geminiCli": {
      "binary": process.env.GEMINI_CLI_BINARY || "gemini",
      "autoConnect": process.env.GEMINI_CLI_AUTO_CONNECT !== "false",
      "reconnectAttempts": parseInt(process.env.GEMINI_CLI_RECONNECT_ATTEMPTS, 10) || 5,
      "reconnectDelayMs": parseInt(process.env.GEMINI_CLI_RECONNECT_DELAY, 10) || 2000
    }
  },
  "logging": {
    "level": process.env.LOG_LEVEL || "info",
    "format": process.env.LOG_FORMAT || "json"
  },
  "orchestration": {
    "stageRetryMax": parseInt(process.env.STAGE_RETRY_MAX, 10) || 3,
    "stageRetryDelay": parseInt(process.env.STAGE_RETRY_DELAY, 10) || 1000,
    "pipelineTimeout": parseInt(process.env.PIPELINE_TIMEOUT, 10) || 300000,
    "errorAggregation": process.env.ERROR_AGGREGATION !== "false",
    "criticalStages": (process.env.CRITICAL_STAGES || "reference_collection,design_research,timeline_build,ae_execution").split(","),
    "gracefulDegradation": process.env.GRACEFUL_DEGRADATION !== "false",
    "duplicatePrevention": process.env.DUPLICATE_PREVENTION !== "false",
    "duplicateWindow": parseInt(process.env.DUPLICATE_WINDOW, 10) || 5000,
    "stalePipelineTimeout": parseInt(process.env.STALE_PIPELINE_TIMEOUT, 10) || 300000,
    "maxPipelinesInMemory": parseInt(process.env.MAX_PIPELINES_MEMORY, 10) || 100,
    "stageTimeout": parseInt(process.env.STAGE_TIMEOUT, 10) || 120000
  }
}
