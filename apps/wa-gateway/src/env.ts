import { loadEnv } from "@equator/config";
import { z } from "zod";

export const env = loadEnv(
  z.object({
    NODE_ENV: z.string().default("development"),
    WA_GATEWAY_PORT: z.coerce.number().default(3001),
    // Dev placeholders; real values live in Infisical at /platform/meta/*.
    META_VERIFY_TOKEN: z.string().default("dev-verify-token"),
    META_APP_SECRET: z.string().default("dev-app-secret"),
  }),
);
