-- Up Migration
-- Campaigns gain updated_at (PATCH bumps it); leads.score becomes nullable with no
-- default so submissions can leave it NULL until scoring rules are defined.
ALTER TABLE campaigns ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE leads ALTER COLUMN score DROP NOT NULL;
ALTER TABLE leads ALTER COLUMN score DROP DEFAULT;

-- Down Migration
ALTER TABLE leads ALTER COLUMN score SET DEFAULT 'cold';
UPDATE leads SET score = 'cold' WHERE score IS NULL;
ALTER TABLE leads ALTER COLUMN score SET NOT NULL;

ALTER TABLE campaigns DROP COLUMN updated_at;
