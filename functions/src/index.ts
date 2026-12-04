import { initializeApp } from "firebase-admin/app";
import { getFirestore, FieldValue, Timestamp } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { fileTypeFromBuffer } from "file-type";
import { HttpsError, onCall } from "firebase-functions/v2/https";

initializeApp();
const db = getFirestore();
const bucket = getStorage().bucket();
const allowedCategories = new Set(["survival", "competitivo", "tematico", "comunidad", "creadores"]);
const allowedImageTypes = new Map([
  ["jpg", "image/jpeg"],
  ["jpeg", "image/jpeg"],
  ["png", "image/png"],
  ["webp", "image/webp"],
]);
const maximumImageSize = 5 * 1024 * 1024;
const rateLimitWindowMs = 60_000;
const maximumWritesPerWindow = 20;

type SaveEventPayload = {
  id?: unknown;
  title?: unknown;
  description?: unknown;
  date?: unknown;
  category?: unknown;
  launcherCode?: unknown;
  imagePath?: unknown;
  status?: unknown;
};

function requireAdmin(request: { auth?: { uid: string; token: Record<string, unknown> } | null }) {
  if (!request.auth || request.auth.token.admin !== true) {
    throw new HttpsError("permission-denied", "Se requieren permisos de administrador.");
  }
  return request.auth.uid;
}

function boundedString(value: unknown, field: string, maximum: number, required = true): string {
  if (typeof value !== "string") {
    if (!required && (value === undefined || value === null)) return "";
    throw new HttpsError("invalid-argument", `El campo ${field} no es válido.`);
  }
  const result = value.trim();
  if ((required && !result) || result.length > maximum) {
    throw new HttpsError("invalid-argument", `El campo ${field} no es válido.`);
  }
  return result;
}

function validDate(value: unknown): string {
  const date = boundedString(value, "fecha", 10);
  const parsed = new Date(`${date}T12:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw new HttpsError("invalid-argument", "La fecha debe ser válida.");
  }
  return date;
}

async function consumeWriteQuota(uid: string) {
  const ref = db.doc(`rateLimits/${uid}`);
  const now = Date.now();
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    const data = snapshot.data();
    const startedAt = data?.startedAt instanceof Timestamp ? data.startedAt.toMillis() : 0;
    const count = startedAt > now - rateLimitWindowMs ? Number(data?.count ?? 0) : 0;
    if (count >= maximumWritesPerWindow) {
      throw new HttpsError("resource-exhausted", "Se alcanzó el límite temporal de cambios.");
    }
    transaction.set(ref, {
      startedAt: startedAt > now - rateLimitWindowMs ? data?.startedAt : Timestamp.fromMillis(now),
      count: count + 1,
    });
  });
}

async function validateAdminImage(
  path: string,
  uid: string,
  status: string,
  existingImagePath?: string,
) {
  if (!path) {
    throw new HttpsError("invalid-argument", "Selecciona una imagen promocional.");
  }
  const match = /^events\/([^/]+)\/([a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp))$/.exec(path);
  if (!match || (match[1] !== uid && path !== existingImagePath)) {
    throw new HttpsError("invalid-argument", "La ruta de imagen no es válida.");
  }
  const [fileName, extension] = [match[2], match[3].toLowerCase()];
  const expectedType = allowedImageTypes.get(extension);
  if (!expectedType) throw new HttpsError("invalid-argument", "Formato de imagen no permitido.");

  const file = bucket.file(path);
  const [exists] = await file.exists();
  if (!exists) throw new HttpsError("failed-precondition", "No se encontró la imagen subida.");
  const [metadata] = await file.getMetadata();
  const size = Number(metadata.size);
  if (
    !Number.isFinite(size) ||
    size <= 0 ||
    size > maximumImageSize ||
    metadata.contentType !== expectedType
  ) {
    throw new HttpsError("invalid-argument", "El tipo o tamaño de la imagen no es válido.");
  }
  const [contents] = await file.download();
  const detected = await fileTypeFromBuffer(contents);
  if (!detected || detected.mime !== expectedType) {
    throw new HttpsError("invalid-argument", "El contenido no coincide con un formato de imagen permitido.");
  }
  await file.setMetadata({
    contentType: expectedType,
    metadata: { ...metadata.metadata, public: status === "published" ? "true" : "false" },
  });
  return fileName;
}

export const saveEvent = onCall({ region: "us-central1" }, async (request) => {
  const uid = requireAdmin(request);
  await consumeWriteQuota(uid);
  if (!request.data || typeof request.data !== "object" || Array.isArray(request.data)) {
    throw new HttpsError("invalid-argument", "Los datos del evento no son válidos.");
  }
  const data = request.data as SaveEventPayload;
  const title = boundedString(data.title, "título", 120);
  const description = boundedString(data.description, "descripción", 2000);
  const date = validDate(data.date);
  const category = boundedString(data.category, "categoría", 32);
  const launcherCode = boundedString(data.launcherCode, "código del launcher", 80, false);
  const status = boundedString(data.status, "estado", 16);
  const imagePath = boundedString(data.imagePath, "imagen", 512);

  if (!allowedCategories.has(category) || !["published", "draft"].includes(status)) {
    throw new HttpsError("invalid-argument", "La categoría o el estado no son válidos.");
  }
  const eventId = data.id === undefined ? "" : boundedString(data.id, "identificador", 128);
  const eventRef = eventId ? db.doc(`events/${eventId}`) : db.collection("events").doc();
  const existing = eventId ? await eventRef.get() : null;
  if (eventId && !existing?.exists) {
    throw new HttpsError("not-found", "No se encontró el evento.");
  }
  const previousImage = existing?.get("imagePath") as string | undefined;
  const imageName = await validateAdminImage(imagePath, uid, status, previousImage);

  await eventRef.set(
    {
      title,
      description,
      date,
      category,
      launcherCode,
      imagePath,
      status,
      updatedAt: FieldValue.serverTimestamp(),
      ...(existing?.exists ? {} : { createdAt: FieldValue.serverTimestamp() }),
    },
    { merge: false },
  );
  if (previousImage && previousImage !== imagePath) {
    await bucket.file(previousImage).delete({ ignoreNotFound: true });
  }
  return { id: eventRef.id, image: imageName };
});

export const deleteEvent = onCall({ region: "us-central1" }, async (request) => {
  const uid = requireAdmin(request);
  await consumeWriteQuota(uid);
  const id = boundedString((request.data as { id?: unknown })?.id, "identificador", 128);
  const eventRef = db.doc(`events/${id}`);
  const event = await eventRef.get();
  if (!event.exists) throw new HttpsError("not-found", "No se encontró el evento.");
  const imagePath = event.get("imagePath") as string | undefined;
  await eventRef.delete();
  if (imagePath?.startsWith("events/")) {
    await bucket.file(imagePath).delete({ ignoreNotFound: true });
  }
  return { success: true };
});
