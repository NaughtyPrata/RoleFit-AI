import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const port = parseInt(env.PORT || "5678", 10);
  const apiPort = port + 1;

  return {
    server: {
      port,
      proxy: {
        "/api": `http://localhost:${apiPort}`,
      },
    },
  };
});
