import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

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

function sessionEncryptionKey() {
  return createHash("sha256")
    .update("eventsmc-session-encryption-v1\0")
    .update(getSessionSecret())
    .digest();
}

function constantTimeEqual(left, right) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}

export function createSession(username, accessToken) {
  if (typeof accessToken !== "string" || !accessToken) {
    throw new Error("A GitHub user access token is required for an admin session.");
  }
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;
  const payload = Buffer.from(
    JSON.stringify({
      username,
      csrfToken: randomBytes(32).toString("base64url"),
      accessToken,
      expiresAt,
    }),
  );
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", sessionEncryptionKey(), iv);
  cipher.setAAD(Buffer.from(SESSION_COOKIE));
  const encrypted = Buffer.concat([cipher.update(payload), cipher.final()]);
  return [
    "v1",
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

export function readSession(request) {
  const token = cookieValue(request, SESSION_COOKIE);
  if (!token) return null;

  const [version, suppliedIv, suppliedTag, ciphertext, extra] = token.split(".");
  if (version !== "v1" || !suppliedIv || !suppliedTag || !ciphertext || extra !== undefined) {
    return null;
  }

  let session;
  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      sessionEncryptionKey(),
      Buffer.from(suppliedIv, "base64url"),
    );
    decipher.setAAD(Buffer.from(SESSION_COOKIE));
    decipher.setAuthTag(Buffer.from(suppliedTag, "base64url"));
    const payload = Buffer.concat([
      decipher.update(Buffer.from(ciphertext, "base64url")),
      decipher.final(),
    ]);
    session = JSON.parse(payload.toString("utf8"));
  } catch {
    return null;
  }
  if (
    typeof session.username !== "string" ||
    typeof session.csrfToken !== "string" ||
    typeof session.accessToken !== "string" ||
    !session.accessToken ||
    typeof session.expiresAt !== "number" ||
    session.expiresAt <= Math.floor(Date.now() / 1000) ||
    !getAllowedAdminUsers().has(session.username.toLowerCase())
  ) {
    return null;
  }
  return {
    username: session.username,
    csrfToken: session.csrfToken,
    accessToken: session.accessToken,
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
