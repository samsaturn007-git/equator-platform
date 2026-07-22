import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.spec.ts"],
    env: {
      // Unit tests never read real secrets; env module loads before test bodies run.
      JWT_SECRET: "test-only-jwt-secret",
    },
  },
  plugins: [
    // NestJS decorators need emitDecoratorMetadata, which esbuild (vitest default) can't do.
    // Module type must stay ESM — vitest 3 refuses to be require()d.
    swc.vite({ module: { type: "es6" } }),
  ],
});
