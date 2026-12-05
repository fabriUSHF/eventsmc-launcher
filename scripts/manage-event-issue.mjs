import { appendFile, readFile, writeFile } from "node:fs/promises";
import { applyEventOperation } from "../shared/events.mjs";
import { parseAdminRequest } from "../shared/admin-request.mjs";

const eventsPath = new URL("../public/data/events.json", import.meta.url);

try {
  const eventData = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, "utf8"));
  const request = parseAdminRequest(eventData.issue?.body);
  const events = JSON.parse(await readFile(eventsPath, "utf8"));
  const result = applyEventOperation(events, request);
  await writeFile(eventsPath, `${JSON.stringify(result.events, null, 2)}\n`, "utf8");
  if (process.env.GITHUB_OUTPUT) {
    await appendFile(process.env.GITHUB_OUTPUT, `event_id=${result.eventId}\n`, "utf8");
  }
  console.log(
    request.operation === "delete"
      ? `Evento eliminado: ${result.eventId}`
      : `Evento guardado: ${result.eventId}`,
  );
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "No se pudo procesar la solicitud del evento.",
  );
  process.exitCode = 1;
}
