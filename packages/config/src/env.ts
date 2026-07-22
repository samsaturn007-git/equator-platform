import { config as loadDotenv } from "dotenv";
import type { z } from "zod";

export interface LoadEnvOptions {
  /** Explicit path to a .env file (defaults to ./.env of the process cwd). */
  dotenvPath?: string;
}

/**
 * Validated env loading — the secrets interface for every service.
 *
 * dev:            values come from a git-ignored .env file (loaded here).
 * staging/prod:   values are injected by Infisical (`infisical run -- <cmd>`)
 *                 under paths /platform/* and /tenants/{tenant_id}/* — this
 *                 loader only validates; it never talks to Infisical directly.
 *
 * Fails fast with a readable list of missing/invalid vars.
 */
export function loadEnv<S extends z.ZodType>(schema: S, opts: LoadEnvOptions = {}): z.infer<S> {
  if (process.env.NODE_ENV !== "production") {
    loadDotenv({ path: opts.dotenvPath });
  }
  const result = schema.safeParse(process.env);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${details}`);
  }
  return result.data;
}
