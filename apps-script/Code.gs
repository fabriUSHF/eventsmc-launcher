const APPLICATION_ROLES = {
  admin: {
    label: "Admin",
    minAge: 13,
    questions: [
      { id: "experience", label: "¿En qué servidores has sido parte del staff y qué responsabilidades tenías?", max: 900 },
      { id: "activity", label: "¿Cuánto tiempo puedes dedicar y cómo mantendrías una actividad constante?", max: 700 },
      { id: "administration", label: "¿Qué experiencia tienes con roles, canales, permisos y bots de Discord?", max: 900 },
      { id: "conflict", label: "¿Cómo resolverías un conflicto entre miembros del equipo sin escalarlo?", max: 900 },
      { id: "leadership", label: "¿Cómo apoyarías al equipo de staff y evitarías abusar de permisos avanzados?", max: 700 },
      { id: "confidentiality", label: "¿Cómo protegerías la información privada del equipo?", max: 700 },
    ],
  },
  staff: {
    label: "Staff",
    minAge: 12,
    questions: [
      { id: "activity", label: "¿Cuánto tiempo puedes estar activo y cómo apoyarías a la comunidad?", max: 700 },
      { id: "conduct", label: "¿Qué harías para mantener un trato respetuoso incluso durante un conflicto?", max: 700 },
      { id: "responsibility", label: "¿Cómo avisarías de una ausencia y cómo cumplirías las reglas del servidor?", max: 700 },
      { id: "moderation", label: "¿Qué experiencia tienes con Discord y con advertencias, muteos o expulsiones?", max: 900 },
      { id: "communication", label: "¿Cómo explicarías una sanción o ayudarías a alguien que tiene una duda?", max: 700 },
      { id: "scenario", label: "Un miembro rompe una regla durante un evento. ¿Qué harías y por qué?", max: 700 },
    ],
  },
  helper: {
    label: "Helper",
    minAge: 12,
    questions: [
      { id: "support", label: "¿Cómo ayudarías a una persona nueva que no sabe cómo entrar al evento?", max: 700 },
      { id: "knowledge", label: "¿Qué conocimientos de Minecraft Java y Discord puedes compartir?", max: 700 },
      { id: "escalation", label: "¿Qué harías si te preguntan algo que no sabes o requiere permisos de staff?", max: 700 },
      { id: "communication", label: "¿Cómo mantendrías una comunicación clara y amable en el chat?", max: 700 },
      { id: "activity", label: "¿Qué disponibilidad tienes para apoyar antes y durante los eventos?", max: 700 },
    ],
  },
  builder: {
    label: "Builder",
    minAge: 12,
    questions: [
      { id: "style", label: "¿Qué estilos de construcción se te dan mejor y qué te gusta construir?", max: 700 },
      { id: "tools", label: "¿Qué herramientas o funciones de construcción de Minecraft Java utilizas?", max: 700 },
      { id: "portfolio", label: "Comparte un enlace a ejemplos de tus construcciones (opcional).", max: 500, required: false },
      { id: "teamwork", label: "¿Cómo trabajarías con otras personas para construir un mapa de evento?", max: 700 },
      { id: "availability", label: "¿Cuánto tiempo puedes dedicar a una construcción y cómo organizarías tu trabajo?", max: 700 },
    ],
  },
  modelador3d: {
    label: "Modelador 3D",
    minAge: 12,
    questions: [
      { id: "software", label: "¿Qué programas utilizas (por ejemplo, Blockbench o Blender) y qué sabes hacer con ellos?", max: 700 },
      { id: "workflow", label: "Describe cómo pasarías de una idea a un modelo listo para Minecraft Java.", max: 700 },
      { id: "portfolio", label: "Comparte un enlace a ejemplos de tus modelos (opcional).", max: 500, required: false },
      { id: "teamwork", label: "¿Cómo recibirías comentarios y coordinarías cambios con el equipo?", max: 700 },
      { id: "availability", label: "¿Qué disponibilidad tienes para crear o corregir modelos?", max: 700 },
    ],
  },
  texturizador: {
    label: "Texturizador",
    minAge: 12,
    questions: [
      { id: "tools", label: "¿Qué programas utilizas para crear o editar texturas?", max: 700 },
      { id: "workflow", label: "¿Cómo prepararías una textura para que funcione en un paquete de recursos de Minecraft Java?", max: 700 },
      { id: "portfolio", label: "Comparte un enlace a ejemplos de tus texturas (opcional).", max: 500, required: false },
      { id: "style", label: "¿Qué estilos visuales te gustan y cómo mantendrías coherencia entre texturas?", max: 700 },
      { id: "availability", label: "¿Qué disponibilidad tienes para crear o revisar texturas?", max: 700 },
    ],
  },
  directorCreativo: {
    label: "Director creativo / developer de eventos",
    minAge: 12,
    questions: [
      { id: "experience", label: "Cuéntanos sobre un evento, proyecto creativo o desarrollo que hayas hecho.", max: 900 },
      { id: "development", label: "¿Qué experiencia tienes con Java, plugins, datapacks, comandos o herramientas de desarrollo?", max: 900 },
      { id: "concept", label: "Propón una idea breve para un evento de Minecraft Java y explica qué lo haría divertido.", max: 900 },
      { id: "portfolio", label: "Comparte un enlace a proyectos o ejemplos de tu trabajo (opcional).", max: 500, required: false },
      { id: "teamwork", label: "¿Cómo convertirías una idea en tareas claras para builders, staff y developers?", max: 700 },
      { id: "availability", label: "¿Qué disponibilidad tienes para planificar, desarrollar y probar eventos?", max: 700 },
    ],
  },
};

function doGet(event) {
  const template = HtmlService.createTemplateFromFile("Index");
  template.pageMode = event && event.parameter && event.parameter.mode === "admin" ? "admin" : "apply";
  return template
    .evaluate()
    .setTitle(template.pageMode === "admin" ? "Configuración | EventsMC Studios" : "Postulaciones | EventsMC Studios")
    .addMetaTag("viewport", "width=device-width, initial-scale=1")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

function getApplicationPageState() {
  const properties = PropertiesService.getScriptProperties();
  const hasWebhook = isValidWebhook_(properties.getProperty("DISCORD_WEBHOOK_URL"));
  const enabled = properties.getProperty("APPLICATIONS_ENABLED") === "true";
  return {
    enabled: enabled,
    hasWebhook: hasWebhook,
    ready: enabled && hasWebhook,
    isAdmin: isAdmin_(),
    roles: Object.keys(APPLICATION_ROLES).map(function (id) {
      return {
        id: id,
        label: APPLICATION_ROLES[id].label,
        minAge: APPLICATION_ROLES[id].minAge,
        questions: APPLICATION_ROLES[id].questions,
      };
    }),
  };
}

function submitApplication(input) {
  const properties = PropertiesService.getScriptProperties();
  if (
    properties.getProperty("APPLICATIONS_ENABLED") !== "true" ||
    !isValidWebhook_(properties.getProperty("DISCORD_WEBHOOK_URL"))
  ) {
    throw new Error("Las postulaciones están temporalmente cerradas. Inténtalo más tarde.");
  }
  enforceRateLimit_();
  const application = validateApplication_(input);

  const response = UrlFetchApp.fetch(getDiscordWebhook_(), {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(buildDiscordPayload_(application)),
    followRedirects: false,
    muteHttpExceptions: true,
  });
  const status = response.getResponseCode();
  if (status !== 200 && status !== 204) {
    throw new Error("No se pudo enviar la postulación. Inténtalo más tarde.");
  }
  return { ok: true };
}

function configureDiscordWebhook(webhookUrl) {
  if (!isAdmin_()) {
    throw new Error("No tienes permiso para cambiar la configuración.");
  }
  const value = typeof webhookUrl === "string" ? webhookUrl.trim() : "";
  if (!/^https:\/\/discord\.com\/api\/webhooks\/\d{16,22}\/[A-Za-z0-9._-]{20,}$/.test(value)) {
    throw new Error("El enlace no tiene el formato esperado de un webhook de Discord.");
  }
  PropertiesService.getScriptProperties().setProperty("DISCORD_WEBHOOK_URL", value);
  return { ok: true };
}

function setApplicationsEnabled(enabled) {
  if (!isAdmin_()) {
    throw new Error("No tienes permiso para cambiar la configuración.");
  }
  if (typeof enabled !== "boolean") {
    throw new Error("El estado de las postulaciones no es válido.");
  }
  if (enabled && !isValidWebhook_(PropertiesService.getScriptProperties().getProperty("DISCORD_WEBHOOK_URL"))) {
    throw new Error("Guarda primero un webhook válido de Discord para poder activar las postulaciones.");
  }
  PropertiesService.getScriptProperties().setProperty("APPLICATIONS_ENABLED", String(enabled));
  return { ok: true, enabled: enabled };
}

function initializeAdmin() {
  const email = getCurrentUserEmail_();
  const effectiveEmail = (Session.getEffectiveUser().getEmail() || "").trim().toLowerCase();
  if (!email || !effectiveEmail || email !== effectiveEmail) {
    throw new Error("No tienes permiso para inicializar la administración.");
  }
  const properties = PropertiesService.getScriptProperties();
  const current = (properties.getProperty("ADMIN_EMAIL") || "").toLowerCase();
  if (current && current !== email) {
    throw new Error("El portal ya está asociado a otra cuenta administradora.");
  }
  properties.setProperty("ADMIN_EMAIL", email);
  return { ok: true };
}

function clearDiscordWebhook() {
  if (!isAdmin_()) {
    throw new Error("No tienes permiso para cambiar la configuración.");
  }
  const properties = PropertiesService.getScriptProperties();
  properties.deleteProperty("DISCORD_WEBHOOK_URL");
  properties.setProperty("APPLICATIONS_ENABLED", "false");
  return { ok: true };
}

function isAdmin_() {
  const email = getCurrentUserEmail_();
  const adminEmail = (PropertiesService.getScriptProperties().getProperty("ADMIN_EMAIL") || "").toLowerCase();
  return Boolean(email && adminEmail && email === adminEmail);
}

function validateApplication_(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Los datos de la postulación no son válidos.");
  }

  const roleId = cleanText_(input.role, 50, true);
  const role = APPLICATION_ROLES[roleId];
  if (!role) {
    throw new Error("Selecciona una categoría válida.");
  }

  const age = Number(input.age);
  if (!Number.isInteger(age) || age < role.minAge || age > 99) {
    throw new Error("La edad no cumple el requisito mínimo de esta categoría.");
  }
  if (input.termsAccepted !== true || input.privacyAccepted !== true) {
    throw new Error("Debes aceptar los términos y el aviso de privacidad para continuar.");
  }
  if (age < 18 && input.guardianDeclaration !== true) {
    throw new Error("Confirma que cuentas con el permiso de tu padre, madre o tutor/a legal.");
  }

  const discordUsername = cleanText_(input.discordUsername, 64, true);
  const answersInput = input.answers;
  if (!answersInput || typeof answersInput !== "object" || Array.isArray(answersInput)) {
    throw new Error("Completa las preguntas de la categoría seleccionada.");
  }

  const answers = {};
  role.questions.forEach(function (question) {
    answers[question.id] = cleanText_(answersInput[question.id], question.max, question.required !== false);
  });

  return {
    role: role,
    age: age,
    discordUsername: discordUsername,
    answers: answers,
    guardianDeclaration: age < 18,
  };
}

function cleanText_(value, maximum, required) {
  if (typeof value !== "string") {
    if (!required && (value === undefined || value === null)) return "";
    throw new Error("Hay una respuesta no válida.");
  }
  const normalized = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
  if ((required && !normalized) || normalized.length > maximum) {
    throw new Error("Completa todos los campos obligatorios y respeta sus límites de caracteres.");
  }
  return normalized;
}

function buildDiscordPayload_(application) {
  const fields = [
    { name: "Discord exacto", value: discordField_(application.discordUsername) },
    { name: "Edad", value: String(application.age), inline: true },
  ];
  application.role.questions.forEach(function (question) {
    const answer = application.answers[question.id];
    if (answer) fields.push({ name: question.label, value: discordField_(answer) });
  });
  if (application.guardianDeclaration) {
    fields.push({
      name: "Permiso de tutor",
      value: "La persona postulante declara tener permiso de su padre, madre o tutor/a. Esta declaración no verifica la identidad ni el consentimiento del tutor.",
    });
  }

  return {
    allowed_mentions: { parse: [] },
    embeds: [{
      title: "Nueva postulación: " + application.role.label,
      color: 0xA5C9AD,
      fields: fields,
      footer: { text: "EventsMC Studios · Minecraft Java" },
      timestamp: new Date().toISOString(),
    }],
  };
}

function discordField_(value) {
  return value.length > 1024 ? value.slice(0, 1021) + "..." : value;
}

function getDiscordWebhook_() {
  const webhook = PropertiesService.getScriptProperties().getProperty("DISCORD_WEBHOOK_URL") || "";
  if (!isValidWebhook_(webhook)) {
    throw new Error("El portal no está configurado para recibir postulaciones.");
  }
  return webhook;
}

function isValidWebhook_(webhook) {
  return typeof webhook === "string" &&
    /^https:\/\/discord\.com\/api\/webhooks\/\d{16,22}\/[A-Za-z0-9._-]{20,}$/.test(webhook);
}

function getCurrentUserEmail_() {
  return (Session.getActiveUser().getEmail() || "").trim().toLowerCase();
}

function enforceRateLimit_() {
  const properties = PropertiesService.getScriptProperties();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) {
    throw new Error("El portal está ocupado. Espera un momento e inténtalo de nuevo.");
  }
  try {
    const currentWindow = Math.floor(Date.now() / 60000);
    const previousWindow = Number(properties.getProperty("APPLICATION_RATE_LIMIT_WINDOW") || 0);
    const previousCount = previousWindow === currentWindow
      ? Number(properties.getProperty("APPLICATION_RATE_LIMIT_COUNT") || 0)
      : 0;
    if (previousCount >= 10) {
      throw new Error("Se alcanzó el límite temporal de postulaciones. Inténtalo de nuevo en un minuto.");
    }
    properties.setProperties({
      APPLICATION_RATE_LIMIT_WINDOW: String(currentWindow),
      APPLICATION_RATE_LIMIT_COUNT: String(previousCount + 1),
    });
  } finally {
    lock.releaseLock();
  }
}
