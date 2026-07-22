import { env } from "./env";
import { buildServer } from "./server";

async function main(): Promise<void> {
  const app = await buildServer();
  await app.listen({ port: env.WA_GATEWAY_PORT, host: "0.0.0.0" });
}

void main();
