import { config as loadDotenv } from "dotenv";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Load repo-root .env so local runs match `pnpm bootstrap` credentials.
// CI sets explicit env on the job instead.
loadDotenv({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.spec.ts"],
    // DB state is shared and mutated (broken-policy test) — run serially.
    pool: "forks",
    fileParallelism: false,
    sequence: { concurrent: false },
    testTimeout: 30_000,
    hookTimeout: 60_000,
    globalSetup: "./globalSetup.ts",
  },
});
