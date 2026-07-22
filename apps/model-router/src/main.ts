import { loadEnv } from "@equator/config";
import { z } from "zod";
import { buildServer } from "./server";

const env = loadEnv(
  z.object({
    MODEL_ROUTER_PORT: z.coerce.number().default(8080),
  }),
);

async function main(): Promise<void> {
  const app = buildServer();
  await app.listen({ port: env.MODEL_ROUTER_PORT, host: "0.0.0.0" });
}

void main();
