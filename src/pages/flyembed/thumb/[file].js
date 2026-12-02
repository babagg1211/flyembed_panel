import { ensureMatchesTable } from "../../../utils/matchesDb.js";

export async function GET({ params, locals }) {
  try {
    const db = locals?.runtime?.env?.DB;
    if (!db) {
      return new Response("D1 database binding (DB) not configured.", { status: 500 });
    }
    await ensureMatchesTable(db);

    const rawFile = String(params?.file || "");
    const id = decodeURIComponent(rawFile).replace(/\.png$/i, "").trim();
    if (!id) {
      return new Response("Not found", { status: 404 });
    }

    const row = await db
      .prepare("SELECT thumbnail_png FROM matches WHERE id = ? ORDER BY uid DESC LIMIT 1")
      .bind(id)
      .first();

    const base64 = row?.thumbnail_png;
    if (!base64) {
      return new Response("Thumbnail not found", { status: 404 });
    }

    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch {
    return new Response("Failed to load thumbnail", { status: 500 });
  }
}
