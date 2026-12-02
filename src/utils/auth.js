export const SESSION_COOKIE_NAME = "flyembed_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; 

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function readEnvValue(locals, key) {
  const runtimeVal = locals?.runtime?.env?.[key];
  if (typeof runtimeVal === "string" && runtimeVal.trim().length > 0) {
    return runtimeVal.trim();
  }
  const viteVal = import.meta.env?.[key];
  if (typeof viteVal === "string" && viteVal.trim().length > 0) {
    return viteVal.trim();
  }
  if (typeof process !== "undefined" && typeof process.env?.[key] === "string" && process.env[key].trim().length > 0) {
    return process.env[key].trim();
  }
  return "";
}

export function getAuthConfig(locals) {
  const username = readEnvValue(locals, "ADMIN_USERNAME");
  const password = readEnvValue(locals, "ADMIN_PASSWORD");
  const explicitSecret = readEnvValue(locals, "AUTH_SECRET");
  const configured = Boolean(username && password);
  const signingSecret = configured ? explicitSecret || `${username}:${password}:flyembed-admin-session-v1` : "";

  return {
    username,
    password,
    signingSecret,
    configured,
  };
}

function toBase64Url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function constantTimeEqual(a, b) {
  const digestA = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(String(a ?? ""))));
  const digestB = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(String(b ?? ""))));
  let diff = 0;
  for (let i = 0; i < digestA.length; i += 1) {
    diff |= digestA[i] ^ digestB[i];
  }
  return diff === 0;
}

async function importHmacKey(secret) {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function signSessionToken(username, authConfig) {
  if (!authConfig?.configured || !authConfig.signingSecret) {
    throw new Error("Admin credentials are not configured in environment variables.");
  }
  const payload = {
    u: username,
    exp: Date.now() + SESSION_TTL_SECONDS * 1000,
  };
  const payloadB64 = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(authConfig.signingSecret);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payloadB64)));
  const sigB64 = toBase64Url(signature);
  return `${payloadB64}.${sigB64}`;
}

export async function verifySessionToken(token, authConfig) {
  if (!token || !authConfig?.configured || !authConfig.signingSecret) {
    return null;
  }
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return null;

  const payloadB64 = token.slice(0, dotIdx);
  const sigB64 = token.slice(dotIdx + 1);
  if (!payloadB64 || !sigB64) return null;

  try {
    const key = await importHmacKey(authConfig.signingSecret);
    const sigBytes = fromBase64Url(sigB64);
    const validSig = await crypto.subtle.verify("HMAC", key, sigBytes, encoder.encode(payloadB64));
    if (!validSig) return null;

    const payload = JSON.parse(decoder.decode(fromBase64Url(payloadB64)));
    if (!payload || typeof payload.exp !== "number" || payload.exp <= Date.now()) {
      return null;
    }

    const userMatches = await constantTimeEqual(payload.u || "", authConfig.username);
    return userMatches ? authConfig.username : null;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

export async function getAuthenticatedUser(request, locals) {
  const authConfig = getAuthConfig(locals);
  if (!authConfig.configured) return null;
  const cookies = parseCookies(request.headers.get("cookie") || "");
  const token = cookies[SESSION_COOKIE_NAME];
  return verifySessionToken(token, authConfig);
}

export function isSecureRequest(request) {
  try {
    const url = new URL(request.url);
    return url.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  } catch {
    return false;
  }
}

export function buildSessionCookie(token, isHttps) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    `Max-Age=${SESSION_TTL_SECONDS}`,
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (isHttps) parts.push("Secure");
  return parts.join("; ");
}

export function buildLogoutCookie(isHttps) {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "Max-Age=0",
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (isHttps) parts.push("Secure");
  return parts.join("; ");
}
