/**
 * Dev/CI seed (PRD-01 §3): two fake tenants with DISTINCTIVE CANARY STRINGS.
 * The isolation suite asserts these canaries never cross tenant boundaries —
 * do not rename them without updating tests/isolation.
 *
 * Runs as the superuser/service_role DSN (DATABASE_URL): cross-tenant inserts
 * are impossible under app_user because of the RLS WITH CHECK clauses.
 */
import "dotenv/config";
import { createHmac } from "node:crypto";
import { Client } from "pg";
import { createClient } from "redis";

export const TENANT_A = {
  id: "0198c7a0-0000-7000-8000-000000000a01",
  name: "Cafe Aroma",
  pack: "restaurant",
  canary: "AROMA-SECRET-BLEND-9931",
  ownerPhone: "+919800000001",
};
export const TENANT_B = {
  id: "0198c7a0-0000-7000-8000-000000000b02",
  name: "Style Studio",
  pack: "retail",
  canary: "STYLE-VIP-LIST-4417",
  ownerPhone: "+919800000002",
};

/** Dev stand-in for the per-tenant HMAC phone-hash scheme (SEC-07). */
function phoneHash(tenantId: string, phone: string): string {
  return createHmac("sha256", `dev-tenant-key-${tenantId}`).update(phone).digest("hex");
}

async function seedTenant(db: Client, t: typeof TENANT_A): Promise<void> {
  await db.query(
    `INSERT INTO tenants (id, name, industry_pack, owner_phone_hash)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name`,
    [t.id, t.name, t.pack, phoneHash(t.id, t.ownerPhone)],
  );
  await db.query(
    `INSERT INTO users (tenant_id, phone_hash, role)
     VALUES ($1, $2, 'owner')
     ON CONFLICT (tenant_id, phone_hash) DO NOTHING`,
    [t.id, phoneHash(t.id, t.ownerPhone)],
  );
  const conv = await db.query(
    `INSERT INTO conversations (tenant_id, channel, wa_thread_key, customer_phone_hash)
     VALUES ($1, 'customer', $2, $3)
     ON CONFLICT (tenant_id, wa_thread_key) DO UPDATE SET status = 'open'
     RETURNING id`,
    [t.id, `seed-thread-${t.id}`, phoneHash(t.id, "+919900000099")],
  );
  const convId = (conv.rows[0] as { id: string }).id;
  await db.query(`DELETE FROM messages WHERE tenant_id = $1 AND conversation_id = $2`, [
    t.id,
    convId,
  ]);
  await db.query(
    `INSERT INTO messages (tenant_id, conversation_id, direction, type, body_ref, status)
     VALUES
       ($1, $2, 'inbound',  'text', $3, 'delivered'),
       ($1, $2, 'outbound', 'text', $4, 'sent')`,
    [
      t.id,
      convId,
      `Do you have the ${t.canary}?`,
      `Yes! ${t.canary} is available today.`,
    ],
  );
  await db.query(
    `INSERT INTO approvals (tenant_id, tool_name, payload_json, draft_text, status)
     SELECT $1, 'whatsapp.send_message', $2::jsonb, $3, 'pending'
     WHERE NOT EXISTS (
       SELECT 1 FROM approvals WHERE tenant_id = $1 AND status = 'pending'
     )`,
    [t.id, JSON.stringify({ thread: `seed-thread-${t.id}` }), `Draft reply about ${t.canary}`],
  );
}

async function seedRedis(): Promise<"ok" | "skipped"> {
  const url = process.env.REDIS_URL ?? "redis://default:equator_dev_pw@127.0.0.1:6379";
  const redis = createClient({ url });
  try {
    await redis.connect();
    for (const t of [TENANT_A, TENANT_B]) {
      await redis.set(`tenant:${t.id}:canary`, t.canary);
    }
    await redis.quit();
    return "ok";
  } catch {
    console.warn("WARN: Redis unreachable — skipped Redis canaries (fine outside full stack)");
    return "skipped";
  }
}

async function main(): Promise<void> {
  const started = Date.now();
  const db = new Client({
    connectionString:
      process.env.DATABASE_URL ??
      "postgres://postgres:equator_dev_pw@127.0.0.1:5432/equator_dev?sslmode=disable",
  });
  await db.connect();
  await seedTenant(db, TENANT_A);
  await seedTenant(db, TENANT_B);
  await db.end();
  const redisState = await seedRedis();

  console.log(`\nSeed complete in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  console.table([
    { tenant: TENANT_A.name, id: TENANT_A.id, pack: TENANT_A.pack, canary: TENANT_A.canary },
    { tenant: TENANT_B.name, id: TENANT_B.id, pack: TENANT_B.pack, canary: TENANT_B.canary },
  ]);
  console.log(`Redis canaries: ${redisState}`);
}

void main().catch((err) => {
  console.error(err);
  process.exit(1);
});
