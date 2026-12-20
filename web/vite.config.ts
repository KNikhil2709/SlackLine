import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// Local dev without CORS: set API_PROXY_TARGET=<ApiUrl> and leave VITE_API_URL unset.
// The browser then calls /api/... on localhost and Vite forwards it.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const target = env.API_PROXY_TARGET;
  return {
    plugins: [react(), tailwindcss()],
    server: target
      ? { proxy: { "/api": { target, changeOrigin: true, rewrite: (p) => p.replace(/^\/api/, "") } } }
      : {},
    test: { environment: "node" },
  };
});
