-- COLOURS '27 Ultimate Food Story Contest: Participants, Daily Submission Limits, Snapshots & Privacy-Conscious Analytics

CREATE TABLE IF NOT EXISTS contest_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_code text NOT NULL UNIQUE,
  mobile text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_contest_participants_code ON contest_participants (participant_code);

ALTER TABLE stories
  ADD COLUMN IF NOT EXISTS participant_id uuid REFERENCES contest_participants(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS participant_code text,
  ADD COLUMN IF NOT EXISTS contest_day date,
  ADD COLUMN IF NOT EXISTS raw_views int NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_stories_contest_day
  ON stories (contest_entry, contest_day, moderation_status);

CREATE INDEX IF NOT EXISTS idx_stories_participant
  ON stories (participant_id, contest_day);

-- Tracks successful daily contest submissions so deleting a story never restores the 3/day allowance
CREATE TABLE IF NOT EXISTS contest_submission_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id uuid NOT NULL REFERENCES contest_participants(id) ON DELETE CASCADE,
  contest_day date NOT NULL,
  story_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_contest_submission_log_day
  ON contest_submission_log (participant_id, contest_day);

-- Supports likes from both Google/website users (user:<uuid>) and mobile-registered contest participants (participant:<uuid>)
CREATE TABLE IF NOT EXISTS contest_likes (
  story_id text NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  actor_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (story_id, actor_key)
);

CREATE INDEX IF NOT EXISTS idx_contest_likes_story ON contest_likes (story_id);

CREATE TABLE IF NOT EXISTS contest_daily_snapshots (
  contest_date date NOT NULL,
  story_id text NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  participant_code text NOT NULL,
  valid_likes int NOT NULL DEFAULT 0,
  valid_views int NOT NULL DEFAULT 0,
  raw_views int NOT NULL DEFAULT 0,
  score int NOT NULL DEFAULT 0,
  rank int NOT NULL,
  snapshot_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (contest_date, story_id)
);

CREATE TABLE IF NOT EXISTS website_analytics_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL CHECK (
    event_type IN (
      'page_view',
      'click',
      'popup_impression',
      'popup_click',
      'lets_see_click',
      'story_visit',
      'registration_click',
      'registration_success',
      'story_submission'
    )
  ),
  page_path text NOT NULL DEFAULT '/',
  visitor_id_hash text NOT NULL,
  is_returning boolean NOT NULL DEFAULT false,
  event_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_analytics_event_date
  ON website_analytics_events (event_date, event_type);

CREATE INDEX IF NOT EXISTS idx_analytics_visitor_date
  ON website_analytics_events (visitor_id_hash, event_date);

ALTER TABLE photo_contest_winners
  ADD COLUMN IF NOT EXISTS participant_code text;
