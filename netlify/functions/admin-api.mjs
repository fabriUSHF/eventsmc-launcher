import {
  applyEventOperation,
  EventInputError,
  validateStoredEvents,
} from "../../shared/events.mjs";
import {
  clearSessionCookie,
  readSession,
  verifyCsrf,
  verifySameOrigin,
} from "../lib/security.mjs";
import {
  GitHubApiError,
  readEventFile,
  writeEventFile,
} from "../lib/github.mjs";

class RequestInputError extends Error {
  constructor(message) {
    super(message);
    this.name = "RequestInputError";
  }
}

function jsonResponse(status, body, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders,
    },
  });
}

function apiError(error) {
  if (error instanceof EventInputError || error instanceof RequestInputError) {
    return jsonResponse(400, { error: error.message });
  }
  if (error instanceof GitHubApiError) {
    if (error.status === 401) {
      return jsonResponse(
        401,
        { error: "La autorización de GitHub expiró. Inicia sesión otra vez." },
        { "Set-Cookie": clearSessionCookie() },
      );
    }
    if (error.status === 409 || error.status === 422) {
      return jsonResponse(409, {
        error: "GitHub cambió el archivo al mismo tiempo. Actualiza la lista e inténtalo otra vez.",
      });
    }
    if (error.status === 403 || error.status === 404) {
      return jsonResponse(502, {
        error: "GitHub rechazó el acceso. Revisa la instalación y permisos de la GitHub App y vuelve a intentarlo.",
      });
    }
    return jsonResponse(502, { error: "GitHub no pudo completar la operación." });
  }
  console.error(
    "Netlify admin API failed:",
    error instanceof Error ? error.message : "unknown error",
  );
  return jsonResponse(503, {
    error: "No se pudo completar la operación. Revisa la configuración del panel e inténtalo otra vez.",
  });
}

async function readJsonBody(request) {
  const contentType = request.headers.get("content-type")?.split(";")[0].trim();
  if (contentType !== "application/json") {
    throw new RequestInputError("El contenido debe enviarse como JSON.");
  }
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 40_000) {
    throw new RequestInputError("La solicitud es demasiado grande.");
  }
  const text = await request.text();
  if (Buffer.byteLength(text, "utf8") > 40_000) {
    throw new RequestInputError("La solicitud es demasiado grande.");
  }
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw new RequestInputError("El contenido enviado no es un JSON válido.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new RequestInputError("El contenido enviado no tiene el formato esperado.");
  }
  return body;
}

export default async function adminApi(request) {
  if (request.method !== "GET" && request.method !== "POST") {
    return jsonResponse(405, { error: "Método no permitido." }, { Allow: "GET, POST" });
  }

  const action = new URL(request.url).searchParams.get("action");
  let session;
  try {
    session = readSession(request);
  } catch (error) {
    return apiError(error);
  }

  if (action === "session" && request.method === "GET") {
    if (!session) return jsonResponse(401, { error: "Inicia sesión con GitHub." });
    return jsonResponse(200, {
      username: session.username,
      csrfToken: session.csrfToken,
    });
  }

  if (!session) return jsonResponse(401, { error: "Inicia sesión con GitHub." });

  if (action === "logout" && request.method === "POST") {
    if (!verifySameOrigin(request) || !verifyCsrf(request, session)) {
      return jsonResponse(403, { error: "La sesión de seguridad no es válida." });
    }
    return jsonResponse(200, { ok: true }, { "Set-Cookie": clearSessionCookie() });
  }

  if (action !== "events") {
    return jsonResponse(404, { error: "No se encontró la operación solicitada." });
  }

  if (request.method === "GET") {
    try {
      const { events } = await readEventFile(session.accessToken);
      validateStoredEvents(events);
      return jsonResponse(200, { events });
    } catch (error) {
      return apiError(error);
    }
  }

  if (!verifySameOrigin(request) || !verifyCsrf(request, session)) {
    return jsonResponse(403, { error: "La sesión de seguridad no es válida." });
  }

  try {
    const body = await readJsonBody(request);
    const operation = typeof body.operation === "string" ? body.operation : "";
    const eventId = typeof body.eventId === "string" ? body.eventId : "";
    const event = body.event && typeof body.event === "object" ? body.event : {};
    const { events, sha } = await readEventFile(session.accessToken);
    const result = applyEventOperation(events, { operation, eventId, event });
    await writeEventFile(session.accessToken, sha, result.events);
    return jsonResponse(200, { events: result.events, eventId: result.eventId });
  } catch (error) {
    return apiError(error);
  }
}
