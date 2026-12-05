export const ADMIN_REQUEST_MARKER = "<!-- eventsmc-admin-request:v1 -->";
export const ADMIN_REPOSITORY = "fabriUSHF/eventsmc-launcher";

export function makeAdminIssueUrl(title, request) {
  const body = [
    "Solicitud generada desde el panel de administración de EventsMC.",
    "",
    "Los datos incluidos se publicarán en la página web.",
    "",
    ADMIN_REQUEST_MARKER,
    "```json",
    JSON.stringify(request, null, 2),
    "```",
  ].join("\n");
  const query = new URLSearchParams({ title, body });
  return `https://github.com/${ADMIN_REPOSITORY}/issues/new?${query.toString()}`;
}

export function parseAdminRequest(body) {
  if (typeof body !== "string") {
    throw new Error("La solicitud de GitHub no contiene texto válido.");
  }
  const markerIndex = body.indexOf(ADMIN_REQUEST_MARKER);
  if (markerIndex < 0) {
    throw new Error("La solicitud no fue creada desde el panel EventsMC.");
  }
  const requestText = body.slice(markerIndex + ADMIN_REQUEST_MARKER.length).trim();
  const match = requestText.match(/^```json\s*([\s\S]*?)\s*```/i);
  if (!match) {
    throw new Error("No se encontraron los datos del evento en la solicitud.");
  }
  let request;
  try {
    request = JSON.parse(match[1]);
  } catch {
    throw new Error("Los datos del evento no tienen un formato válido.");
  }
  if (!request || typeof request !== "object" || Array.isArray(request)) {
    throw new Error("Los datos del evento no tienen el formato esperado.");
  }
  if (typeof request.operation !== "string") {
    throw new Error("La solicitud no incluye una operación válida.");
  }
  const eventId = typeof request.eventId === "string" ? request.eventId : "";
  const event =
    request.event && typeof request.event === "object" && !Array.isArray(request.event)
      ? request.event
      : {};
  return { operation: request.operation, eventId, event };
}
