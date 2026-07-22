/**
 * Emit committed JSON Schemas for every event topic (FBK-01/PRD-07:
 * "JSON Schemas in packages/shared-types/events/"). zod is the source of
 * truth; CI re-runs this and fails on uncommitted drift.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { TOPICS } from "../src/events/topics";

const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "events");
mkdirSync(outDir, { recursive: true });

for (const [topic, schema] of Object.entries(TOPICS)) {
  const jsonSchema = z.toJSONSchema(schema, { target: "draft-2020-12" });
  const file = join(outDir, `${topic}.schema.json`);
  writeFileSync(file, `${JSON.stringify(jsonSchema, null, 2)}\n`);
  console.log(`wrote events/${topic}.schema.json`);
}
