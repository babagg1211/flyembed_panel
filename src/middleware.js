import { getAuthenticatedUser } from "./utils/auth.js";

function isPublicStaticAsset(pathname) {
  return (
    pathname.startsWith("/_astro/") ||
    pathname === "/favicon.ico" ||
    pathname === "/favicon.svg" ||
    pathname === "/robots.txt"
  );
}

function isPublicRoute(pathname, method) {
  if (isPublicStaticAsset(pathname)) return true;
  if (pathname === "/login" || pathname === "/login/") return true;
  if (pathname === "/api/auth/login" || pathname === "/api/auth/logout") return true;

  const upperMethod = (method || "GET").toUpperCase();
  const isReadMethod = upperMethod === "GET" || upperMethod === "HEAD" || upperMethod === "OPTIONS";
  if (isReadMethod && (pathname === "/flyembed/matches" || pathname.startsWith("/flyembed/thumb/"))) {
    return true;
  }

  return false;
}

export async function onRequest(context, next) {
  const { request, locals, url } = context;
  const pathname = url.pathname;

  if (isPublicStaticAsset(pathname)) {
    return next();
  }

  const authUser = await getAuthenticatedUser(request, locals);
  if (authUser) {
    locals.authUser = authUser;
  }

  if (isPublicRoute(pathname, request.method)) {
    return next();
  }

  if (!authUser) {
    if (pathname.startsWith("/api/") || pathname.startsWith("/flyembed/")) {
      return new Response(JSON.stringify({ error: "Unauthorized. Please login first." }), {
        status: 401,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        },
      });
    }

    const loginUrl = new URL("/login", url.origin);
    return new Response(null, {
      status: 302,
      headers: {
        Location: loginUrl.toString(),
        "Cache-Control": "no-store",
      },
    });
  }

  const response = await next();
  if (pathname === "/") {
    const headers = new Headers(response.headers);
    headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }

  return response;
}
