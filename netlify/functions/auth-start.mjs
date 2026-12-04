import {
  assertAuthenticationConfiguration,
  createOAuthState,
  getSiteOrigin,
  stateCookie,
} from "../lib/security.mjs";

function jsonResponse(status, message) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export default async function authStart(request) {
  if (request.method !== "GET") {
    return jsonResponse(405, "Método no permitido.");
  }

  try {
    const clientId = process.env.GITHUB_APP_CLIENT_ID?.trim();
    if (!clientId) throw new Error("Missing GITHUB_APP_CLIENT_ID configuration.");
    assertAuthenticationConfiguration();
    const siteOrigin = getSiteOrigin();
    const state = createOAuthState();
    const callback = `${siteOrigin}/.netlify/functions/auth-callback`;
    const authorizeUrl = new URL("https://github.com/login/oauth/authorize");
    authorizeUrl.searchParams.set("client_id", clientId);
    authorizeUrl.searchParams.set("redirect_uri", callback);
    authorizeUrl.searchParams.set("state", state);
    authorizeUrl.searchParams.set("allow_signup", "false");

    return new Response(null, {
      status: 302,
      headers: {
        "Cache-Control": "no-store",
        Location: authorizeUrl.toString(),
        "Set-Cookie": stateCookie(state),
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error(
      "GitHub OAuth start failed:",
      error instanceof Error ? error.message : "unknown error",
    );
    return jsonResponse(503, "El inicio de sesión aún no está configurado en Netlify.");
  }
}
