-- ============================================================
-- LTO Tricycle Complaint Management System — Supabase Schema
-- Run this in: Supabase Dashboard > SQL Editor > New Query
-- ============================================================

-- ── 1. COMPLAINTS TABLE ─────────────────────────────────────
CREATE TABLE public.complaints (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tracking_id     TEXT        UNIQUE,           -- auto-generated: LTO-YYYY-NNNN
  passenger_name  TEXT        NOT NULL,
  contact_number  TEXT        NOT NULL,
  email           TEXT,
  incident_date   DATE        NOT NULL,
  incident_time   TIME,
  driver_name     TEXT        DEFAULT 'Unknown',
  driver_contact  TEXT,                         -- optional: for driver SMS on resolve/reject
  plate_number    TEXT        DEFAULT 'N/A',
  route           TEXT        DEFAULT 'N/A',
  category        TEXT        NOT NULL,
  description     TEXT        NOT NULL,
  evidence_url    TEXT,
  status          TEXT        NOT NULL DEFAULT 'pending',
  resolution_action TEXT,
  resolution_notes  TEXT,
  rejection_reason  TEXT,
  assigned_officer_id UUID    REFERENCES auth.users(id),
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now(),

  CONSTRAINT valid_status CHECK (
    status IN ('pending', 'investigating', 'resolved', 'rejected')
  ),
  CONSTRAINT valid_category CHECK (
    category IN (
      'Overcharging / Fare Dispute',
      'Reckless Driving',
      'Refusal of Service',
      'Harassment / Misconduct',
      'Vehicle Condition / Safety',
      'Other'
    )
  )
);

-- ── 2. COMPLAINT TIMELINE TABLE ──────────────────────────────
CREATE TABLE public.complaint_timeline (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID        NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
  step_label   TEXT        NOT NULL,   -- 'Filed' | 'Under Review' | 'Investigation' | 'Resolved' | 'Rejected'
  notes        TEXT,
  occurred_at  TIMESTAMPTZ DEFAULT now()
);

-- ── 3. SMS LOGS TABLE ────────────────────────────────────────
CREATE TABLE public.sms_logs (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id    UUID        REFERENCES public.complaints(id) ON DELETE SET NULL,
  recipient_name  TEXT,
  recipient_number TEXT       NOT NULL,
  message         TEXT        NOT NULL,
  event_type      TEXT        NOT NULL,  -- 'filed' | 'investigating' | 'resolved' | 'rejected'
  status          TEXT        DEFAULT 'sent',
  sent_at         TIMESTAMPTZ DEFAULT now()
);

-- ── 4. OFFICERS PROFILE TABLE ────────────────────────────────
CREATE TABLE public.officers (
  id           UUID  PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name    TEXT  NOT NULL,
  badge_number TEXT,
  station      TEXT  DEFAULT 'LTO Calabarzon',
  created_at   TIMESTAMPTZ DEFAULT now()
);

-- ── 5. SEQUENCES & TRIGGERS ──────────────────────────────────

-- Sequence for ticket numbering (race-condition safe)
CREATE SEQUENCE IF NOT EXISTS complaint_seq START 1;

-- Auto-generate tracking_id before insert
CREATE OR REPLACE FUNCTION generate_tracking_id()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.tracking_id IS NULL THEN
    NEW.tracking_id := 'LTO-' || to_char(now(), 'YYYY') || '-' ||
                       LPAD(nextval('complaint_seq')::TEXT, 4, '0');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER complaints_tracking_id
  BEFORE INSERT ON public.complaints
  FOR EACH ROW EXECUTE FUNCTION generate_tracking_id();

-- Auto-update updated_at on every row update
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER complaints_updated_at
  BEFORE UPDATE ON public.complaints
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Auto-create officer profile when a new auth user is added
CREATE OR REPLACE FUNCTION handle_new_officer()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.officers (id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_officer();

-- ── 6. ROW LEVEL SECURITY ────────────────────────────────────

ALTER TABLE public.complaints        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_timeline ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sms_logs          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.officers          ENABLE ROW LEVEL SECURITY;

-- complaints: anyone can INSERT (commuters file without an account)
CREATE POLICY "public_insert_complaints"
  ON public.complaints FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- complaints: anyone can SELECT (needed for public track page)
CREATE POLICY "public_read_complaints"
  ON public.complaints FOR SELECT
  TO anon, authenticated
  USING (true);

-- complaints: only authenticated officers can UPDATE
CREATE POLICY "officers_update_complaints"
  ON public.complaints FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- timeline: anyone can INSERT (filed step is inserted anonymously)
CREATE POLICY "public_insert_timeline"
  ON public.complaint_timeline FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- timeline: anyone can SELECT (needed for track page)
CREATE POLICY "public_read_timeline"
  ON public.complaint_timeline FOR SELECT
  TO anon, authenticated
  USING (true);

-- sms_logs: edge functions / authenticated can INSERT
CREATE POLICY "insert_sms_logs"
  ON public.sms_logs FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- sms_logs: only authenticated officers can SELECT
CREATE POLICY "officers_read_sms_logs"
  ON public.sms_logs FOR SELECT
  TO authenticated
  USING (true);

-- officers: officers can read/update their own profile
CREATE POLICY "officers_read_own"
  ON public.officers FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "officers_update_own"
  ON public.officers FOR UPDATE
  TO authenticated
  USING (auth.uid() = id);

-- ── 7. STORAGE BUCKET ────────────────────────────────────────
-- Run in Dashboard > Storage > New Bucket OR via SQL:
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'complaint-evidence',
  'complaint-evidence',
  true,
  10485760,  -- 10 MB
  ARRAY['image/jpeg','image/png','image/gif','image/webp','video/mp4','application/pdf']
) ON CONFLICT (id) DO NOTHING;

-- Allow anyone to upload evidence
CREATE POLICY "public_upload_evidence"
  ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id = 'complaint-evidence');

-- Allow anyone to read evidence (public bucket)
CREATE POLICY "public_read_evidence"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'complaint-evidence');
