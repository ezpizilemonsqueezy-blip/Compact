-- ============================================================
-- Tricycle Operators Registry — Migration
-- Run this in: Supabase Dashboard > SQL Editor > New Query
-- Run AFTER schema.sql
-- ============================================================

CREATE TABLE public.tricycle_operators (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  plate_number    TEXT        NOT NULL UNIQUE,   -- used to auto-match complaints
  full_name       TEXT        NOT NULL,
  contact_number  TEXT        NOT NULL,
  license_number  TEXT,
  route           TEXT,
  franchise_area  TEXT,
  status          TEXT        NOT NULL DEFAULT 'active',
  notes           TEXT,
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now(),

  CONSTRAINT valid_operator_status CHECK (
    status IN ('active', 'suspended', 'revoked')
  )
);

-- Auto-update updated_at
CREATE TRIGGER operators_updated_at
  BEFORE UPDATE ON public.tricycle_operators
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- RLS
ALTER TABLE public.tricycle_operators ENABLE ROW LEVEL SECURITY;

-- Only authenticated officers can read operators
CREATE POLICY "officers_read_operators"
  ON public.tricycle_operators FOR SELECT
  TO authenticated
  USING (true);

-- Only authenticated officers can insert/update operators
CREATE POLICY "officers_insert_operators"
  ON public.tricycle_operators FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "officers_update_operators"
  ON public.tricycle_operators FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "officers_delete_operators"
  ON public.tricycle_operators FOR DELETE
  TO authenticated
  USING (true);
