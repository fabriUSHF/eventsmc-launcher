import {
  clearSessionCookie,
  clearStateCookie,
  createSession,
  getAllowedAdminUsers,
  getSiteOrigin,
  readOAuthState,
  safeEqual,
  sessionCookie,
} from "../lib/security.mjs";

function redirectToAdmin(result, cookies = []) {
  let origin;
  try {
    origin = getSiteOrigin();
  } catch {
    return new Response("El panel aún no está configurado.", {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
  const headers = new Headers({
    "Cache-Control": "no-store",
    Location: `${origin}/admin.html${result ? `?auth=${result}` : ""}`,
    "X-Content-Type-Options": "nosniff",
  });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 303, headers });
}

export default async function authCallback(request) {
  if (request.method !== "GET") {
    return new Response("Método no permitido.", {
      status: 405,
      headers: { Allow: "GET", "Cache-Control": "no-store" },
    });
  }

  const url = new URL(request.url);
  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  const savedState = readOAuthState(request);
  const clearedState = clearStateCookie();

  if (!code || !state || !savedState || !safeEqual(state, savedState)) {
    return redirectToAdmin("failed", [clearedState, clearSessionCookie()]);
  }

  try {
    const clientId = process.env.GITHUB_APP_CLIENT_ID?.trim();
    const clientSecret = process.env.GITHUB_APP_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) {
      throw new Error("Missing GitHub App OAuth configuration.");
    }

    const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: `${getSiteOrigin()}/.netlify/functions/auth-callback`,
      }),
    });
    if (!tokenResponse.ok) throw new Error("GitHub OAuth token exchange failed.");
    const tokenData = await tokenResponse.json();
    if (typeof tokenData.access_token !== "string") {
      throw new Error("GitHub did not return an OAuth token.");
    }

    const userResponse = await fetch("https://api.github.com/user", {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${tokenData.access_token}`,
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });
    if (!userResponse.ok) throw new Error("GitHub user lookup failed.");
    const user = await userResponse.json();
    if (typeof user.login !== "string") throw new Error("GitHub returned an invalid user.");

    if (!getAllowedAdminUsers().has(user.login.toLowerCase())) {
      return redirectToAdmin("denied", [clearedState, clearSessionCookie()]);
    }

    return redirectToAdmin("", [
      clearedState,
      sessionCookie(createSession(user.login, tokenData.access_token)),
    ]);
  } catch (error) {
    console.error(
      "GitHub OAuth callback failed:",
      error instanceof Error ? error.message : "unknown error",
    );
    return redirectToAdmin("failed", [clearedState, clearSessionCookie()]);
  }
}
