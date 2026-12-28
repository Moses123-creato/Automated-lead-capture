-- Up Migration

ALTER TABLE campaigns ADD COLUMN slug text;

WITH normalized AS (
  SELECT
    id,
    created_at,
    BTRIM(
      LEFT(
        COALESCE(
          NULLIF(
            BTRIM(REGEXP_REPLACE(LOWER(name), '[^a-z0-9]+', '-', 'g'), '-'),
            ''
          ),
          'campaign'
        ),
        50
      ),
      '-'
    ) AS base_slug
  FROM campaigns
),
deduped AS (
  SELECT
    id,
    base_slug,
    ROW_NUMBER() OVER (PARTITION BY base_slug ORDER BY created_at, id) AS rn
  FROM normalized
)
UPDATE campaigns c
SET slug = CASE
  WHEN d.rn = 1 THEN d.base_slug
  ELSE d.base_slug || '-' || d.rn
END
FROM deduped d
WHERE c.id = d.id;

CREATE UNIQUE INDEX campaigns_slug_key ON campaigns (slug);

ALTER TABLE campaigns
  ADD CONSTRAINT campaigns_slug_format
  CHECK (slug IS NULL OR slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

-- Down Migration

ALTER TABLE campaigns DROP CONSTRAINT campaigns_slug_format;

DROP INDEX campaigns_slug_key;

ALTER TABLE campaigns DROP COLUMN slug;
