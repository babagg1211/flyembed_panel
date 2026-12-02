CREATE TABLE IF NOT EXISTS matches (
  uid INTEGER PRIMARY KEY,
  id TEXT NOT NULL,
  league TEXT NOT NULL,
  league_logo TEXT NOT NULL DEFAULT '',
  team_one TEXT NOT NULL,
  team_one_logo TEXT NOT NULL DEFAULT '',
  team_two TEXT NOT NULL,
  team_two_logo TEXT NOT NULL DEFAULT '',
  time TEXT NOT NULL,
  date TEXT NOT NULL,
  iframe_url TEXT NOT NULL DEFAULT '',
  thumbnail_png TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
