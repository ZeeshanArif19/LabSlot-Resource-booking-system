const requiredEnvVars = ['PORT', 'MONGODB_URI', 'JWT_SECRET'];

for (const varName of requiredEnvVars) {
  if (!process.env[varName]) {
    console.error(`Environment variable ${varName} is required`);
    process.exit(1);
  }
}

if (!process.env.JWT_EXPIRES_IN) {
  process.env.JWT_EXPIRES_IN = '7d';
}

module.exports = process.env;