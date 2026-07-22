/**
 * Boots core-api (from source, via tsx) for the api-auth spec, unless one is
 * already listening. Teardown kills what we started.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { fileURLToPath } from "node:url";

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const API_URL = process.env.CORE_API_URL ?? "http://127.0.0.1:3000";

async function ping(): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/healthz`, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

export default async function setup(): Promise<() => Promise<void>> {
  if (await ping()) {
    return async () => undefined; // reuse externally-started server
  }

  // cwd MUST be the app dir: tsx discovers tsconfig.json from cwd, and
  // core-api's legacy experimentalDecorators setting lives there — from the
  // repo root, esbuild compiles Nest decorators as ES decorators and crashes.
  const child: ChildProcess = spawn("pnpm", ["exec", "tsx", "src/main.ts"], {
    cwd: new URL("apps/core-api", `file://${REPO_ROOT}`).pathname,
    env: {
      ...process.env,
      CORE_API_PORT: new URL(API_URL).port || "3000",
      JWT_SECRET: process.env.JWT_SECRET ?? "dev-only-jwt-secret-change-me",
      CORE_API_DATABASE_URL:
        process.env.CORE_API_DATABASE_URL ??
        "postgres://app_user:app_user_dev_pw@127.0.0.1:5432/equator_dev?sslmode=disable",
    },
    stdio: "inherit",
  });

  const deadline = Date.now() + 45_000;
  while (Date.now() < deadline) {
    if (await ping()) {
      return async () => {
        child.kill("SIGTERM");
      };
    }
    if (child.exitCode !== null) {
      throw new Error(`core-api exited early with code ${child.exitCode}`);
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  child.kill("SIGTERM");
  throw new Error(`core-api did not become healthy at ${API_URL} within 45s`);
}
