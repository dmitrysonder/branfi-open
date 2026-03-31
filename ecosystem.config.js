module.exports = {
  apps: [
    {
      name: "branfi-backend",
      script: "dist/src/main.js",
      cwd: "./apps/backend",
      instances: 1,
      exec_mode: "fork",
      watch: false,
      env: {
        NODE_ENV: "production",
        BRANFI_PORT: 3000,
      },

      autorestart: true,
      restart_delay: 1000,
      max_restarts: 10,
      min_uptime: "10s",

      kill_timeout: 5000,
    },
  ],
};
