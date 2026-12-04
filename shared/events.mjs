export const ALLOWED_CATEGORIES = Object.freeze([
  "survival",
  "competitivo",
  "tematico",
  "comunidad",
  "creadores",
]);

const eventIdPattern = /^[a-z0-9][a-z0-9-]{0,63}$/;

export class EventInputError extends Error {
  constructor(message) {
    super(message);
    this.name = "EventInputError";
  }
}

export function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function normalizeDate(value) {
  const ymd = value.match(/^(\d{4})[-/. ](\d{1,2})[-/. ](\d{1,2})$/);
  const dmy = value.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/);
  const parts = ymd
    ? [ymd[1], ymd[2], ymd[3]]
    : dmy
      ? [dmy[3], dmy[2], dmy[1]]
      : null;
  if (!parts) return "";
  const normalized = `${parts[0]}-${parts[1].padStart(2, "0")}-${parts[2].padStart(2, "0")}`;
  return isValidDate(normalized) ? normalized : "";
}

export function isValidImageUrl(value) {
  if (!value) return true;
  if (value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function validateStoredEvents(events) {
  if (!Array.isArray(events) || events.length > 500) {
    throw new Error("El archivo actual de eventos no tiene un formato válido.");
  }
  for (const event of events) {
    if (
      !event ||
      typeof event.id !== "string" ||
      !eventIdPattern.test(event.id) ||
      typeof event.title !== "string" ||
      event.title.length < 3 ||
      event.title.length > 100 ||
      typeof event.description !== "string" ||
      event.description.length < 10 ||
      event.description.length > 1500 ||
      typeof event.date !== "string" ||
      !isValidDate(event.date) ||
      !ALLOWED_CATEGORIES.includes(event.category) ||
      typeof event.launcherCode !== "string" ||
      event.launcherCode.length > 80 ||
      typeof event.imageUrl !== "string" ||
      !isValidImageUrl(event.imageUrl)
    ) {
      throw new Error("El archivo actual de eventos no tiene un formato válido.");
    }
  }
}

function makeEventId(title, events) {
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

function validateSubmittedEvent(event, requireImage) {
  const title = typeof event?.title === "string" ? event.title.trim() : "";
  const description =
    typeof event?.description === "string" ? event.description.trim() : "";
  const date = typeof event?.date === "string" ? normalizeDate(event.date.trim()) : "";
  const category = typeof event?.category === "string" ? event.category : "";
  const launcherCode =
    typeof event?.launcherCode === "string" ? event.launcherCode.trim() : "";
  const imageUrl = typeof event?.imageUrl === "string" ? event.imageUrl.trim() : "";

  if (title.length < 3 || title.length > 100) {
    throw new EventInputError("El título debe tener entre 3 y 100 caracteres.");
  }
  if (description.length < 10 || description.length > 1500) {
    throw new EventInputError("La descripción debe tener entre 10 y 1500 caracteres.");
  }
  if (!date) {
    throw new EventInputError("Usa una fecha válida: AAAA-MM-DD, AAAA MM DD o DD/MM/AAAA.");
  }
  if (!ALLOWED_CATEGORIES.includes(category)) {
    throw new EventInputError("La categoría no está permitida.");
  }
  if (launcherCode.length > 80) {
    throw new EventInputError("El código del launcher no puede superar 80 caracteres.");
  }
  if (requireImage && !imageUrl) {
    throw new EventInputError("Añade un enlace HTTPS público para la imagen promocional.");
  }
  if (!isValidImageUrl(imageUrl)) {
    throw new EventInputError("La imagen debe usar un enlace HTTPS público válido.");
  }

  return { title, description, date, category, launcherCode, imageUrl };
}

export function applyEventOperation(events, { operation, eventId = "", event = {} }) {
  validateStoredEvents(events);

  if (operation === "delete") {
    if (!eventIdPattern.test(eventId)) {
      throw new EventInputError("Escribe un ID válido para eliminar el evento.");
    }
    const index = events.findIndex((item) => item.id === eventId);
    if (index < 0) throw new EventInputError("No existe un evento con ese ID.");
    const updated = events.filter((item) => item.id !== eventId);
    return { events: updated, eventId };
  }

  if (operation !== "create" && operation !== "update") {
    throw new EventInputError("Selecciona Crear, Editar o Eliminar.");
  }

  const existingIndex =
    operation === "update" ? events.findIndex((item) => item.id === eventId) : -1;
  if (operation === "update" && !eventIdPattern.test(eventId)) {
    throw new EventInputError("Para editar, escribe el ID existente del evento.");
  }
  if (operation === "update" && existingIndex < 0) {
    throw new EventInputError("No existe un evento con ese ID para editar.");
  }
  if (operation === "create" && events.length >= 500) {
    throw new EventInputError("Se alcanzó el límite de 500 eventos.");
  }

  const fields = validateSubmittedEvent(event, operation === "create");
  const id =
    operation === "update" ? events[existingIndex].id : makeEventId(fields.title, events);
  const updatedEvent = { id, ...fields };
  const updated =
    operation === "update"
      ? events.map((item, index) => (index === existingIndex ? updatedEvent : item))
      : [...events, updatedEvent];
  updated.sort((left, right) => left.date.localeCompare(right.date));
  return { events: updated, eventId: id };
}
