-- migrate:up

-- STUB tables anticipated by later PRDs, created now so the foundation's
-- role/RLS/isolation patterns cover them from day one. Columns marked TODO
-- get fleshed out by their owning PRD.

-- ── templates (PRD-02 WAP: WhatsApp template CRUD) ──────────────────────
CREATE TABLE templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  name text NOT NULL,
  category text NOT NULL DEFAULT 'utility'
    CHECK (category IN ('utility', 'marketing', 'authentication')),
  language text NOT NULL DEFAULT 'en',
  body text NOT NULL DEFAULT '',
  variables jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'submitted', 'approved', 'rejected', 'paused')),
  meta_template_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, name, language)
);

-- ── optouts (PRD-02 WAP-08: opt-out registry, checked before every send) ─
CREATE TABLE optouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  customer_phone_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, customer_phone_hash)
);

-- ── customers_pii (PRD-08 SEC-07: the ONLY place raw phones live) ───────
-- Everywhere else stores phone_hash = HMAC-SHA256(phone, per-tenant key);
-- deleting the tenant key crypto-shreds the linkage. Grants below exclude
-- all app roles — access only via pii_role/service_role, always audited.
CREATE TABLE customers_pii (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  phone_hash text NOT NULL,
  phone_e164 text NOT NULL,
  display_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, phone_hash)
);

-- ── autonomy_policies (PRD-03 HRM guardrails; PRD-09 API-09 writes) ─────
CREATE TABLE autonomy_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  tool_name text NOT NULL,
  policy text NOT NULL DEFAULT 'APPROVE' CHECK (policy IN ('AUTO', 'APPROVE', 'BLOCK')),
  approvals_streak int NOT NULL DEFAULT 0, -- graduated autonomy (25-approval rule)
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, tool_name)
);

-- ── labeled_examples (PRD-07 FBK-02: edit-capture training asset) ───────
-- Restricted: ml_curator + service_role only; excluded from general log
-- pipelines; per-tenant deletable (DPDP).
CREATE TABLE labeled_examples (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  context_ref text,
  agent_draft text NOT NULL,
  human_final text NOT NULL,
  tool text,
  task_class text,
  language text,
  pack text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ── eval_runs (PRD-07 FBK-05: eval gate history) ────────────────────────
CREATE TABLE eval_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id), -- NULL = platform-wide run
  git_sha text,
  suite text NOT NULL DEFAULT 'golden',
  score numeric(5, 2),
  passed boolean,
  report jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ── runtimes (PRD-03: tenant provisioner state) ─────────────────────────
CREATE TABLE runtimes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  container_ref text,
  hermes_tag text,
  status text NOT NULL DEFAULT 'stopped'
    CHECK (status IN ('provisioning', 'running', 'suspended', 'stopped', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id)
);

-- ── outbox (PRD-09 API-08: transactional outbox for decision side-effects) ─
CREATE TABLE outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  topic text NOT NULL,
  payload jsonb NOT NULL,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX outbox_unpublished_idx ON outbox (created_at) WHERE published_at IS NULL;

-- ── RLS + updated_at for all of the above ───────────────────────────────
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'templates', 'optouts', 'customers_pii', 'autonomy_policies',
    'labeled_examples', 'eval_runs', 'runtimes', 'outbox'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I '
      || 'USING (tenant_id = NULLIF(current_setting(''app.tenant_id'', true), '''')::uuid) '
      || 'WITH CHECK (tenant_id = NULLIF(current_setting(''app.tenant_id'', true), '''')::uuid)', t);
    EXECUTE format('CREATE INDEX %I ON %I (tenant_id)', t || '_tenant_idx', t);
    EXECUTE format(
      'CREATE TRIGGER %I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at()',
      t || '_updated_at', t);
  END LOOP;
END
$$;

-- ── grants ──────────────────────────────────────────────────────────────
GRANT SELECT, INSERT, UPDATE ON templates, optouts, autonomy_policies TO app_user;
GRANT SELECT, INSERT, UPDATE ON optouts TO wa_gateway_user;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON templates, optouts, autonomy_policies, eval_runs, runtimes, outbox
  TO service_role;
-- Restricted tables: NO app-role grants.
GRANT SELECT, INSERT, UPDATE, DELETE ON customers_pii TO service_role;
GRANT SELECT ON customers_pii TO pii_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON labeled_examples TO service_role;
GRANT SELECT ON labeled_examples TO ml_curator;

-- migrate:down
DROP TABLE IF EXISTS outbox, runtimes, eval_runs, labeled_examples,
  autonomy_policies, customers_pii, optouts, templates CASCADE;
