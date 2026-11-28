import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { environment: "node", include: ["server/**/*.test.ts", "src/**/*.test.ts"] },
  server: { proxy: { "/api": "http://localhost:8787" } },
});
