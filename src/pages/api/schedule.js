const SPORT_ENDPOINTS = {
  soccer: "https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard",
  nba: "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard",
  nhl: "https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/scoreboard",
  nfl: "https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard",
  cfb: "https://site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard",
};

export async function GET({ request }) {
  try {
    const reqUrl = new URL(request.url);
    const sport = (reqUrl.searchParams.get("sport") || "soccer").toLowerCase();
    const baseUrl = SPORT_ENDPOINTS[sport];

    if (!baseUrl) {
      return new Response(JSON.stringify({ error: "Unsupported sport/league." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const dates = (reqUrl.searchParams.get("dates") || "").replace(/[^0-9-]/g, "");
    const espnUrl = dates ? `${baseUrl}?dates=${dates}` : baseUrl;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);

    const res = await fetch(espnUrl, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "Mozilla/5.0",
      },
    });
    clearTimeout(timer);

    if (!res.ok) {
      return new Response(JSON.stringify({ error: `ESPN API error (${res.status})` }), {
        status: res.status,
        headers: { "Content-Type": "application/json" },
      });
    }

    const data = await res.json();
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err?.message || "Failed to fetch ESPN schedule." }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  }
}
