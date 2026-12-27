-- Up Migration

CREATE TABLE qr_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid,
  campaign_id uuid NOT NULL REFERENCES campaigns (id) ON DELETE CASCADE,
  public_token text NOT NULL UNIQUE,
  label text NOT NULL,
  is_primary boolean NOT NULL DEFAULT true,
  active boolean NOT NULL DEFAULT true,
  public_url text NOT NULL,
  png bytea NOT NULL,
  svg text NOT NULL,
  artifact_sha256 text NOT NULL,
  artifact_size_px integer NOT NULL DEFAULT 1024,
  error_correction text NOT NULL DEFAULT 'M',
  quiet_zone smallint NOT NULL DEFAULT 4,
  created_by uuid REFERENCES admin_users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  deactivated_at timestamptz,
  CONSTRAINT qr_codes_label_len CHECK (char_length(btrim(label)) BETWEEN 1 AND 80),
  CONSTRAINT qr_codes_token_format CHECK (public_token ~ '^[A-Za-z0-9_-]{12,32}$'),
  CONSTRAINT qr_codes_public_url_absolute CHECK (public_url ~ '^https?://'),
  CONSTRAINT qr_codes_active_consistency CHECK (
    (active AND deactivated_at IS NULL) OR (NOT active AND deactivated_at IS NOT NULL)
  ),
  CONSTRAINT qr_codes_primary_must_be_active CHECK (NOT is_primary OR active)
);

CREATE INDEX qr_codes_campaign_created_idx
  ON qr_codes (campaign_id, created_at DESC);
CREATE UNIQUE INDEX qr_codes_one_primary_idx
  ON qr_codes (campaign_id) WHERE is_primary;

ALTER TABLE leads
  ADD COLUMN qr_code_id uuid REFERENCES qr_codes (id) ON DELETE SET NULL;

CREATE INDEX leads_qr_code_id_idx ON leads (qr_code_id);

-- Down Migration

DROP INDEX leads_qr_code_id_idx;

ALTER TABLE leads DROP COLUMN qr_code_id;

DROP TABLE qr_codes;
