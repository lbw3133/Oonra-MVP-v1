-- =============================================================================
-- 032: Patient RPC hardening
-- =============================================================================
-- Fixes:
--   1. Adds SET search_path = '' to all patient-facing SECURITY DEFINER RPCs
--      (aligns with pattern in migrations 002, 014, 023)
--   2. Adds FOR UPDATE row lock on record_patient_submission to prevent
--      duplicate rows from rapid double-clicks
--   3. Adds 60-second dedup guard on record_patient_reimbursement to prevent
--      duplicate reimbursement rows from repeated clicks
--   4. Adds idempotent guard on report_patient_denial so repeated calls
--      don't create duplicate events

-- ---------------------------------------------------------------------------
-- 1. get_public_claim — add search_path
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
        'patient_denial_reported'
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
        'created_at', pr.created_at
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

-- ---------------------------------------------------------------------------
-- 2. record_patient_submission — search_path + FOR UPDATE lock + idempotency
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION record_patient_submission(
  p_token uuid,
  p_method text DEFAULT NULL,
  p_confirmation text DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_claim_id uuid;
  v_expires_at timestamptz;
  v_submission_id uuid;
BEGIN
  -- Lock the row to prevent double-click race conditions
  SELECT id, public_token_expires_at INTO v_claim_id, v_expires_at
  FROM public.claims
  WHERE public_token = p_token
    AND status = 'sent_to_patient'
  FOR UPDATE SKIP LOCKED;

  IF v_claim_id IS NULL THEN
    -- Could be: wrong token, wrong status, or row locked by concurrent request.
    -- Check if already submitted (idempotent success).
    IF EXISTS (
      SELECT 1 FROM public.claims
      WHERE public_token = p_token
        AND status = 'patient_submitted'
    ) THEN
      RETURN jsonb_build_object('success', true);
    END IF;
    RETURN jsonb_build_object('error', 'Claim not found or not in correct status');
  END IF;

  IF v_expires_at IS NOT NULL AND v_expires_at < now() THEN
    RETURN jsonb_build_object('error', 'This claim link has expired. Please contact your provider.');
  END IF;

  INSERT INTO public.patient_submissions (claim_id, public_token, submission_method, confirmation_number, notes)
  VALUES (v_claim_id, p_token, p_method, p_confirmation, p_notes)
  RETURNING id INTO v_submission_id;

  UPDATE public.claims
  SET status = 'patient_submitted', updated_at = now()
  WHERE id = v_claim_id;

  INSERT INTO public.claim_events (claim_id, event_type, event_description)
  VALUES (v_claim_id, 'patient_submitted', 'Patient confirmed claim submission to payer');

  RETURN jsonb_build_object('success', true, 'id', v_submission_id);
END;
$$;

-- ---------------------------------------------------------------------------
-- 3. record_patient_reimbursement — search_path + 60s dedup guard
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION record_patient_reimbursement(
  p_token uuid,
  p_amount numeric,
  p_received_date date DEFAULT NULL,
  p_method text DEFAULT NULL,
  p_eob_reference text DEFAULT NULL,
  p_notes text DEFAULT NULL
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

  INSERT INTO public.patient_reimbursements (claim_id, public_token, amount, received_date, method, eob_reference, notes)
  VALUES (v_claim_id, p_token, p_amount, p_received_date, p_method, p_eob_reference, p_notes)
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
-- 4. report_patient_denial — search_path + idempotent guard
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION report_patient_denial(
  p_token uuid,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_claim_id uuid;
  v_expires_at timestamptz;
  v_current_status text;
BEGIN
  SELECT id, public_token_expires_at, status
  INTO v_claim_id, v_expires_at, v_current_status
  FROM public.claims
  WHERE public_token = p_token;

  IF v_claim_id IS NULL THEN
    RETURN jsonb_build_object('error', 'Claim not found');
  END IF;

  IF v_expires_at IS NOT NULL AND v_expires_at < now() THEN
    RETURN jsonb_build_object('error', 'This claim link has expired. Please contact your provider.');
  END IF;

  -- Idempotent: if already denied, return success without creating duplicate event
  IF v_current_status = 'denied' THEN
    RETURN jsonb_build_object('success', true);
  END IF;

  UPDATE public.claims
  SET status = 'denied', updated_at = now()
  WHERE id = v_claim_id;

  INSERT INTO public.claim_events (claim_id, event_type, event_description)
  VALUES (v_claim_id, 'patient_denial_reported',
    'Patient reported claim denial' || coalesce(': ' || p_reason, ''));

  RETURN jsonb_build_object('success', true);
END;
$$;
