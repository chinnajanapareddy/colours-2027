import { createReadStream, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const here = path.dirname(fileURLToPath(import.meta.url));
const api = process.env.API_PROXY_TARGET || "http://127.0.0.1:4000";

/** In production Nginx serves /img from the public site; do the same while developing. */
const festivalImages: Plugin = {
  name: "festival-images",
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.url === "/") {
        res.writeHead(302, { Location: "/manager/" });
        return res.end();
      }
      const match = req.url?.match(/^\/img\/([\w-]+\.jpg)$/);
      const file = match && path.join(here, "../public/img", match[1]);
      if (!file || !existsSync(file)) return next();
      res.setHeader("Content-Type", "image/jpeg");
      createReadStream(file).pipe(res);
    });
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), festivalImages],
  base: "/manager/",
  server: {
    fs: { allow: [".."] },
    allowedHosts: [".e2b.app"],
    // Keep the browser's Host so uploaded photo URLs point back to this server.
    proxy: {
      "/api": { target: api, xfwd: true },
      "/uploads": { target: api, xfwd: true },
    },
  },
});
