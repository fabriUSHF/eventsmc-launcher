import test from "node:test";
import assert from "node:assert/strict";
import {
  ADMIN_REQUEST_MARKER,
  makeAdminIssueUrl,
  parseAdminRequest,
} from "./admin-request.mjs";

function issueBody(request) {
  return `${ADMIN_REQUEST_MARKER}\n\`\`\`json\n${JSON.stringify(request)}\n\`\`\``;
}

test("parses a generated event creation request", () => {
  const request = {
    operation: "create",
    eventId: "",
    event: {
      title: "Evento de prueba",
      description: "Una descripción válida para el evento.",
      date: "2030-01-02",
      category: "comunidad",
      launcherCode: "",
      imageUrl: "https://example.com/event.png",
    },
  };
  assert.deepEqual(parseAdminRequest(issueBody(request)), request);
});

test("encodes the request into a GitHub issue URL that the workflow can parse", () => {
  const request = {
    operation: "delete",
    eventId: "evento-uno",
    event: {},
  };
  const url = new URL(makeAdminIssueUrl("EventsMC: eliminar evento-uno", request));
  assert.equal(url.origin, "https://github.com");
  assert.equal(url.pathname, "/fabriUSHF/eventsmc-launcher/issues/new");
  assert.deepEqual(parseAdminRequest(url.searchParams.get("body")), request);
});

test("rejects issues that did not come from the EventsMC panel", () => {
  assert.throws(() => parseAdminRequest("solicitud cualquiera"), /no fue creada desde el panel/);
});

test("rejects malformed or non-object request JSON", () => {
  assert.throws(
    () => parseAdminRequest(`${ADMIN_REQUEST_MARKER}\n\`\`\`json\n{\n\`\`\``),
    /formato válido/,
  );
  assert.throws(
    () => parseAdminRequest(`${ADMIN_REQUEST_MARKER}\n\`\`\`json\n[]\n\`\`\``),
    /formato esperado/,
  );
});
