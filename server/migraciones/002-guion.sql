ALTER TABLE leads ADD COLUMN IF NOT EXISTS guion jsonb;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS guion_at timestamptz;
