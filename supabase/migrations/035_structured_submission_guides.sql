-- =============================================================================
-- 035: Structured submission guides + payer aliases
-- =============================================================================
-- 1. Add structured_steps (jsonb array) and required_documents (text array)
--    to submission_guides for structured data instead of free-text parsing.
-- 2. Create payer_aliases table for fuzzy payer name matching.
-- 3. Add a generic out-of-network fallback guide.
-- 4. Seed aliases for common payer name variations.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Add structured columns to submission_guides
-- ---------------------------------------------------------------------------
ALTER TABLE submission_guides
  ADD COLUMN IF NOT EXISTS structured_steps jsonb DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS required_documents text[] DEFAULT ARRAY['cms1500'];

-- Backfill required_documents from existing boolean flags
UPDATE submission_guides
SET required_documents = CASE
  WHEN requires_cms1500 AND requires_superbill THEN ARRAY['cms1500', 'superbill']
  WHEN requires_cms1500 THEN ARRAY['cms1500']
  WHEN requires_superbill THEN ARRAY['superbill']
  ELSE ARRAY[]::text[]
END
WHERE required_documents = ARRAY['cms1500'];

-- ---------------------------------------------------------------------------
-- 2. Create payer_aliases table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payer_aliases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alias_normalized text NOT NULL,
  guide_id uuid NOT NULL REFERENCES submission_guides(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_payer_aliases_normalized
  ON payer_aliases(alias_normalized);

ALTER TABLE payer_aliases ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read payer aliases"
  ON payer_aliases FOR SELECT
  USING (true);

-- ---------------------------------------------------------------------------
-- 3. Insert generic out-of-network fallback guide
-- ---------------------------------------------------------------------------
INSERT INTO submission_guides (
  payer_name, payer_name_normalized, preferred_method,
  portal_url, portal_instructions,
  mail_address, mail_instructions,
  requires_cms1500, requires_superbill,
  typical_processing_days, notes,
  structured_steps, required_documents
) VALUES (
  'Out-of-Network (General)', '__generic_oon__', 'mail',
  NULL,
  NULL,
  'Check your insurance card for the claims mailing address.',
  'Mail your completed CMS-1500 form and superbill to the claims address on the back of your insurance card.',
  true, true, 30,
  'This is a general guide for out-of-network claims. Your specific insurer may have different requirements — check your insurance card or call the number on the back.',
  '["Download your CMS-1500 form and superbill from the documents section above", "Locate the claims mailing address on the back of your insurance card", "Make copies of all documents for your records", "Mail the CMS-1500 form and superbill to the claims address", "Keep your tracking number if mailing via certified mail"]'::jsonb,
  ARRAY['cms1500', 'superbill']
)
ON CONFLICT (payer_name_normalized) DO UPDATE SET
  structured_steps = EXCLUDED.structured_steps,
  required_documents = EXCLUDED.required_documents,
  updated_at = now();

-- ---------------------------------------------------------------------------
-- 4. Seed structured_steps for existing payers
-- ---------------------------------------------------------------------------

-- Aetna
UPDATE submission_guides SET structured_steps = '[
  "Log in to your Aetna member portal",
  "Navigate to Claims → Submit a Claim",
  "Select Out-of-Network Medical Claim",
  "Upload your CMS-1500 form as a PDF",
  "Upload your superbill as a PDF",
  "Review and submit — save your confirmation number"
]'::jsonb WHERE payer_name_normalized = 'aetna';

-- UnitedHealthcare
UPDATE submission_guides SET structured_steps = '[
  "Log in to myuhc.com",
  "Go to Claims & Accounts → Submit a Claim",
  "Select Medical claim type",
  "Upload your CMS-1500 and superbill as PDF attachments",
  "Review details and submit",
  "Save your confirmation number for tracking"
]'::jsonb WHERE payer_name_normalized = 'unitedhealthcare';

-- Cigna
UPDATE submission_guides SET structured_steps = '[
  "Log in to myCigna.com",
  "Navigate to Coverage → Claims → Submit a Claim",
  "Select Out-of-Network Medical Claim",
  "Upload your CMS-1500 form",
  "Submit and save your confirmation number"
]'::jsonb WHERE payer_name_normalized = 'cigna';

-- Anthem
UPDATE submission_guides SET structured_steps = '[
  "Log in to anthem.com",
  "Go to Claims → Submit a Claim → Medical",
  "Upload your CMS-1500 form as a PDF",
  "Add superbill if available",
  "Review and submit your claim"
]'::jsonb WHERE payer_name_normalized = 'anthem';

-- Blue Cross Blue Shield
UPDATE submission_guides SET structured_steps = '[
  "Find the claims mailing address on the back of your insurance card",
  "Print your CMS-1500 form and superbill",
  "Include a copy of your insurance ID card",
  "Mail all documents to the address on your card",
  "Keep copies and your mailing receipt for records"
]'::jsonb WHERE payer_name_normalized = 'blue cross blue shield';

-- Humana
UPDATE submission_guides SET structured_steps = '[
  "Print your CMS-1500 form and superbill",
  "Include your Humana member ID on all documents",
  "Mail to: Humana Claims, P.O. Box 14601, Lexington, KY 40512-4601",
  "Keep copies and tracking info for your records"
]'::jsonb WHERE payer_name_normalized = 'humana';

-- Oscar Health
UPDATE submission_guides SET structured_steps = '[
  "Log in to your Oscar member account at hioscar.com",
  "Go to Claims → Submit a Claim",
  "Upload your CMS-1500 form and superbill as PDFs",
  "Review and submit",
  "Save your confirmation number"
]'::jsonb WHERE payer_name_normalized = 'oscar health';

-- Medicare
UPDATE submission_guides SET structured_steps = '[
  "Find your regional Medicare Administrative Contractor (MAC) claims address",
  "Print your CMS-1500 form",
  "Include your Medicare Beneficiary Identifier (MBI) on all documents",
  "Mail to your regional MAC address",
  "Processing typically takes 30 days"
]'::jsonb WHERE payer_name_normalized = 'medicare';

-- Tricare
UPDATE submission_guides SET structured_steps = '[
  "Download the DD 2642 form from tricare.mil or use your CMS-1500",
  "Complete the form with all service details",
  "Include your superbill and itemized receipt",
  "Mail to: WPS Health Solutions, P.O. Box 7889, Madison, WI 53707-7889",
  "Verify your region-specific address at tricare.mil if needed"
]'::jsonb WHERE payer_name_normalized = 'tricare';

-- MultiPlan
UPDATE submission_guides SET structured_steps = '[
  "Identify your actual insurance carrier from your ID card",
  "MultiPlan is a network, not a payer — submit to your carrier",
  "Follow your carrier''s submission process",
  "Include your CMS-1500 form and superbill"
]'::jsonb WHERE payer_name_normalized = 'multiplan';

-- ---------------------------------------------------------------------------
-- 5. Seed payer aliases
-- ---------------------------------------------------------------------------
-- Map common variations to guide IDs

-- Aetna aliases
INSERT INTO payer_aliases (alias_normalized, guide_id)
  SELECT unnest(ARRAY['aetna inc', 'aetna health', 'aetna insurance']),
         id FROM submission_guides WHERE payer_name_normalized = 'aetna'
ON CONFLICT (alias_normalized) DO NOTHING;

-- BCBS aliases
INSERT INTO payer_aliases (alias_normalized, guide_id)
  SELECT unnest(ARRAY['bcbs', 'blue cross', 'blue shield', 'bluecross', 'blueshield', 'blue cross and blue shield', 'anthem bcbs', 'anthem blue cross blue shield']),
         id FROM submission_guides WHERE payer_name_normalized = 'blue cross blue shield'
ON CONFLICT (alias_normalized) DO NOTHING;

-- UHC aliases
INSERT INTO payer_aliases (alias_normalized, guide_id)
  SELECT unnest(ARRAY['uhc', 'united healthcare', 'united health care', 'unitedhealthcare insurance', 'uhc insurance', 'optum']),
         id FROM submission_guides WHERE payer_name_normalized = 'unitedhealthcare'
ON CONFLICT (alias_normalized) DO NOTHING;

-- Cigna aliases
INSERT INTO payer_aliases (alias_normalized, guide_id)
  SELECT unnest(ARRAY['cigna health', 'cigna insurance', 'cigna healthcare', 'evernorth']),
         id FROM submission_guides WHERE payer_name_normalized = 'cigna'
ON CONFLICT (alias_normalized) DO NOTHING;

-- Anthem aliases
INSERT INTO payer_aliases (alias_normalized, guide_id)
  SELECT unnest(ARRAY['anthem blue cross', 'anthem inc', 'anthem insurance', 'elevance', 'elevance health']),
         id FROM submission_guides WHERE payer_name_normalized = 'anthem'
ON CONFLICT (alias_normalized) DO NOTHING;

-- Humana aliases
INSERT INTO payer_aliases (alias_normalized, guide_id)
  SELECT unnest(ARRAY['humana inc', 'humana insurance', 'humana health']),
         id FROM submission_guides WHERE payer_name_normalized = 'humana'
ON CONFLICT (alias_normalized) DO NOTHING;

-- Oscar aliases
INSERT INTO payer_aliases (alias_normalized, guide_id)
  SELECT unnest(ARRAY['oscar', 'oscar insurance', 'hioscar']),
         id FROM submission_guides WHERE payer_name_normalized = 'oscar health'
ON CONFLICT (alias_normalized) DO NOTHING;

-- Medicare aliases
INSERT INTO payer_aliases (alias_normalized, guide_id)
  SELECT unnest(ARRAY['medicare part b', 'original medicare', 'traditional medicare', 'cms medicare']),
         id FROM submission_guides WHERE payer_name_normalized = 'medicare'
ON CONFLICT (alias_normalized) DO NOTHING;

-- Tricare aliases
INSERT INTO payer_aliases (alias_normalized, guide_id)
  SELECT unnest(ARRAY['tricare east', 'tricare west', 'tricare prime', 'tricare select', 'tricare standard']),
         id FROM submission_guides WHERE payer_name_normalized = 'tricare'
ON CONFLICT (alias_normalized) DO NOTHING;

-- MultiPlan aliases
INSERT INTO payer_aliases (alias_normalized, guide_id)
  SELECT unnest(ARRAY['phcs', 'multiplan phcs', 'multi plan', 'multiplan network']),
         id FROM submission_guides WHERE payer_name_normalized = 'multiplan'
ON CONFLICT (alias_normalized) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 6. Update get_public_claim to include structured fields + alias fallback
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION get_public_claim(p_token uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  result jsonb;
  v_expires_at timestamptz;
BEGIN
  SELECT public_token_expires_at INTO v_expires_at
  FROM public.claims
  WHERE public_token = p_token;

  IF v_expires_at IS NOT NULL AND v_expires_at < now() THEN
    RETURN jsonb_build_object('expired', true);
  END IF;

  SELECT jsonb_build_object(
    'id', c.id,
    'status', c.status,
    'payer', c.payer,
    'cpt_code', c.cpt_code,
    'diagnosis_code', c.diagnosis_code,
    'charge_amount', c.charge_amount,
    'date_of_service', c.date_of_service,
    'submitted_at', c.submitted_at,
    'sent_to_patient_at', c.sent_to_patient_at,
    'insurance_paid_amount', c.insurance_paid_amount,
    'patient_paid_amount', c.patient_paid_amount,
    'estimated_reimbursement_amount', c.estimated_reimbursement_amount,
    'estimated_patient_responsibility', c.estimated_patient_responsibility,
    'created_at', c.created_at,
    'updated_at', c.updated_at,
    'patient_name', p.first_name || ' ' || p.last_name,
    'reimbursements', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'amount', r.amount,
        'paid_date', r.paid_date,
        'eob_reference', r.eob_reference
      ) ORDER BY r.created_at DESC)
      FROM public.reimbursements r WHERE r.claim_id = c.id
    ), '[]'::jsonb),
    'events', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'event_type', e.event_type,
        'event_description', e.event_description,
        'created_at', e.created_at
      ) ORDER BY e.created_at DESC)
      FROM public.claim_events e
      WHERE e.claim_id = c.id
      AND e.event_type IN (
        'claim_created', 'claim_submitted', 'status_changed',
        'reimbursement_added', 'insurance_payment_recorded',
        'patient_payment_recorded', 'claim_sent_to_patient',
        'patient_submitted', 'patient_reimbursement_recorded',
        'patient_denial_reported', 'patient_document_uploaded',
        'eob_parsed', 'eob_parsing_failed'
      )
    ), '[]'::jsonb),
    'documents', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', d.id,
        'file_name', d.file_name,
        'file_size', d.file_size,
        'file_path', d.file_path,
        'uploaded_at', d.uploaded_at
      ) ORDER BY d.uploaded_at DESC)
      FROM public.claim_documents d WHERE d.claim_id = c.id
    ), '[]'::jsonb),
    'submission_guide', coalesce(
      -- 1. Exact payer name match
      (
        SELECT jsonb_build_object(
          'id', sg.id,
          'payer_name', sg.payer_name,
          'preferred_method', sg.preferred_method,
          'portal_url', sg.portal_url,
          'portal_instructions', sg.portal_instructions,
          'mail_address', sg.mail_address,
          'mail_instructions', sg.mail_instructions,
          'fax_number', sg.fax_number,
          'fax_instructions', sg.fax_instructions,
          'requires_cms1500', sg.requires_cms1500,
          'requires_superbill', sg.requires_superbill,
          'additional_docs_notes', sg.additional_docs_notes,
          'typical_processing_days', sg.typical_processing_days,
          'notes', sg.notes,
          'structured_steps', sg.structured_steps,
          'required_documents', to_jsonb(sg.required_documents)
        )
        FROM public.submission_guides sg
        WHERE sg.payer_name_normalized = lower(trim(c.payer))
        LIMIT 1
      ),
      -- 2. Alias match
      (
        SELECT jsonb_build_object(
          'id', sg.id,
          'payer_name', sg.payer_name,
          'preferred_method', sg.preferred_method,
          'portal_url', sg.portal_url,
          'portal_instructions', sg.portal_instructions,
          'mail_address', sg.mail_address,
          'mail_instructions', sg.mail_instructions,
          'fax_number', sg.fax_number,
          'fax_instructions', sg.fax_instructions,
          'requires_cms1500', sg.requires_cms1500,
          'requires_superbill', sg.requires_superbill,
          'additional_docs_notes', sg.additional_docs_notes,
          'typical_processing_days', sg.typical_processing_days,
          'notes', sg.notes,
          'structured_steps', sg.structured_steps,
          'required_documents', to_jsonb(sg.required_documents)
        )
        FROM public.payer_aliases pa
        JOIN public.submission_guides sg ON sg.id = pa.guide_id
        WHERE pa.alias_normalized = lower(trim(c.payer))
        LIMIT 1
      ),
      -- 3. Generic out-of-network fallback
      (
        SELECT jsonb_build_object(
          'id', sg.id,
          'payer_name', sg.payer_name,
          'preferred_method', sg.preferred_method,
          'portal_url', sg.portal_url,
          'portal_instructions', sg.portal_instructions,
          'mail_address', sg.mail_address,
          'mail_instructions', sg.mail_instructions,
          'fax_number', sg.fax_number,
          'fax_instructions', sg.fax_instructions,
          'requires_cms1500', sg.requires_cms1500,
          'requires_superbill', sg.requires_superbill,
          'additional_docs_notes', sg.additional_docs_notes,
          'typical_processing_days', sg.typical_processing_days,
          'notes', sg.notes,
          'structured_steps', sg.structured_steps,
          'required_documents', to_jsonb(sg.required_documents)
        )
        FROM public.submission_guides sg
        WHERE sg.payer_name_normalized = '__generic_oon__'
        LIMIT 1
      )
    ),
    'patient_submissions', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', ps.id,
        'submitted_at', ps.submitted_at,
        'submission_method', ps.submission_method,
        'confirmation_number', ps.confirmation_number,
        'notes', ps.notes
      ) ORDER BY ps.submitted_at DESC)
      FROM public.patient_submissions ps WHERE ps.claim_id = c.id
    ), '[]'::jsonb),
    'patient_documents', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', pd.id,
        'document_type', pd.document_type,
        'file_name', pd.file_name,
        'file_size', pd.file_size,
        'file_path', pd.file_path,
        'uploaded_at', pd.uploaded_at,
        'notes', pd.notes
      ) ORDER BY pd.uploaded_at DESC)
      FROM public.patient_documents pd WHERE pd.claim_id = c.id
    ), '[]'::jsonb),
    'patient_reimbursements', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', pr.id,
        'amount', pr.amount,
        'received_date', pr.received_date,
        'method', pr.method,
        'eob_reference', pr.eob_reference,
        'notes', pr.notes,
        'created_at', pr.created_at,
        'allowed_amount', pr.allowed_amount,
        'patient_responsibility', pr.patient_responsibility,
        'eob_claim_number', pr.eob_claim_number,
        'processed_date', pr.processed_date,
        'source_document_id', pr.source_document_id,
        'parse_confidence', pr.parse_confidence
      ) ORDER BY pr.created_at DESC)
      FROM public.patient_reimbursements pr WHERE pr.claim_id = c.id
    ), '[]'::jsonb)
  ) INTO result
  FROM public.claims c
  JOIN public.patients p ON p.id = c.patient_id
  WHERE c.public_token = p_token;

  RETURN result;
END;
$$;
