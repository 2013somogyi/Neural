-- Repair an existing Supabase database without recreating its tables.
-- Safe to run more than once in the Supabase SQL Editor.
BEGIN;

CREATE TABLE IF NOT EXISTS public.schema_migrations (
  migration_id VARCHAR(120) PRIMARY KEY,
  checksum CHAR(64) NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE public.usuarios
  ADD COLUMN IF NOT EXISTS senha_hash VARCHAR(255);

COMMIT;
