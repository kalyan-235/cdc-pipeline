
const validateEnv = () => {
  const requiredVariables = [
    "MONGO_URI",
    "REDIS_URL",
    "JWT_SECRET"
  ];

  const missingVariables = requiredVariables.filter(
    (key) => !process.env[key] || !process.env[key].trim()
  );

  if (missingVariables.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missingVariables.join(", ")}`
    );
  }

  if (process.env.JWT_SECRET.length < 32) {
    throw new Error(
      "JWT_SECRET must contain at least 32 characters"
    );
  }

  const port = Number(process.env.PORT || 5000);

  if (
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    throw new Error("PORT must be a valid port number");
  }

  if (!/^mongodb(\+srv)?:\/\//.test(process.env.MONGO_URI)) {
    throw new Error("MONGO_URI must be a valid MongoDB connection URI");
  }

  if (!/^rediss?:\/\//.test(process.env.REDIS_URL)) {
    throw new Error("REDIS_URL must be a valid Redis connection URI");
  }

  if (
    process.env.NODE_ENV &&
    !["development", "production", "test"].includes(process.env.NODE_ENV)
  ) {
    throw new Error("Invalid NODE_ENV value");
  }

  console.log("Environment Configuration Validated");
};

module.exports = validateEnv;
