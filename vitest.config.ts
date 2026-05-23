import { defineConfig } from "vitest/config";
import swc from "unplugin-swc";

export default defineConfig({
  // SWC plugin emits decorator metadata so TypeORM entities can be loaded
  // by vitest's transformer (esbuild alone does not emit reflect metadata).
  plugins: [
    swc.vite({
      jsc: {
        parser: { syntax: "typescript", decorators: true },
        transform: { legacyDecorator: true, decoratorMetadata: true },
        target: "es2020",
      },
    }),
  ],
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    testTimeout: 10000,
    hookTimeout: 10000,
    reporters: "default",
    globals: false,
  },
});
