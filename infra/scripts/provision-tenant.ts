/**
 * Tenant provisioning helper (SEC-05 design hook).
 *
 *   pnpm exec tsx infra/scripts/provision-tenant.ts --name "Cafe X" --pack restaurant [--dedicated]
 *
 * --dedicated records the intent that this tenant may later be exported to
 * its own stack; every store's provisioning must accept it (SEC-05). For MVP
 * it is recorded in audit_log so the export runbook can find such tenants.
 */
import "dotenv/config";
import { parseArgs } from "node:util";
import { Client } from "pg";

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      name: { type: "string" },
      pack: { type: "string", default: "restaurant" },
      dedicated: { type: "boolean", default: false },
    },
  });
  if (!values.name) {
    console.error('Usage: provision-tenant.ts --name "Business Name" [--pack restaurant|retail] [--dedicated]');
    process.exit(1);
  }

  const db = new Client({
    connectionString:
      process.env.DATABASE_URL ??
      "postgres://postgres:equator_dev_pw@127.0.0.1:5432/equator_dev?sslmode=disable",
  });
  await db.connect();
  const res = await db.query(
    `INSERT INTO tenants (name, industry_pack) VALUES ($1, $2) RETURNING id`,
    [values.name, values.pack],
  );
  const id = (res.rows[0] as { id: string }).id;
  await db.query(
    `INSERT INTO audit_log (tenant_id, actor, action, entity, after_ref)
     VALUES ($1, 'provision-tenant.ts', 'tenant.provisioned', $1, $2::jsonb)`,
    [id, JSON.stringify({ name: values.name, pack: values.pack, dedicated: values.dedicated })],
  );
  await db.end();

  // TODO(PRD-03 Week 9): call the Tenant Provisioner to create the per-tenant
  // Hermes runtime; TODO(PRD-04): create Qdrant collection t_{id}.
  console.log(`Provisioned tenant ${id} (${values.name})${values.dedicated ? " [dedicated-eligible]" : ""}`);
}

void main().catch((err) => {
  console.error(err);
  process.exit(1);
});
