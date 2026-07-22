-- migrate:up

-- Core schema v1 (PRD-01 §5.2). Every tenant table: RLS ENABLE + FORCE,
-- policy with USING + WITH CHECK in the soft form
-- NULLIF(current_setting('app.tenant_id', true), '') — unset OR reset GUC → NULL → zero rows
-- (fail-closed), asserted by tests/isolation. Phones are NEVER stored raw
-- here: phone_hash = HMAC-SHA256(phone, per-tenant key); raw values live
-- only in customers_pii (SEC-07, migration 5).

CREATE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ── tenants (the registry — no tenant_id column; RLS scopes by id) ──────
CREATE TABLE tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  industry_pack text NOT NULL DEFAULT 'restaurant'
    CHECK (industry_pack IN ('restaurant', 'retail')),
  plan text NOT NULL DEFAULT 'starter',
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended', 'killed')),
  locale text NOT NULL DEFAULT 'en',
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  wa_business_number text,
  owner_phone_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON tenants
  USING (id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
CREATE TRIGGER tenants_updated_at BEFORE UPDATE ON tenants
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ── users ───────────────────────────────────────────────────────────────
CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  phone_hash text NOT NULL,
  role text NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'staff', 'admin')),
  otp_code_hash text,
  otp_expires_at timestamptz,
  otp_attempts int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, phone_hash)
);
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON users
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
CREATE INDEX users_tenant_idx ON users (tenant_id);
CREATE TRIGGER users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ── conversations ───────────────────────────────────────────────────────
CREATE TABLE conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  channel text NOT NULL CHECK (channel IN ('owner', 'customer')),
  wa_thread_key text NOT NULL,
  customer_phone_hash text,
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'escalated', 'muted', 'closed')),
  session_expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, wa_thread_key)
);
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON conversations
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
CREATE INDEX conversations_tenant_idx ON conversations (tenant_id);
CREATE TRIGGER conversations_updated_at BEFORE UPDATE ON conversations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ── messages ────────────────────────────────────────────────────────────
CREATE TABLE messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  conversation_id uuid NOT NULL REFERENCES conversations(id),
  direction text NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  type text NOT NULL DEFAULT 'text'
    CHECK (type IN ('text', 'voice', 'template', 'interactive')),
  body_ref text,
  wa_message_id text,
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'sent', 'delivered', 'read', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON messages
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
CREATE INDEX messages_tenant_idx ON messages (tenant_id);
CREATE INDEX messages_conversation_idx ON messages (conversation_id);
CREATE TRIGGER messages_updated_at BEFORE UPDATE ON messages
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ── approvals (state machine per PRD-09 API-06) ─────────────────────────
CREATE TABLE approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  action_id uuid NOT NULL DEFAULT gen_random_uuid(),
  tool_name text NOT NULL,
  payload_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  draft_text text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'edited', 'rejected', 'expired', 'executed', 'failed')),
  decided_by uuid,
  decided_via text CHECK (decided_via IN ('whatsapp', 'dashboard')),
  decided_at timestamptz,
  edit_final_text text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, action_id)
);
ALTER TABLE approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE approvals FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON approvals
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
CREATE INDEX approvals_tenant_status_idx ON approvals (tenant_id, status);
CREATE TRIGGER approvals_updated_at BEFORE UPDATE ON approvals
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ── scheduled_jobs (Postgres-backed queue, CON scheduler) ───────────────
CREATE TABLE scheduled_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  kind text NOT NULL,
  run_at timestamptz NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'running', 'done', 'failed', 'cancelled')),
  idempotency_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, idempotency_key)
);
ALTER TABLE scheduled_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE scheduled_jobs FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON scheduled_jobs
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
CREATE INDEX scheduled_jobs_due_idx ON scheduled_jobs (run_at) WHERE status = 'scheduled';
CREATE INDEX scheduled_jobs_tenant_idx ON scheduled_jobs (tenant_id);
CREATE TRIGGER scheduled_jobs_updated_at BEFORE UPDATE ON scheduled_jobs
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ── metering_daily (COGS source of truth — FBK aggregation target) ──────
CREATE TABLE metering_daily (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  date date NOT NULL,
  model text NOT NULL DEFAULT '',
  task_class text NOT NULL DEFAULT '',
  input_tokens bigint NOT NULL DEFAULT 0,
  output_tokens bigint NOT NULL DEFAULT 0,
  cost_inr numeric(12, 2) NOT NULL DEFAULT 0,
  wa_conversations int NOT NULL DEFAULT 0,
  stt_seconds int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, date, model, task_class)
);
ALTER TABLE metering_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE metering_daily FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON metering_daily
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
CREATE INDEX metering_daily_tenant_idx ON metering_daily (tenant_id, date);
CREATE TRIGGER metering_daily_updated_at BEFORE UPDATE ON metering_daily
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ── audit_log (append-only; hardened further in migration 4) ────────────
-- tenant_id nullable: platform-scope events (e.g. admin provisions a tenant)
-- have no tenant; NULL rows are invisible to app roles under RLS.
CREATE TABLE audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id),
  actor text NOT NULL,
  action text NOT NULL,
  entity text,
  before_ref jsonb,
  after_ref jsonb,
  at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON audit_log
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
CREATE INDEX audit_log_tenant_idx ON audit_log (tenant_id, at);

-- ── grants (least privilege; audit_log mutation revoked in migration 4) ─
GRANT USAGE ON SCHEMA public
  TO app_user, wa_gateway_user, retrieval_user, ingestion_user, service_role;

GRANT SELECT, INSERT, UPDATE
  ON tenants, users, conversations, messages, approvals, scheduled_jobs, metering_daily
  TO app_user;
GRANT SELECT, INSERT ON audit_log TO app_user;

GRANT SELECT ON tenants TO wa_gateway_user;
GRANT SELECT, INSERT, UPDATE ON conversations, messages TO wa_gateway_user;
GRANT SELECT, INSERT ON audit_log TO wa_gateway_user;

GRANT SELECT, INSERT, UPDATE, DELETE
  ON tenants, users, conversations, messages, approvals, scheduled_jobs, metering_daily
  TO service_role;
GRANT SELECT, INSERT ON audit_log TO service_role;

-- migrate:down
DROP TABLE IF EXISTS audit_log, metering_daily, scheduled_jobs, approvals,
  messages, conversations, users, tenants CASCADE;
DROP FUNCTION IF EXISTS set_updated_at();
