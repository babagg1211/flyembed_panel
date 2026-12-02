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
    thumbnail_png TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`;

let schemaVerified = false;

export async function ensureMatchesTable(db) {
  if (schemaVerified) return;
  await db.prepare(CREATE_TABLE_SQL).run();
  const cols = await db.prepare("PRAGMA table_info(matches)").all();
  const hasThumb = (cols?.results || []).some((c) => c.name === "thumbnail_png");
  if (!hasThumb) {
    await db.prepare("ALTER TABLE matches ADD COLUMN thumbnail_png TEXT NOT NULL DEFAULT ''").run();
  }
  schemaVerified = true;
}

export function buildThumbnailUrl(id, hasThumb, origin = "", version = "") {
  if (!hasThumb || !id) return "";
  const path = `/flyembed/thumb/${encodeURIComponent(id)}.png`;
  const base = origin ? `${origin}${path}` : path;
  return version ? `${base}?v=${encodeURIComponent(version)}` : base;
}

export function mapMatchRow(row, origin = "") {
  const hasThumb = Boolean(row.has_thumb ?? (row.thumbnail_png && row.thumbnail_png.length > 0));
  return {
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
    thumbnail: buildThumbnailUrl(row.id, hasThumb, origin),
  };
}

export async function listMatches(db, origin = "") {
  await ensureMatchesTable(db);
  const { results } = await db
    .prepare(
      `SELECT id, league, league_logo, team_one, team_one_logo, team_two, team_two_logo, time, date, iframe_url,
              CASE WHEN length(thumbnail_png) > 0 THEN 1 ELSE 0 END AS has_thumb
       FROM matches
       ORDER BY uid DESC`
    )
    .all();
  return (results || []).map((row) => mapMatchRow(row, origin));
}
