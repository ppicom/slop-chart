CREATE TABLE profiles (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  avatar text NOT NULL
);

CREATE TABLE teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 48),
  owner_id text NOT NULL REFERENCES "user"(id),
  time_zone text NOT NULL,
  cadence text NOT NULL CHECK (cadence IN ('weekly', 'monthly', 'custom')),
  days integer NOT NULL CHECK (days BETWEEN 1 AND 365),
  top_count integer NOT NULL CHECK (top_count BETWEEN 1 AND 100),
  penance text NOT NULL CHECK (char_length(penance) BETWEEN 1 AND 120),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE members (
  team_id uuid NOT NULL REFERENCES teams ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES "user"(id),
  joined_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (team_id, user_id)
);
CREATE INDEX members_user ON members (user_id, joined_at);

-- An owner must still belong to their team when the transaction commits.
ALTER TABLE teams ADD CONSTRAINT owner_is_member
  FOREIGN KEY (id, owner_id) REFERENCES members (team_id, user_id)
  DEFERRABLE INITIALLY DEFERRED;

CREATE TABLE invites (
  token_hash text PRIMARY KEY,
  team_id uuid NOT NULL,
  created_by text NOT NULL,
  expires_at timestamptz NOT NULL,
  FOREIGN KEY (team_id, created_by) REFERENCES members (team_id, user_id) ON DELETE CASCADE
);
CREATE INDEX invites_team ON invites (team_id);

-- Round rules and final standings survive team edits, departures, and profile changes.
CREATE TABLE rounds (
  team_id uuid NOT NULL REFERENCES teams ON DELETE CASCADE,
  number integer NOT NULL CHECK (number > 0),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  cadence text NOT NULL CHECK (cadence IN ('weekly', 'monthly', 'custom')),
  days integer NOT NULL,
  top_count integer NOT NULL,
  penance text NOT NULL,
  standings jsonb,
  plan jsonb,
  settled_at timestamptz,
  PRIMARY KEY (team_id, number),
  CHECK (ends_at >= starts_at)
);
CREATE UNIQUE INDEX one_open_round ON rounds (team_id) WHERE standings IS NULL;
CREATE INDEX outstanding_treats ON rounds (team_id, number DESC)
  WHERE standings IS NOT NULL AND settled_at IS NULL;

CREATE TABLE flags (
  team_id uuid NOT NULL,
  id uuid NOT NULL,
  round_number integer NOT NULL,
  sender_id text NOT NULL REFERENCES "user"(id),
  target_id text NOT NULL REFERENCES "user"(id),
  category text NOT NULL,
  note text NOT NULL CHECK (char_length(note) <= 240),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (team_id, id),
  FOREIGN KEY (team_id, round_number) REFERENCES rounds ON DELETE CASCADE,
  CHECK (sender_id <> target_id)
);
CREATE INDEX flags_round ON flags (team_id, round_number, target_id);
CREATE INDEX flags_recent ON flags (team_id, created_at DESC, id DESC);
