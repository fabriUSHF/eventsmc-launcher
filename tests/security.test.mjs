import assert from "node:assert/strict";
import test from "node:test";
import {
  SESSION_COOKIE,
  createSession,
  readSession,
  verifyCsrf,
  verifySameOrigin,
} from "../netlify/lib/security.mjs";

function withEnvironment(values, callback) {
  const previous = new Map();
  for (const [name, value] of Object.entries(values)) {
    previous.set(name, process.env[name]);
    process.env[name] = value;
  }
  try {
    callback();
  } finally {
    for (const [name, value] of previous) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
}

test("signed sessions are accepted only for currently allowlisted GitHub users", () => {
  withEnvironment(
    {
      SESSION_SECRET: "test-session-secret-with-at-least-32-bytes",
      ADMIN_GITHUB_USERS: "owner",
    },
    () => {
      const signed = createSession("Owner", "github-user-access-token");
      const request = new Request("https://events.netlify.app/", {
        headers: { Cookie: `${SESSION_COOKIE}=${signed}` },
      });
      assert.equal(readSession(request)?.username, "Owner");
      assert.equal(readSession(request)?.accessToken, "github-user-access-token");
      assert.ok(!signed.includes("github-user-access-token"));

      const modified = new Request("https://events.netlify.app/", {
        headers: { Cookie: `${SESSION_COOKIE}=${signed.slice(0, -1)}x` },
      });
      assert.equal(readSession(modified), null);

      process.env.ADMIN_GITHUB_USERS = "someone-else";
      assert.equal(readSession(request), null);
    },
  );
});

test("mutating requests require the exact site origin and CSRF token", () => {
  withEnvironment({ SITE_URL: "https://events.netlify.app" }, () => {
    const request = new Request("https://events.netlify.app/.netlify/functions/admin-api", {
      method: "POST",
      headers: {
        Origin: "https://events.netlify.app",
        "Sec-Fetch-Site": "same-origin",
        "X-CSRF-Token": "csrf-value",
      },
    });
    const session = { username: "owner", csrfToken: "csrf-value" };
    assert.equal(verifySameOrigin(request), true);
    assert.equal(verifyCsrf(request, session), true);
    assert.equal(verifyCsrf(request, { ...session, csrfToken: "other-token" }), false);

    const crossOriginRequest = new Request(request.url, {
      method: "POST",
      headers: { Origin: "https://attacker.example", "Sec-Fetch-Site": "cross-site" },
    });
    assert.equal(verifySameOrigin(crossOriginRequest), false);
  });
});
