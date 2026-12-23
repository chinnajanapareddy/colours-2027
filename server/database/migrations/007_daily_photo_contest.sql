-- Daily Photo Contest (12 AM - 11:59 PM IST) & anti-manipulation per-user likes
CREATE TABLE IF NOT EXISTS story_likes (
  story_id text NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (story_id, user_id)
);

CREATE TABLE IF NOT EXISTS photo_contest_config (
  id text PRIMARY KEY DEFAULT 'default',
  title text NOT NULL DEFAULT 'Daily Photo Contest',
  prize_1 text NOT NULL DEFAULT 'Admin configured',
  prize_2 text NOT NULL DEFAULT 'Admin configured',
  prize_3 text NOT NULL DEFAULT 'Admin configured',
  rules text NOT NULL DEFAULT 'One contest per calendar day (12:00 AM – 11:59 PM IST). One like per verified user per photo. All entries undergo suspicious-activity review before winners are finalized.',
  active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO photo_contest_config (id) VALUES ('default') ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS photo_contest_winners (
  contest_date date NOT NULL,
  rank int NOT NULL CHECK (rank IN (1, 2, 3)),
  story_id text,
  user_id uuid,
  author_name text NOT NULL,
  image_url text,
  caption text NOT NULL DEFAULT '',
  loves int NOT NULL DEFAULT 0,
  prize text NOT NULL DEFAULT 'Admin configured',
  verified_by uuid,
  verified_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (contest_date, rank)
);
