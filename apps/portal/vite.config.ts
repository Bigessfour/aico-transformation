import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    // GitHub Pages project site: set VITE_BASE_PATH=/aico-transformation/ in CI or .env
    base: env.VITE_BASE_PATH || "/",
    plugins: [react(), tailwindcss()],
  };
});
