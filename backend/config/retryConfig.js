const retryConfig = {
  // Change Stream reconnection
  RECONNECT_BASE_DELAY: 2000,
  RECONNECT_MAX_DELAY: 60000,
  RECONNECT_MAX_ATTEMPTS: 10,

  // Retry configuration
  MAX_RETRIES: 3,
  BASE_RETRY_DELAY: 5000,
  MAX_RETRY_DELAY: 60000,

  // Redis Streams
  STREAM_KEY: "cdc:events",
  RETRY_QUEUE_KEY: "cdc:retry:scheduled",
  DLQ_STREAM_KEY: "cdc:dead-letter",

  // Retry scheduler
  RETRY_CHECK_INTERVAL: 2000,
  RETRY_BATCH_SIZE: 10,

  // Consumer Group
  GROUP_NAME: "cdc-consumers",

  // Pending Event Recovery
  RECOVERY_MIN_IDLE_TIME: 60000,
  RECOVERY_BATCH_SIZE: 10
};

module.exports = retryConfig;