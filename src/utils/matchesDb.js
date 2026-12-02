const CREATE_TABLE_SQL = `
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
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`;

export async function ensureMatchesTable(db) {
  await db.prepare(CREATE_TABLE_SQL).run();
}

export function mapMatchRow(row) {
  return {
    uid: row.uid,
    id: row.id || "",
    league: row.league || "",
    leagueLogo: row.league_logo || "",
    teamOne: row.team_one || "",
    teamOneLogo: row.team_one_logo || "",
    teamTwo: row.team_two || "",
    teamTwoLogo: row.team_two_logo || "",
    time: row.time || "",
    date: row.date || "",
    iframeUrl: row.iframe_url || "",
  };
}

export async function listMatches(db) {
  await ensureMatchesTable(db);
  const { results } = await db
    .prepare("SELECT uid, id, league, league_logo, team_one, team_one_logo, team_two, team_two_logo, time, date, iframe_url FROM matches ORDER BY uid DESC")
    .all();
  return (results || []).map(mapMatchRow);
}
