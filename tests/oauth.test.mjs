import assert from "node:assert/strict";
import test from "node:test";
import authCallback from "../netlify/functions/auth-callback.mjs";
import authStart from "../netlify/functions/auth-start.mjs";
import {
  SESSION_COOKIE,
  STATE_COOKIE,
  readSession,
} from "../netlify/lib/security.mjs";

function setEnvironment(values) {
  const previous = new Map();
  for (const [name, value] of Object.entries(values)) {
    previous.set(name, process.env[name]);
    process.env[name] = value;
  }
  return () => {
    for (const [name, value] of previous) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  };
}

const authEnvironment = {
  SITE_URL: "https://events.netlify.app",
  ADMIN_GITHUB_USERS: "owner",
  SESSION_SECRET: "test-session-secret-with-at-least-32-bytes",
  GITHUB_APP_CLIENT_ID: "github-app-client-id",
  GITHUB_APP_CLIENT_SECRET: "github-app-client-secret",
};

test("OAuth start sets a secure state cookie and sends the browser to GitHub", async () => {
  const restore = setEnvironment(authEnvironment);
  try {
    const response = await authStart(
      new Request("https://events.netlify.app/.netlify/functions/auth-start"),
    );
    assert.equal(response.status, 302);
    const authorize = new URL(response.headers.get("location"));
    assert.equal(authorize.origin, "https://github.com");
    assert.equal(authorize.searchParams.get("client_id"), "github-app-client-id");
    assert.equal(
      authorize.searchParams.get("redirect_uri"),
      "https://events.netlify.app/.netlify/functions/auth-callback",
    );
    assert.ok(response.headers.get("set-cookie").includes(`${STATE_COOKIE}=`));
    assert.ok(response.headers.get("set-cookie").includes("HttpOnly"));
    assert.ok(response.headers.get("set-cookie").includes("Secure"));
  } finally {
    restore();
  }
});

test("OAuth callback creates a session only for an allowlisted GitHub account", async () => {
  const restore = setEnvironment(authEnvironment);
  const originalFetch = globalThis.fetch;
  const state = "one-time-state-value";
  let tokenExchangeBody = null;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url === "https://github.com/login/oauth/access_token") {
      tokenExchangeBody = JSON.parse(String(init.body));
      return Response.json({ access_token: "temporary-oauth-token" });
    }
    if (url === "https://api.github.com/user") {
      assert.equal(init.headers.Authorization, "Bearer temporary-oauth-token");
      return Response.json({ login: "Owner" });
    }
    throw new Error(`Unexpected mocked OAuth request: ${url}`);
  };

  try {
    const response = await authCallback(
      new Request(
        `https://events.netlify.app/.netlify/functions/auth-callback?code=one-time-code&state=${state}`,
        { headers: { Cookie: `${STATE_COOKIE}=${state}` } },
      ),
    );
    assert.equal(response.status, 303);
    assert.equal(response.headers.get("location"), "https://events.netlify.app/admin.html");
    assert.equal(
      tokenExchangeBody.redirect_uri,
      "https://events.netlify.app/.netlify/functions/auth-callback",
    );
    const cookies = response.headers.getSetCookie();
    const sessionCookie = cookies.find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`));
    assert.ok(sessionCookie);
    assert.ok(sessionCookie.includes("HttpOnly"));
    assert.ok(sessionCookie.includes("Secure"));
    assert.ok(!sessionCookie.includes("temporary-oauth-token"));
    const sessionRequest = new Request("https://events.netlify.app/", {
      headers: { Cookie: sessionCookie.split(";")[0] },
    });
    assert.equal(readSession(sessionRequest)?.username, "Owner");
    assert.equal(readSession(sessionRequest)?.accessToken, "temporary-oauth-token");
  } finally {
    globalThis.fetch = originalFetch;
    restore();
  }
});

test("OAuth callback denies accounts outside the admin allowlist", async () => {
  const restore = setEnvironment(authEnvironment);
  const originalFetch = globalThis.fetch;
  const state = "another-one-time-state";
  globalThis.fetch = async (input) => {
    if (String(input) === "https://github.com/login/oauth/access_token") {
      return Response.json({ access_token: "temporary-oauth-token" });
    }
    if (String(input) === "https://api.github.com/user") {
      return Response.json({ login: "not-an-admin" });
    }
    throw new Error(`Unexpected mocked OAuth request: ${String(input)}`);
  };
  try {
    const response = await authCallback(
      new Request(
        `https://events.netlify.app/.netlify/functions/auth-callback?code=code&state=${state}`,
        { headers: { Cookie: `${STATE_COOKIE}=${state}` } },
      ),
    );
    assert.equal(response.status, 303);
    assert.equal(
      response.headers.get("location"),
      "https://events.netlify.app/admin.html?auth=denied",
    );
    assert.ok(
      response.headers.getSetCookie().some((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`)),
    );
  } finally {
    globalThis.fetch = originalFetch;
    restore();
  }
});
