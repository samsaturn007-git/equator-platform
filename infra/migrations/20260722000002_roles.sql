-- migrate:up

-- Least-privilege service roles (SEC-01, PRD-08 §5). CREATE ROLE is
-- cluster-global, so everything here is idempotent (CI re-runs, down/up
-- cycles). Passwords are NEVER set in migrations — bootstrap.sh (dev) and
-- the CI isolation job set them out-of-band; staging/prod via Infisical.

DO $$
BEGIN
  -- core-api: RLS-enforced application role
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_user') THEN
    CREATE ROLE app_user LOGIN;
  END IF;
  -- wa-gateway: conversations/messages only
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'wa_gateway_user') THEN
    CREATE ROLE wa_gateway_user LOGIN;
  END IF;
  -- retrieval-api (tables arrive with PRD-04)
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'retrieval_user') THEN
    CREATE ROLE retrieval_user LOGIN;
  END IF;
  -- ingestion workers (tables arrive with PRD-04)
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'ingestion_user') THEN
    CREATE ROLE ingestion_user LOGIN;
  END IF;
  -- THE bypass role: admin console + ingestion cross-tenant work + seeds.
  -- Every query it runs is logged (SEC "bypass with logging"), reviewed weekly.
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role LOGIN BYPASSRLS;
  END IF;
  -- Group roles (NOLOGIN) gating restricted tables
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'ml_curator') THEN
    CREATE ROLE ml_curator NOLOGIN;   -- labeled_examples (FBK-02)
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'pii_role') THEN
    CREATE ROLE pii_role NOLOGIN;     -- customers_pii (SEC-07)
  END IF;
END
$$;

ALTER ROLE service_role SET log_statement = 'all';

-- migrate:down
-- Roles are intentionally not dropped (cluster-global; other DBs may use them).
SELECT 1;
