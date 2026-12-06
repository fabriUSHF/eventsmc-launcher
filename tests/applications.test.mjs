import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const source = await readFile(new URL("../apps-script/Code.gs", import.meta.url), "utf8");
const context = vm.createContext({});
vm.runInContext(source, context);

function application(overrides = {}) {
  return {
    role: "staff",
    discordUsername: "events.player",
    age: 12,
    answers: {
      activity: "Una o dos horas al día.",
      conduct: "Mantendría un trato respetuoso.",
      responsibility: "Avisaría al equipo si voy a faltar.",
      moderation: "Conozco las herramientas básicas de Discord.",
      communication: "Explicaría la decisión con claridad.",
      scenario: "Revisaría la regla y pediría apoyo si hace falta.",
    },
    termsAccepted: true,
    privacyAccepted: true,
    guardianDeclaration: true,
    ...overrides,
  };
}

test("validates a staff application at the minimum age", () => {
  const result = context.validateApplication_(application());

  assert.equal(result.role.label, "Staff");
  assert.equal(result.age, 12);
  assert.equal(result.answers.activity, "Una o dos horas al día.");
});

test("requires the higher minimum age for admin", () => {
  assert.throws(() => context.validateApplication_(application({
    role: "admin",
    age: 12,
  })), /edad no cumple/);
});

test("requires a guardian declaration for applicants under 18", () => {
  assert.throws(() => context.validateApplication_(application({
    age: 17,
    guardianDeclaration: false,
  })), /permiso de tu padre/);
});

test("rejects unknown roles and missing required answers", () => {
  assert.throws(() => context.validateApplication_(application({ role: "owner" })), /categoría válida/);
  assert.throws(() => context.validateApplication_(application({
    answers: { activity: " " },
    guardianDeclaration: true,
  })), /campos obligatorios/);
});

test("accepts an empty optional portfolio link and disables Discord mentions", () => {
  const input = application({
    role: "builder",
    age: 18,
    answers: {
      style: "Medieval.",
      tools: "WorldEdit.",
      portfolio: "",
      teamwork: "Coordinaría las áreas.",
      availability: "Fines de semana.",
    },
  });
  const result = context.validateApplication_(input);
  const payload = context.buildDiscordPayload_(result);

  assert.equal(result.answers.portfolio, "");
  assert.deepEqual(Array.from(payload.allowed_mentions.parse), []);
});
