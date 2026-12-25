import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname) } },
  // tsconfig keeps JSX for Next; tests need it compiled.
  oxc: { jsx: { runtime: "automatic" } },
  test: { include: ["tests/unit/**/*.test.ts"], environment: "node" },
});
