import { loadEnv } from "@equator/config";
import { z } from "zod";

export const env = loadEnv(
  z.object({
    NODE_ENV: z.string().default("development"),
    CORE_API_PORT: z.coerce.number().default(3000),
    // Dev DSN default carries no real secret; staging/prod values come from Infisical.
    CORE_API_DATABASE_URL: z
      .string()
      .default("postgres://app_user:app_user_dev_pw@127.0.0.1:5432/equator_dev?sslmode=disable"),
    // No default: a missing JWT secret must fail boot, never fall back silently.
    JWT_SECRET: z.string().min(10),
  }),
);
