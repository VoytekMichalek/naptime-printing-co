import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    setupFiles: ["./tests/setup.ts"],
    fileParallelism: false,
    testTimeout: 20000,
    coverage: {
      provider: "v8",
      include: ["apps/api/src/**/*.ts", "packages/shared/src/**/*.ts"],
      reporter: ["text", "lcov"],
      thresholds: { lines: 60, functions: 60, branches: 50, statements: 60 },
    },
  },
});
