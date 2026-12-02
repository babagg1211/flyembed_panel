import { buildLogoutCookie, isSecureRequest } from "../../../utils/auth.js";

export async function POST({ request }) {
  return new Response(JSON.stringify({ success: true }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Set-Cookie": buildLogoutCookie(isSecureRequest(request)),
    },
  });
}
