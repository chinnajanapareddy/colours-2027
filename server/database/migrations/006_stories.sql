-- Stories table for photo-only 24-hour festival stories
CREATE TABLE IF NOT EXISTS stories (
  id text PRIMARY KEY,
  user_id uuid,
  name text NOT NULL DEFAULT 'Guest',
  text text NOT NULL DEFAULT '',
  strand text NOT NULL DEFAULT 'food',
  place text,
  image_url text,
  alt text,
  views int NOT NULL DEFAULT 0,
  loves int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE stories ADD COLUMN IF NOT EXISTS user_id uuid;
CREATE INDEX IF NOT EXISTS stories_created_at_idx ON stories (created_at DESC);
