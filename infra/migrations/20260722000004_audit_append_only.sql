-- migrate:up

-- Append-only enforcement at BOTH the grant level and the trigger level
-- (PRD-01 §5.2, PRD-08: "UPDATE attempt fails at DB level"). The trigger
-- catches even service_role/table-owner attempts.

REVOKE UPDATE, DELETE, TRUNCATE ON audit_log FROM PUBLIC;
REVOKE UPDATE, DELETE, TRUNCATE ON audit_log
  FROM app_user, wa_gateway_user, retrieval_user, ingestion_user, service_role;

CREATE FUNCTION audit_log_block_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only (attempted %)', TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_log_append_only
  BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_block_mutation();

-- migrate:down
DROP TRIGGER IF EXISTS audit_log_append_only ON audit_log;
DROP FUNCTION IF EXISTS audit_log_block_mutation();
