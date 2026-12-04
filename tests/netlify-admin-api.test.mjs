import assert from "node:assert/strict";
import { createVerify, generateKeyPairSync } from "node:crypto";
import test from "node:test";
import adminApi from "../netlify/functions/admin-api.mjs";
import { SESSION_COOKIE, createSession, readSession } from "../netlify/lib/security.mjs";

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

test("admin API rejects requests without an authorized session", async () => {
  const response = await adminApi(
    new Request("https://events.netlify.app/.netlify/functions/admin-api?action=session"),
  );
  assert.equal(response.status, 401);
});

test("admin API rejects cross-origin writes before contacting GitHub", async () => {
  const restore = setEnvironment({
    ADMIN_GITHUB_USERS: "owner",
    SESSION_SECRET: "test-session-secret-with-at-least-32-bytes",
  });
  try {
    const cookie = `${SESSION_COOKIE}=${createSession("owner")}`;
    const response = await adminApi(
      new Request("https://events.netlify.app/.netlify/functions/admin-api?action=events", {
        method: "POST",
        headers: {
          Cookie: cookie,
          "Content-Type": "application/json",
          "X-CSRF-Token": "token",
          Origin: "https://attacker.example",
        },
        body: JSON.stringify({ operation: "delete", eventId: "test" }),
      }),
    );
    assert.equal(response.status, 403);
  } finally {
    restore();
  }
});

test("authorized event writes commit JSON through a scoped GitHub App token", async () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });
  const restore = setEnvironment({
    ADMIN_GITHUB_USERS: "owner",
    SESSION_SECRET: "test-session-secret-with-at-least-32-bytes",
    SITE_URL: "https://events.netlify.app",
    GITHUB_APP_ID: "12345",
    GITHUB_APP_PRIVATE_KEY: privateKey,
    GITHUB_APP_INSTALLATION_ID: "67890",
    GITHUB_OWNER: "fabriUSHF",
    GITHUB_REPO: "eventsmc-launcher",
    GITHUB_BRANCH: "main",
  });
  const originalFetch = globalThis.fetch;
  let committedEvents = null;
  let apiCalls = 0;
  let appJwt = "";
  globalThis.fetch = async (input, init = {}) => {
    apiCalls += 1;
    const url = String(input);
    if (url.includes("/app/installations/67890/access_tokens")) {
      appJwt = init.headers.Authorization.replace("Bearer ", "");
      return Response.json({ token: "short-lived-installation-token" });
    }
    if (url.includes("/contents/public/data/events.json") && init.method !== "PUT") {
      return Response.json({
        type: "file",
        sha: "original-sha",
        content: Buffer.from("[]\n").toString("base64"),
      });
    }
    if (url.includes("/contents/public/data/events.json") && init.method === "PUT") {
      const requestBody = JSON.parse(String(init.body));
      committedEvents = JSON.parse(
        Buffer.from(requestBody.content, "base64").toString("utf8"),
      );
      return Response.json({ content: { sha: "updated-sha" } });
    }
    throw new Error(`Unexpected mocked GitHub request: ${url}`);
  };

  try {
    const cookie = `${SESSION_COOKIE}=${createSession("owner")}`;
    const session = readSession(
      new Request("https://events.netlify.app/", { headers: { Cookie: cookie } }),
    );
    assert.ok(session);
    const response = await adminApi(
      new Request("https://events.netlify.app/.netlify/functions/admin-api?action=events", {
        method: "POST",
        headers: {
          Cookie: cookie,
          Origin: "https://events.netlify.app",
          "Sec-Fetch-Site": "same-origin",
          "X-CSRF-Token": session.csrfToken,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          operation: "create",
          event: {
            title: "Evento de prueba",
            description: "Descripción con texto suficiente.",
            date: "2026-12-10",
            category: "comunidad",
            launcherCode: "",
            imageUrl: "https://example.com/event.jpg",
          },
        }),
      }),
    );
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.eventId, "evento-de-prueba");
    assert.equal(committedEvents[0].imageUrl, "https://example.com/event.jpg");
    assert.equal(apiCalls, 3);
    const [header, payload, signature] = appJwt.split(".");
    const verifier = createVerify("RSA-SHA256");
    verifier.update(`${header}.${payload}`);
    verifier.end();
    assert.equal(verifier.verify(publicKey, signature, "base64url"), true);
    assert.equal(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")).iss, "12345");
  } finally {
    globalThis.fetch = originalFetch;
    restore();
  }
});
