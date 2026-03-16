-- =============================================================================
-- 033: EOB parsed fields — structured reimbursement data from uploaded EOBs
-- =============================================================================
-- Adds columns to patient_reimbursements for auto-extracted EOB data
-- and a parse_status column to patient_documents.
-- All changes are additive — no existing data is modified or deleted.

-- ---------------------------------------------------------------------------
-- 1. Extend patient_reimbursements with parsed EOB fields
-- ---------------------------------------------------------------------------
ALTER TABLE patient_reimbursements
  ADD COLUMN IF NOT EXISTS allowed_amount numeric(10,2),
  ADD COLUMN IF NOT EXISTS patient_responsibility numeric(10,2),
  ADD COLUMN IF NOT EXISTS eob_claim_number text,
  ADD COLUMN IF NOT EXISTS processed_date date,
  ADD COLUMN IF NOT EXISTS source_document_id uuid REFERENCES patient_documents(id),
  ADD COLUMN IF NOT EXISTS parse_confidence text;

-- ---------------------------------------------------------------------------
-- 2. Track parsing status on patient_documents
-- ---------------------------------------------------------------------------
ALTER TABLE patient_documents
  ADD COLUMN IF NOT EXISTS parse_status text DEFAULT 'pending';

-- ---------------------------------------------------------------------------
-- 3. Update record_patient_reimbursement RPC to accept new fields
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION record_patient_reimbursement(
  p_token uuid,
  p_amount numeric,
  p_received_date date DEFAULT NULL,
  p_method text DEFAULT NULL,
  p_eob_reference text DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_allowed_amount numeric DEFAULT NULL,
  p_patient_responsibility numeric DEFAULT NULL,
  p_eob_claim_number text DEFAULT NULL,
  p_processed_date date DEFAULT NULL,
  p_source_document_id uuid DEFAULT NULL,
  p_parse_confidence text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_claim_id uuid;
  v_expires_at timestamptz;
  v_reimbursement_id uuid;
  v_duplicate_id uuid;
BEGIN
  SELECT id, public_token_expires_at INTO v_claim_id, v_expires_at
  FROM public.claims
  WHERE public_token = p_token;

  IF v_claim_id IS NULL THEN
    RETURN jsonb_build_object('error', 'Claim not found');
  END IF;

  IF v_expires_at IS NOT NULL AND v_expires_at < now() THEN
    RETURN jsonb_build_object('error', 'This claim link has expired. Please contact your provider.');
  END IF;

  -- Dedup guard: reject if same amount was recorded in the last 60 seconds
  SELECT id INTO v_duplicate_id
  FROM public.patient_reimbursements
  WHERE claim_id = v_claim_id
    AND amount = p_amount
    AND created_at > now() - interval '60 seconds'
  LIMIT 1;

  IF v_duplicate_id IS NOT NULL THEN
    RETURN jsonb_build_object('success', true, 'id', v_duplicate_id);
  END IF;

  INSERT INTO public.patient_reimbursements (
    claim_id, public_token, amount, received_date, method, eob_reference, notes,
    allowed_amount, patient_responsibility, eob_claim_number, processed_date,
    source_document_id, parse_confidence
  )
  VALUES (
    v_claim_id, p_token, p_amount, p_received_date, p_method, p_eob_reference, p_notes,
    p_allowed_amount, p_patient_responsibility, p_eob_claim_number, p_processed_date,
    p_source_document_id, p_parse_confidence
  )
  RETURNING id INTO v_reimbursement_id;

  UPDATE public.claims
  SET status = 'reimbursed', updated_at = now()
  WHERE id = v_claim_id;

  INSERT INTO public.claim_events (claim_id, event_type, event_description)
  VALUES (v_claim_id, 'patient_reimbursement_recorded',
    'Patient reported reimbursement of $' || p_amount::text);

  RETURN jsonb_build_object('success', true, 'id', v_reimbursement_id);
END;
$$;

-- ---------------------------------------------------------------------------
-- 4. Update get_public_claim to return new patient_reimbursements fields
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
  -- Check if token is expired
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
    'submission_guide', (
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
        'notes', sg.notes
      )
      FROM public.submission_guides sg
      WHERE sg.payer_name_normalized = lower(trim(c.payer))
      LIMIT 1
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
