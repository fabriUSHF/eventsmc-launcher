import assert from "node:assert/strict";
import test from "node:test";
import { applyEventOperation, normalizeDate } from "./events.mjs";

test("normalizes the date formats used in the admin workflow", () => {
  assert.equal(normalizeDate("2026 12 03"), "2026-12-03");
  assert.equal(normalizeDate("4/12/2026"), "2026-12-04");
  assert.equal(normalizeDate("2026 02 30"), "");
});

test("creates an event with a slug ID and a public HTTPS image URL", () => {
  const result = applyEventOperation([], {
    operation: "create",
    event: {
      title: "Fiesta Temática",
      description: "Una descripción suficientemente larga.",
      date: "2026-12-04",
      category: "tematico",
      launcherCode: "",
      imageUrl: "https://example.com/promo.png",
    },
  });
  assert.equal(result.eventId, "fiesta-tematica");
  assert.equal(result.events[0].date, "2026-12-04");
});

test("rejects unsafe image URLs and keeps existing events unchanged", () => {
  const existing = [{
    id: "fiesta",
    title: "Fiesta",
    description: "Una descripción suficientemente larga.",
    date: "2026-12-04",
    category: "tematico",
    launcherCode: "",
    imageUrl: "https://example.com/promo.png",
  }];
  assert.throws(
    () =>
      applyEventOperation(existing, {
        operation: "update",
        eventId: "fiesta",
        event: {
          ...existing[0],
          imageUrl: "javascript:alert(1)",
        },
      }),
    /HTTPS público válido/,
  );
  assert.equal(existing[0].imageUrl, "https://example.com/promo.png");
});

test("deletes only an exact event ID", () => {
  const existing = [{
    id: "evento-uno",
    title: "Evento uno",
    description: "Una descripción suficientemente larga.",
    date: "2026-12-04",
    category: "comunidad",
    launcherCode: "",
    imageUrl: "",
  }];
  assert.throws(
    () => applyEventOperation(existing, { operation: "delete", eventId: "Evento uno" }),
    /ID válido/,
  );
  const result = applyEventOperation(existing, {
    operation: "delete",
    eventId: "evento-uno",
  });
  assert.deepEqual(result.events, []);
});
