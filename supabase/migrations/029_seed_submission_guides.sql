-- =============================================================================
-- 029: Seed submission guides for top PT/chiro payers
-- =============================================================================
-- Populates submission_guides with the major payers that PT and chiropractic
-- clinics submit out-of-network reimbursement claims to. Uses ON CONFLICT
-- so this migration is safe to re-run.

INSERT INTO submission_guides (
  payer_name, payer_name_normalized, preferred_method,
  portal_url, portal_instructions,
  mail_address, mail_instructions,
  requires_cms1500, requires_superbill,
  typical_processing_days, notes
) VALUES

-- Aetna
(
  'Aetna', 'aetna', 'portal',
  'https://www.aetna.com/individuals-families/member-rights-resources/submit-a-claim.html',
  'Log in to your Aetna member portal. Navigate to "Claims" → "Submit a Claim". Upload your CMS-1500 form and superbill. You will receive a confirmation number upon submission.',
  'Aetna, P.O. Box 981106, El Paso, TX 79998-1106',
  'Mail completed CMS-1500 form with superbill and any supporting documentation. Include your member ID on all pages.',
  true, true, 30,
  'Aetna accepts both portal and mail submissions. Portal submissions typically process faster. Keep your confirmation number for tracking.'
),

-- Blue Cross Blue Shield (general)
(
  'Blue Cross Blue Shield', 'blue cross blue shield', 'mail',
  NULL,
  NULL,
  'Check your insurance card for the claims mailing address — it varies by state.',
  'Mail completed CMS-1500 form to the address on the back of your insurance card. Include a copy of your superbill and itemized receipt.',
  true, true, 45,
  'BCBS plans vary by state. Always use the address on your insurance card. Some state plans offer online submission — check your member portal.'
),

-- UnitedHealthcare
(
  'UnitedHealthcare', 'unitedhealthcare', 'portal',
  'https://www.uhc.com/member-resources/submit-a-claim',
  'Log in to myuhc.com. Go to "Claims & Accounts" → "Submit a Claim". Select "Medical" claim type. Upload your CMS-1500 and superbill as PDF attachments.',
  'UnitedHealthcare, P.O. Box 30555, Salt Lake City, UT 84130-0555',
  'Mail completed CMS-1500 form with superbill. Include your member ID number and group number on all documents.',
  true, true, 30,
  'UHC portal submission is recommended for fastest processing. Claims submitted online typically process within 2-4 weeks.'
),

-- Cigna
(
  'Cigna', 'cigna', 'portal',
  'https://my.cigna.com/web/public/guest',
  'Log in to myCigna.com. Navigate to "Coverage" → "Claims" → "Submit a Claim". Select "Out-of-Network Medical Claim" and upload your CMS-1500 form.',
  'Cigna, P.O. Box 182223, Chattanooga, TN 37422-7223',
  'Mail completed CMS-1500 form with superbill to the address above or the address on the back of your ID card.',
  true, false, 30,
  'Cigna typically requires only the CMS-1500. A superbill may speed processing for out-of-network claims.'
),

-- Anthem
(
  'Anthem', 'anthem', 'portal',
  'https://www.anthem.com/claims/',
  'Log in to anthem.com. Go to "Claims" → "Submit a Claim" → "Medical". Upload your CMS-1500 form as a PDF. Add superbill if available.',
  'Anthem Blue Cross, P.O. Box 60007, Los Angeles, CA 90060-0007',
  'Mail completed CMS-1500 to the claims address on the back of your insurance card. The address above is for Anthem CA — your state may differ.',
  true, true, 30,
  'Anthem plans vary by state. Verify your specific plan''s claims address on your member ID card.'
),

-- Humana
(
  'Humana', 'humana', 'mail',
  'https://www.humana.com/member/claims-and-eobs',
  'Log in to Humana.com. Navigate to "Claims" → "Submit a Medical Claim". Follow the online form and upload your CMS-1500.',
  'Humana Claims, P.O. Box 14601, Lexington, KY 40512-4601',
  'Mail completed CMS-1500 form with superbill and any receipts. Include your Humana member ID on all documents.',
  true, true, 30,
  'Humana accepts both online and mail submissions. Online is faster when available for your plan type.'
),

-- Oscar Health
(
  'Oscar Health', 'oscar health', 'portal',
  'https://www.hioscar.com/members',
  'Log in to your Oscar member account. Go to "Claims" → "Submit a Claim". Upload your CMS-1500 form and superbill as PDFs.',
  'Oscar Health, P.O. Box 52130, Phoenix, AZ 85072-2130',
  'Mail completed CMS-1500 form with superbill to the address above.',
  true, true, 21,
  'Oscar is generally responsive with out-of-network claims. Portal submission is strongly recommended.'
),

-- Medicare (traditional)
(
  'Medicare', 'medicare', 'mail',
  NULL,
  NULL,
  'Check your Medicare Summary Notice or call 1-800-MEDICARE for your regional claims address.',
  'Mail completed CMS-1500 form to your regional Medicare Administrative Contractor (MAC). The address varies by state.',
  true, false, 30,
  'Medicare out-of-network claims must be submitted by mail to the appropriate MAC for your region. Your provider may need to submit on your behalf.'
),

-- Tricare
(
  'Tricare', 'tricare', 'mail',
  'https://tricare.mil/FormsClaims/Claims',
  'Visit tricare.mil for claim submission instructions. Download and complete the Patient''s Request for Medical Payment form (DD 2642) or use CMS-1500.',
  'WPS Health Solutions, P.O. Box 7889, Madison, WI 53707-7889',
  'Mail completed CMS-1500 or DD 2642 form with itemized receipt and superbill.',
  true, true, 30,
  'Tricare claims address depends on your region (East, West, Overseas). Verify at tricare.mil.'
),

-- Multiplan / PHCS
(
  'MultiPlan', 'multiplan', 'mail',
  NULL,
  NULL,
  'Submit through your primary insurance carrier, not directly to MultiPlan.',
  'MultiPlan is a network, not a payer. Submit your claim to the insurance company listed on your ID card using their process.',
  true, true, 30,
  'MultiPlan/PHCS is a network used by many insurance companies. Submit claims to your actual insurance carrier.'
)

ON CONFLICT (payer_name_normalized) DO UPDATE SET
  payer_name = EXCLUDED.payer_name,
  preferred_method = EXCLUDED.preferred_method,
  portal_url = EXCLUDED.portal_url,
  portal_instructions = EXCLUDED.portal_instructions,
  mail_address = EXCLUDED.mail_address,
  mail_instructions = EXCLUDED.mail_instructions,
  requires_cms1500 = EXCLUDED.requires_cms1500,
  requires_superbill = EXCLUDED.requires_superbill,
  typical_processing_days = EXCLUDED.typical_processing_days,
  notes = EXCLUDED.notes,
  updated_at = now();
