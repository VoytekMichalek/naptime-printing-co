import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  base: "/admin/",
  plugins: [react(), tailwind()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "authentication", test: /better-auth|simplewebauthn/ },
            { name: "forms", test: /zod|react-hook-form|hookform/ },
            { name: "react", test: /react-dom|react-router|scheduler/ },
          ],
        },
      },
    },
  },
  server: {
    strictPort: true,
    proxy: { "/api": "http://127.0.0.1:4017" },
    headers: { "X-Robots-Tag": "noindex, nofollow" },
  },
});
