export async function GET({ request }) {
  try {
    const reqUrl = new URL(request.url);
    const targetUrl = (reqUrl.searchParams.get("url") || "").trim();
    if (!targetUrl || (!targetUrl.startsWith("https://") && !targetUrl.startsWith("http://"))) {
      return new Response("Invalid logo URL", { status: 400 });
    }

    const res = await fetch(targetUrl, {
      headers: {
        Accept: "image/*,*/*;q=0.8",
        "User-Agent": "Mozilla/5.0",
      },
    });

    if (!res.ok) {
      return new Response("Upstream image fetch failed", { status: res.status });
    }

    const contentType = res.headers.get("content-type") || "image/png";
    const bytes = await res.arrayBuffer();

    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch {
    return new Response("Failed to proxy logo", { status: 502 });
  }
}
