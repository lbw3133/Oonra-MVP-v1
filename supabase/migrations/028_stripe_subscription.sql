-- Add Stripe subscription fields to clinics

ALTER TABLE clinics ADD COLUMN IF NOT EXISTS stripe_customer_id text;
ALTER TABLE clinics ADD COLUMN IF NOT EXISTS subscription_status text NOT NULL DEFAULT 'trialing';
ALTER TABLE clinics ADD COLUMN IF NOT EXISTS subscription_id text;
ALTER TABLE clinics ADD COLUMN IF NOT EXISTS trial_ends_at timestamptz DEFAULT (now() + interval '14 days');

-- Index for webhook lookups
CREATE INDEX IF NOT EXISTS idx_clinics_stripe_customer_id ON clinics(stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;
