-- =============================================================================
-- 036: Widget analytics + provider CTA configuration
-- =============================================================================
-- 1. widget_events: append-only event log for widget interactions
-- 2. clinic_widget_settings: per-clinic CTA configuration (1:1 with clinics)
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. widget_events
-- ---------------------------------------------------------------------------
-- Tracks widget funnel: viewed → estimate_requested → estimate_returned → cta_clicked
-- clinic_id is nullable — standalone widget has no clinic context.
-- Writes come from service client (bypasses RLS). Reads are RLS-protected.
CREATE TABLE IF NOT EXISTS widget_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid REFERENCES clinics(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}',
  surface text NOT NULL DEFAULT 'standalone',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_widget_events_clinic
  ON widget_events (clinic_id, created_at DESC)
  WHERE clinic_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_widget_events_type
  ON widget_events (event_type, created_at DESC);

ALTER TABLE widget_events ENABLE ROW LEVEL SECURITY;

-- Providers can read their own clinic's widget events
CREATE POLICY "Users can view their clinic widget events"
  ON widget_events FOR SELECT
  USING (clinic_id IN (SELECT user_clinic_ids()));

-- No INSERT/UPDATE/DELETE policies — writes use service client (bypasses RLS)

-- ---------------------------------------------------------------------------
-- 2. clinic_widget_settings
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clinic_widget_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  booking_url text,
  cta_label text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id)
);

ALTER TABLE clinic_widget_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their clinic widget settings"
  ON clinic_widget_settings FOR SELECT
  USING (clinic_id IN (SELECT user_clinic_ids()));

CREATE POLICY "Users can insert their clinic widget settings"
  ON clinic_widget_settings FOR INSERT
  WITH CHECK (clinic_id IN (SELECT user_clinic_ids()));

CREATE POLICY "Users can update their clinic widget settings"
  ON clinic_widget_settings FOR UPDATE
  USING (clinic_id IN (SELECT user_clinic_ids()));
