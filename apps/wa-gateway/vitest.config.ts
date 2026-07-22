import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.spec.ts"],
    env: {
      META_VERIFY_TOKEN: "test-verify-token",
      META_APP_SECRET: "test-app-secret",
    },
  },
});
