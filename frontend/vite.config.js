import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// La página y la API comparten dirección, para que la cookie de sesión funcione
// sin abrir la API a otros sitios. En desarrollo lo logra este proxy.
const proxy = { "/api": process.env.API_URL ?? "http://localhost:3000" };

export default defineConfig({
  plugins: [react()],
  server: { proxy },
  preview: { proxy },
  test: {
    environment: "jsdom",
    setupFiles: "./test/preparar.js",
    css: { modules: { classNameStrategy: "non-scoped" } },
  },
});
