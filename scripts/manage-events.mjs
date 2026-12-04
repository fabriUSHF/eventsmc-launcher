import { readFile, writeFile } from "node:fs/promises";
import { applyEventOperation, normalizeDate } from "../shared/events.mjs";

const eventsPath = new URL("../public/data/events.json", import.meta.url);
const operation = process.env.OPERATION;
const eventId = (process.env.EVENT_ID ?? "").trim();

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

function input(name) {
  return (process.env[name] ?? "").trim();
}

try {
  const events = JSON.parse(await readFile(eventsPath, "utf8"));
  const existing = events.find((event) => event.id === eventId);
  const requestedCategory = input("EVENT_CATEGORY");
  const event = {
    title: input("EVENT_TITLE") || existing?.title || "",
    description: input("EVENT_DESCRIPTION") || existing?.description || "",
    date: normalizeDate(input("EVENT_DATE") || existing?.date || ""),
    category:
      requestedCategory === "sin-cambio"
        ? existing?.category || ""
        : requestedCategory || existing?.category || "",
    launcherCode:
      process.env.CLEAR_LAUNCHER_CODE === "true"
        ? ""
        : input("LAUNCHER_CODE") || existing?.launcherCode || "",
    imageUrl:
      process.env.CLEAR_IMAGE === "true"
        ? ""
        : input("IMAGE_URL") || existing?.imageUrl || "",
  };
  const result = applyEventOperation(events, { operation, eventId, event });
  await writeFile(eventsPath, `${JSON.stringify(result.events, null, 2)}\n`, "utf8");
  console.log(
    operation === "delete"
      ? `Evento eliminado: ${eventId}`
      : `Evento guardado: ${result.eventId}`,
  );
} catch (error) {
  fail(error instanceof Error ? error.message : "No se pudo actualizar el archivo de eventos.");
}
