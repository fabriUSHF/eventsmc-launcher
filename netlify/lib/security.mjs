import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "__Host-eventsmc_session";
export const STATE_COOKIE = "__Host-eventsmc_oauth_state";
export const SESSION_MAX_AGE = 8 * 60 * 60;

function requiredEnvironment(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing ${name} configuration.`);
  return value;
}

export function getSiteOrigin() {
  const url = new URL(requiredEnvironment("SITE_URL"));
  if (url.protocol !== "https:" || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("SITE_URL must be an HTTPS origin without a path.");
  }
  return url.origin;
}

export function getAllowedAdminUsers() {
  const users = requiredEnvironment("ADMIN_GITHUB_USERS")
    .split(",")
    .map((user) => user.trim().toLowerCase())
    .filter(Boolean);
  if (
    users.length === 0 ||
    users.some((user) => !/^[a-z0-9](?:[a-z0-9-]{0,37})$/.test(user))
  ) {
    throw new Error("ADMIN_GITHUB_USERS must contain valid GitHub usernames.");
  }
  return new Set(users);
}

function getSessionSecret() {
  const secret = requiredEnvironment("SESSION_SECRET");
  if (Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error("SESSION_SECRET must contain at least 32 bytes.");
  }
  return secret;
}

export function assertAuthenticationConfiguration() {
  getSessionSecret();
  getAllowedAdminUsers();
  getSiteOrigin();
}

function cookieValue(request, name) {
  const cookieHeader = request.headers.get("cookie") ?? "";
  const cookie = cookieHeader
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${name}=`));
  return cookie?.slice(name.length + 1) ?? "";
}

function signature(value) {
  return createHmac("sha256", getSessionSecret()).update(value).digest("base64url");
}

function constantTimeEqual(left, right) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}

export function createSession(username) {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;
  const payload = Buffer.from(
    JSON.stringify({
      username,
      csrfToken: randomBytes(32).toString("base64url"),
      expiresAt,
    }),
  ).toString("base64url");
  return `${payload}.${signature(payload)}`;
}

export function readSession(request) {
  const token = cookieValue(request, SESSION_COOKIE);
  if (!token) return null;

  const [payload, suppliedSignature, extra] = token.split(".");
  if (!payload || !suppliedSignature || extra !== undefined) return null;
  if (!constantTimeEqual(signature(payload), suppliedSignature)) return null;

  let session;
  try {
    session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (
    typeof session.username !== "string" ||
    typeof session.csrfToken !== "string" ||
    typeof session.expiresAt !== "number" ||
    session.expiresAt <= Math.floor(Date.now() / 1000) ||
    !getAllowedAdminUsers().has(session.username.toLowerCase())
  ) {
    return null;
  }
  return {
    username: session.username,
    csrfToken: session.csrfToken,
  };
}

export function verifySameOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    if (new URL(origin).origin !== getSiteOrigin()) return false;
  } catch {
    return false;
  }
  const fetchSite = request.headers.get("sec-fetch-site");
  return !fetchSite || fetchSite === "same-origin";
}

export function verifyCsrf(request, session) {
  const supplied = request.headers.get("x-csrf-token") ?? "";
  return (
    supplied.length > 0 &&
    constantTimeEqual(session.csrfToken, supplied)
  );
}

export function sessionCookie(value) {
  return `${SESSION_COOKIE}=${value}; Path=/; Max-Age=${SESSION_MAX_AGE}; Secure; HttpOnly; SameSite=Lax`;
}

export function clearSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax`;
}

export function createOAuthState() {
  return randomBytes(32).toString("base64url");
}

export function stateCookie(state) {
  return `${STATE_COOKIE}=${state}; Path=/; Max-Age=600; Secure; HttpOnly; SameSite=Lax`;
}

export function clearStateCookie() {
  return `${STATE_COOKIE}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax`;
}

export function readOAuthState(request) {
  return cookieValue(request, STATE_COOKIE);
}

export function safeEqual(left, right) {
  return Boolean(left && right && constantTimeEqual(left, right));
}
