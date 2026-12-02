import {
  buildSessionCookie,
  constantTimeEqual,
  getAuthConfig,
  isSecureRequest,
  signSessionToken,
} from "../../../utils/auth.js";

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

export async function POST({ request, locals }) {
  try {
    const authConfig = getAuthConfig(locals);
    if (!authConfig.configured) {
      return json(
        {
          error: "ADMIN_USERNAME and ADMIN_PASSWORD environment variables are not configured.",
        },
        503
      );
    }

    const body = await request.json().catch(() => null);
    const username = String(body?.username || "").trim();
    const password = String(body?.password || "");

    if (!username || !password) {
      return json({ error: "Username and password are required." }, 400);
    }

    const [userOk, passOk] = await Promise.all([
      constantTimeEqual(username, authConfig.username),
      constantTimeEqual(password, authConfig.password),
    ]);

    if (!userOk || !passOk) {
      return json({ error: "Invalid username or password." }, 401);
    }

    const token = await signSessionToken(authConfig.username, authConfig);
    const cookieHeader = buildSessionCookie(token, isSecureRequest(request));

    return json(
      { success: true, username: authConfig.username },
      200,
      { "Set-Cookie": cookieHeader }
    );
  } catch (err) {
    return json({ error: err?.message || "Login failed." }, 500);
  }
}
