-- COLOURS '27 Food Story Contest: configurable dates, scoring weights, video support, anti-fraud views & engagement audit

ALTER TABLE photo_contest_config
  ADD COLUMN IF NOT EXISTS starts_at timestamptz NOT NULL DEFAULT '2027-01-07T00:00:00+05:30',
  ADD COLUMN IF NOT EXISTS ends_at timestamptz NOT NULL DEFAULT '2027-01-09T23:59:59+05:30',
  ADD COLUMN IF NOT EXISTS hashtag text NOT NULL DEFAULT '#COLOURS27FoodStory',
  ADD COLUMN IF NOT EXISTS like_weight int NOT NULL DEFAULT 3 CHECK (like_weight >= 0 AND like_weight <= 100),
  ADD COLUMN IF NOT EXISTS view_weight int NOT NULL DEFAULT 1 CHECK (view_weight >= 0 AND view_weight <= 100),
  ADD COLUMN IF NOT EXISTS daily_windows jsonb NOT NULL DEFAULT '[
    {"day": 1, "date": "2027-01-07", "label": "Day 1 · Jan 7"},
    {"day": 2, "date": "2027-01-08", "label": "Day 2 · Jan 8"},
    {"day": 3, "date": "2027-01-09", "label": "Day 3 · Jan 9"}
  ]'::jsonb;

ALTER TABLE stories
  ADD COLUMN IF NOT EXISTS media_type text NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video')),
  ADD COLUMN IF NOT EXISTS stall_id text,
  ADD COLUMN IF NOT EXISTS stall_name text,
  ADD COLUMN IF NOT EXISTS food_item text,
  ADD COLUMN IF NOT EXISTS contest_entry boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS contest_tag text,
  ADD COLUMN IF NOT EXISTS moderation_status text NOT NULL DEFAULT 'approved' CHECK (moderation_status IN ('approved', 'removed'));

CREATE INDEX IF NOT EXISTS stories_contest_idx
  ON stories (contest_entry, moderation_status, created_at DESC);

CREATE TABLE IF NOT EXISTS story_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id text NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  viewer_key text NOT NULL,
  view_date date NOT NULL,
  is_valid boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (story_id, viewer_key, view_date)
);

ALTER TABLE story_views ADD COLUMN IF NOT EXISTS is_valid boolean NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS story_views_story_idx ON story_views (story_id);

CREATE TABLE IF NOT EXISTS story_engagement_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id text NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('like', 'unlike', 'view')),
  actor_key text NOT NULL,
  ip_hash text NOT NULL,
  flagged_suspicious boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS story_engagement_story_idx
  ON story_engagement_events (story_id, created_at DESC);

CREATE INDEX IF NOT EXISTS story_engagement_suspicious_idx
  ON story_engagement_events (flagged_suspicious, created_at DESC);

ALTER TABLE photo_contest_winners
  ADD COLUMN IF NOT EXISTS views int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS score int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS media_type text NOT NULL DEFAULT 'image',
  ADD COLUMN IF NOT EXISTS stall_name text,
  ADD COLUMN IF NOT EXISTS food_item text,
  ADD COLUMN IF NOT EXISTS published boolean NOT NULL DEFAULT true;
