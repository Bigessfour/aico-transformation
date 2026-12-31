import { defineConfig } from "vitest/config";

/** Runs tests under features/<name>/tests without making each feature an npm workspace. */
export default defineConfig({
  test: {
    include: ["features/**/tests/**/*.test.ts", "packages/**/tests/**/*.test.ts"],
    passWithNoTests: true,
  },
});