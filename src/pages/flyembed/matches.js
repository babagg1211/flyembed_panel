import { ensureMatchesTable, listMatches, mapMatchRow } from "../../utils/matchesDb.js";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

function normalizePayload(body) {
  return {
    id: String(body?.id || "").trim(),
    league: String(body?.league || "").trim(),
    leagueLogo: String(body?.leagueLogo || "").trim(),
    teamOne: String(body?.teamOne || "").trim(),
    teamOneLogo: String(body?.teamOneLogo || "").trim(),
    teamTwo: String(body?.teamTwo || "").trim(),
    teamTwoLogo: String(body?.teamTwoLogo || "").trim(),
    time: String(body?.time || "").trim(),
    date: String(body?.date || "").trim(),
    iframeUrl: String(body?.iframeUrl || "").trim(),
  };
}

function getMissingFieldsError(payload) {
  if (!payload.id || !payload.league || !payload.teamOne || !payload.teamTwo || !payload.time || !payload.date) {
    return "Match ID, Team 1, Team 2, League, Date, and Time are required.";
  }
  return null;
}

const INSERT_SQL = `
  INSERT INTO matches (id, league, league_logo, team_one, team_one_logo, team_two, team_two_logo, time, date, iframe_url)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`;

function bindInsert(stmt, payload) {
  return stmt.bind(
    payload.id,
    payload.league,
    payload.leagueLogo,
    payload.teamOne,
    payload.teamOneLogo,
    payload.teamTwo,
    payload.teamTwoLogo,
    payload.time,
    payload.date,
    payload.iframeUrl
  );
}

export async function GET({ request, locals }) {
  try {
    const db = locals?.runtime?.env?.DB;
    if (!db) {
      return json({ error: "D1 database binding (DB) not configured." }, 500);
    }
    const origin = new URL(request.url).origin;
    const matches = await listMatches(db, origin);
    return json({ matches }, 200);
  } catch (err) {
    return json({ error: err?.message || "Failed to fetch matches." }, 500);
  }
}

export async function POST({ request, locals }) {
  try {
    const db = locals?.runtime?.env?.DB;
    if (!db) {
      return json({ error: "D1 database binding (DB) not configured." }, 500);
    }
    await ensureMatchesTable(db);

    const origin = new URL(request.url).origin;
    const body = await request.json();

    if (Array.isArray(body?.matches)) {
      const existingRows = await db.prepare("SELECT id FROM matches").all();
      const existingIds = new Set((existingRows?.results || []).map((r) => String(r.id)));
      const toInsert = [];

      for (const item of body.matches) {
        const payload = normalizePayload(item);
        if (getMissingFieldsError(payload)) continue;
        if (existingIds.has(payload.id)) continue;
        existingIds.add(payload.id);
        toInsert.push(payload);
      }

      if (toInsert.length > 0) {
        const stmt = db.prepare(INSERT_SQL);
        const chunkSize = 50;
        for (let i = 0; i < toInsert.length; i += chunkSize) {
          const chunk = toInsert.slice(i, i + chunkSize).map((p) => bindInsert(stmt, p));
          await db.batch(chunk);
        }
      }

      const matches = await listMatches(db, origin);
      return json(
        {
          added: toInsert.length,
          skipped: body.matches.length - toInsert.length,
          matches,
        },
        201
      );
    }

    const payload = normalizePayload(body);
    const validationError = getMissingFieldsError(payload);
    if (validationError) {
      return json({ error: validationError }, 400);
    }

    const inserted = await db
      .prepare(
        `${INSERT_SQL}
         RETURNING id, league, league_logo, team_one, team_one_logo, team_two, team_two_logo, time, date, iframe_url,
                   CASE WHEN length(thumbnail_png) > 0 THEN 1 ELSE 0 END AS has_thumb`
      )
      .bind(
        payload.id,
        payload.league,
        payload.leagueLogo,
        payload.teamOne,
        payload.teamOneLogo,
        payload.teamTwo,
        payload.teamTwoLogo,
        payload.time,
        payload.date,
        payload.iframeUrl
      )
      .first();

    return json({ match: mapMatchRow(inserted, origin) }, 201);
  } catch (err) {
    return json({ error: err?.message || "Failed to create match." }, 500);
  }
}

export async function PUT({ request, locals }) {
  try {
    const db = locals?.runtime?.env?.DB;
    if (!db) {
      return json({ error: "D1 database binding (DB) not configured." }, 500);
    }
    await ensureMatchesTable(db);

    const origin = new URL(request.url).origin;
    const body = await request.json();
    const targetId = String(body?.targetId || body?.id || "").trim();
    if (!targetId) {
      return json({ error: "Match id is required." }, 400);
    }

    const payload = normalizePayload(body);
    const validationError = getMissingFieldsError(payload);
    if (validationError) {
      return json({ error: validationError }, 400);
    }

    const updated = await db
      .prepare(
        `UPDATE matches
         SET id = ?, league = ?, league_logo = ?, team_one = ?, team_one_logo = ?, team_two = ?, team_two_logo = ?, time = ?, date = ?, iframe_url = ?
         WHERE uid = (SELECT uid FROM matches WHERE id = ? ORDER BY uid DESC LIMIT 1)
         RETURNING id, league, league_logo, team_one, team_one_logo, team_two, team_two_logo, time, date, iframe_url,
                   CASE WHEN length(thumbnail_png) > 0 THEN 1 ELSE 0 END AS has_thumb`
      )
      .bind(
        payload.id,
        payload.league,
        payload.leagueLogo,
        payload.teamOne,
        payload.teamOneLogo,
        payload.teamTwo,
        payload.teamTwoLogo,
        payload.time,
        payload.date,
        payload.iframeUrl,
        targetId
      )
      .first();

    if (!updated) {
      return json({ error: "Match not found." }, 404);
    }

    return json({ match: mapMatchRow(updated, origin) }, 200);
  } catch (err) {
    return json({ error: err?.message || "Failed to update match." }, 500);
  }
}

export async function DELETE({ request, locals }) {
  try {
    const db = locals?.runtime?.env?.DB;
    if (!db) {
      return json({ error: "D1 database binding (DB) not configured." }, 500);
    }
    await ensureMatchesTable(db);

    const url = new URL(request.url);
    if (url.searchParams.get("all") === "true") {
      await db.prepare("DELETE FROM matches").run();
      return json({ success: true, deletedAll: true }, 200);
    }

    let id = String(url.searchParams.get("id") || "").trim();
    if (!id) {
      try {
        const body = await request.json();
        id = String(body?.id || "").trim();
      } catch {
        id = "";
      }
    }

    if (!id) {
      return json({ error: "Match id is required." }, 400);
    }

    const result = await db
      .prepare("DELETE FROM matches WHERE uid = (SELECT uid FROM matches WHERE id = ? ORDER BY uid DESC LIMIT 1)")
      .bind(id)
      .run();

    if (!result?.meta?.changes) {
      return json({ error: "Match not found." }, 404);
    }

    return json({ success: true, id }, 200);
  } catch (err) {
    return json({ error: err?.message || "Failed to delete match." }, 500);
  }
}
