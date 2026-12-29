import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const api = process.env.API_PROXY_TARGET || "http://127.0.0.1:4000";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: "/growth-admin/",
  server: {
    proxy: {
      "/api": { target: api, xfwd: true },
      "/uploads": { target: api, xfwd: true },
    },
  },
});
