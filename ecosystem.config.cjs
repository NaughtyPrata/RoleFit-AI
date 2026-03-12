/**
 * PM2 ecosystem config for production deployment.
 * Usage: pm2 start ecosystem.config.cjs
 *
 * Requires .env with PORT, OPENAI_API_KEY, OPENROUTER_API_KEY, EXTRACTION_SERVICE_URL.
 */
module.exports = {
  apps: [
    {
      name: "extraction",
      cwd: "./extraction-service",
      script: "venv/bin/python",
      args: "-m uvicorn app.main:app --host 0.0.0.0 --port 9000",
      interpreter: "none",
      env: { EXTRACTION_PORT: "9000" },
    },
    {
      name: "api",
      script: "server/index.js",
      env: { PORT: "5678" },
      env_production: { NODE_ENV: "production" },
    },
  ],
};
