
const retryConfig = {
  // Maximum retry attempts after the initial processing attempt
  MAX_RETRIES: 3,

  // Initial retry delay: 5 seconds
  BASE_RETRY_DELAY: 5000,

  // Maximum retry delay: 60 seconds
  MAX_RETRY_DELAY: 60000,

  // Redis stream names
  STREAM_KEY: "cdc:events",
  DLQ_STREAM_KEY: "cdc:dead-letter",

  // Consumer group
  GROUP_NAME: "cdc-consumers",

  // Recovery settings
  RECOVERY_MIN_IDLE_TIME: 60000,
  RECOVERY_BATCH_SIZE: 10
};

module.exports = retryConfig;
