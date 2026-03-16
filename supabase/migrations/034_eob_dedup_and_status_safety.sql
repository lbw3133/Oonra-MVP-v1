-- =============================================================================
-- 034: EOB dedup guard + status transition safety
-- =============================================================================
-- 1. Unique partial index on source_document_id to prevent duplicate
--    reimbursement records from the same parsed EOB document.
-- 2. Harden record_patient_reimbursement to use source_document_id dedup
--    and only advance status to 'reimbursed' when appropriate.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Unique partial index: one reimbursement per source document
-- ---------------------------------------------------------------------------
-- Only applies when source_document_id is NOT NULL (parsed EOBs).
-- Manual entries (source_document_id IS NULL) are not constrained.
CREATE UNIQUE INDEX IF NOT EXISTS idx_patient_reimbursements_source_doc
  ON patient_reimbursements (source_document_id)
  WHERE source_document_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 2. Hardened record_patient_reimbursement RPC
-- ---------------------------------------------------------------------------
-- Changes from 033:
--   a) Source-document dedup: if a reimbursement already exists for the same
--      source_document_id, return that row (idempotent) instead of inserting.
--   b) Status safety: only set status = 'reimbursed' if the claim is not
--      already in a terminal state (denied). Also skip if already reimbursed
--      to avoid overwriting updated_at unnecessarily.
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
  v_claim_status text;
  v_expires_at timestamptz;
  v_reimbursement_id uuid;
  v_duplicate_id uuid;
BEGIN
  SELECT id, status, public_token_expires_at
  INTO v_claim_id, v_claim_status, v_expires_at
  FROM public.claims
  WHERE public_token = p_token;

  IF v_claim_id IS NULL THEN
    RETURN jsonb_build_object('error', 'Claim not found');
  END IF;

  IF v_expires_at IS NOT NULL AND v_expires_at < now() THEN
    RETURN jsonb_build_object('error', 'This claim link has expired. Please contact your provider.');
  END IF;

  -- Dedup guard 1: source document (idempotent for re-parsed EOBs)
  IF p_source_document_id IS NOT NULL THEN
    SELECT id INTO v_duplicate_id
    FROM public.patient_reimbursements
    WHERE source_document_id = p_source_document_id
    LIMIT 1;

    IF v_duplicate_id IS NOT NULL THEN
      RETURN jsonb_build_object('success', true, 'id', v_duplicate_id, 'duplicate', true);
    END IF;
  END IF;

  -- Dedup guard 2: same amount within 60 seconds (rapid double-clicks)
  SELECT id INTO v_duplicate_id
  FROM public.patient_reimbursements
  WHERE claim_id = v_claim_id
    AND amount = p_amount
    AND created_at > now() - interval '60 seconds'
  LIMIT 1;

  IF v_duplicate_id IS NOT NULL THEN
    RETURN jsonb_build_object('success', true, 'id', v_duplicate_id, 'duplicate', true);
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

  -- Only advance status to 'reimbursed' if not already terminal
  IF v_claim_status NOT IN ('reimbursed', 'denied') THEN
    UPDATE public.claims
    SET status = 'reimbursed', updated_at = now()
    WHERE id = v_claim_id;
  END IF;

  INSERT INTO public.claim_events (claim_id, event_type, event_description)
  VALUES (v_claim_id, 'patient_reimbursement_recorded',
    'Patient reported reimbursement of $' || p_amount::text);

  RETURN jsonb_build_object('success', true, 'id', v_reimbursement_id);
END;
$$;
