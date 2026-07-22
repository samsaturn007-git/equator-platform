import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { env } from "./env";
import { ErrorEnvelopeFilter } from "./http/error-envelope.filter";

async function main(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  app.useGlobalFilters(new ErrorEnvelopeFilter());
  await app.listen(env.CORE_API_PORT);
  console.log(`core-api listening on :${env.CORE_API_PORT}`);
}

void main();
