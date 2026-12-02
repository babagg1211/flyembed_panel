import { buildThumbnailUrl, ensureMatchesTable } from "../../utils/matchesDb.js";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

export async function POST({ request, locals }) {
  try {
    const db = locals?.runtime?.env?.DB;
    if (!db) {
      return json({ error: "D1 database binding (DB) not configured." }, 500);
    }
    await ensureMatchesTable(db);

    const body = await request.json();
    const id = String(body?.id || "").trim();
    const pngDataUrl = String(body?.pngDataUrl || "").trim();

    if (!id) {
      return json({ error: "Match id is required." }, 400);
    }
    if (!pngDataUrl.startsWith("data:image/png;base64,")) {
      return json({ error: "Valid PNG data URL is required." }, 400);
    }

    const base64 = pngDataUrl.slice("data:image/png;base64,".length);
    if (!base64 || base64.length > 1_500_000) {
      return json({ error: "Invalid or oversized PNG image." }, 400);
    }

    const result = await db
      .prepare("UPDATE matches SET thumbnail_png = ? WHERE uid = (SELECT uid FROM matches WHERE id = ? ORDER BY uid DESC LIMIT 1)")
      .bind(base64, id)
      .run();

    if (!result?.meta?.changes) {
      return json({ error: "Match not found." }, 404);
    }

    const origin = new URL(request.url).origin;
    return json({ thumbnail: buildThumbnailUrl(id, true, origin) }, 200);
  } catch (err) {
    return json({ error: err?.message || "Failed to save thumbnail." }, 500);
  }
}
