-- Up Migration
CREATE TABLE campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid,
  name text NOT NULL,
  field_schema jsonb NOT NULL CHECK (jsonb_typeof(field_schema) = 'array'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX campaigns_client_id_idx ON campaigns (client_id);

CREATE TABLE admin_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid,
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX admin_users_client_id_idx ON admin_users (client_id);

CREATE TABLE leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid,
  campaign_id uuid NOT NULL REFERENCES campaigns (id) ON DELETE RESTRICT,
  client_uuid uuid NOT NULL UNIQUE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(data) = 'object'),
  score text NOT NULL DEFAULT 'cold' CHECK (score IN ('hot', 'warm', 'cold')),
  status text NOT NULL DEFAULT 'new',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX leads_campaign_id_idx ON leads (campaign_id);
CREATE INDEX leads_created_at_idx ON leads (created_at DESC);
CREATE INDEX leads_status_idx ON leads (status);
CREATE INDEX leads_client_id_idx ON leads (client_id);

-- Down Migration
DROP TABLE leads;
DROP TABLE admin_users;
DROP TABLE campaigns;
