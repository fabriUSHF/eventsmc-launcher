import { readFile, writeFile } from "node:fs/promises";

const eventsPath = new URL("../public/data/events.json", import.meta.url);
const allowedCategories = new Set([
  "survival",
  "competitivo",
  "tematico",
  "comunidad",
  "creadores",
]);
const operation = process.env.OPERATION;
const eventId = (process.env.EVENT_ID ?? "").trim();

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function normalizeDate(value) {
  const ymd = value.match(/^(\d{4})[-/. ](\d{1,2})[-/. ](\d{1,2})$/);
  const dmy = value.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/);
  const parts = ymd
    ? [ymd[1], ymd[2], ymd[3]]
    : dmy
      ? [dmy[3], dmy[2], dmy[1]]
      : null;
  if (!parts) return "";
  const normalized = `${parts[0]}-${parts[1].padStart(2, "0")}-${parts[2].padStart(2, "0")}`;
  return validDate(normalized) ? normalized : "";
}

function validImageUrl(value) {
  if (!value) return true;
  if (value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

function makeId(title, events) {
  const slug =
    title
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "evento";
  let candidate = slug;
  let suffix = 2;
  while (events.some((event) => event.id === candidate)) {
    candidate = `${slug}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

function input(name) {
  return (process.env[name] ?? "").trim();
}

try {
  const events = JSON.parse(await readFile(eventsPath, "utf8"));
  if (
    !Array.isArray(events) ||
    events.length > 500 ||
    events.some(
      (event) =>
        !event ||
        typeof event.id !== "string" ||
        !/^[a-z0-9][a-z0-9-]{0,63}$/.test(event.id) ||
        typeof event.title !== "string" ||
        typeof event.description !== "string" ||
        typeof event.date !== "string" ||
        !validDate(event.date) ||
        !allowedCategories.has(event.category) ||
        typeof event.launcherCode !== "string" ||
        typeof event.imageUrl !== "string" ||
        !validImageUrl(event.imageUrl),
    )
  ) {
    throw new Error("El archivo actual de eventos no tiene un formato válido.");
  }

  if (operation === "delete") {
    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(eventId)) {
      throw new Error("Escribe un ID válido para eliminar el evento.");
    }
    const index = events.findIndex((event) => event.id === eventId);
    if (index < 0) throw new Error("No existe un evento con ese ID.");
    events.splice(index, 1);
    console.log(`Evento eliminado: ${eventId}`);
  } else if (operation === "create" || operation === "update") {
    if (operation === "update" && !/^[a-z0-9][a-z0-9-]{0,63}$/.test(eventId)) {
      throw new Error("Para editar, escribe el ID existente del evento.");
    }
    const existingIndex =
      operation === "update"
        ? events.findIndex((event) => event.id === eventId)
        : -1;
    if (operation === "update" && existingIndex < 0) {
      throw new Error("No existe un evento con ese ID para editar.");
    }

    const existing = existingIndex >= 0 ? events[existingIndex] : null;
    const title = input("EVENT_TITLE") || existing?.title || "";
    const description =
      input("EVENT_DESCRIPTION") || existing?.description || "";
    const rawDate = input("EVENT_DATE") || existing?.date || "";
    const date = normalizeDate(rawDate);
    const requestedCategory = input("EVENT_CATEGORY");
    const category =
      requestedCategory === "sin-cambio"
        ? existing?.category || ""
        : requestedCategory || existing?.category || "";
    const launcherCode =
      process.env.CLEAR_LAUNCHER_CODE === "true"
        ? ""
        : input("LAUNCHER_CODE") || existing?.launcherCode || "";
    let imageUrl = input("IMAGE_URL") || existing?.imageUrl || "";
    if (process.env.CLEAR_IMAGE === "true") imageUrl = "";

    if (title.length < 3 || title.length > 100) {
      throw new Error("El título debe tener entre 3 y 100 caracteres.");
    }
    if (description.length < 10 || description.length > 1500) {
      throw new Error("La descripción debe tener entre 10 y 1500 caracteres.");
    }
    if (!date) {
      throw new Error("Usa una fecha válida: AAAA-MM-DD, AAAA MM DD o DD/MM/AAAA.");
    }
    if (!allowedCategories.has(category)) {
      throw new Error("La categoría no está permitida.");
    }
    if (launcherCode.length > 80) {
      throw new Error("El código del launcher no puede superar 80 caracteres.");
    }
    if (!existing && !imageUrl) {
      throw new Error("Añade un enlace HTTPS público para la imagen promocional.");
    }
    if (!validImageUrl(imageUrl)) {
      throw new Error("La imagen debe usar un enlace HTTPS público válido.");
    }
    if (!existing && events.length >= 500) {
      throw new Error("Se alcanzó el límite de 500 eventos.");
    }

    const id = existing?.id ?? makeId(title, events);
    const updatedEvent = {
      id,
      title,
      description,
      date,
      category,
      launcherCode,
      imageUrl,
    };
    if (existingIndex >= 0) events[existingIndex] = updatedEvent;
    else events.push(updatedEvent);
    console.log(`Evento guardado: ${id}`);
  } else {
    throw new Error("Selecciona Crear, Editar o Eliminar.");
  }

  events.sort((left, right) => left.date.localeCompare(right.date));
  await writeFile(eventsPath, `${JSON.stringify(events, null, 2)}\n`, "utf8");
} catch (error) {
  fail(error instanceof Error ? error.message : "No se pudo actualizar el archivo de eventos.");
}
