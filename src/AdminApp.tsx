import { useEffect, useState, type FormEvent } from "react";
import {
  CalendarDays,
  Check,
  ExternalLink,
  Image as ImageIcon,
  LogOut,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { CATEGORIES, type EventCategory, type StudioEvent } from "./types";

const API_URL = "/.netlify/functions/admin-api";
const emptyForm = {
  title: "",
  description: "",
  date: "",
  category: "comunidad" as EventCategory,
  launcherCode: "",
  imageUrl: "",
};

interface AdminSession {
  username: string;
  csrfToken: string;
}

interface EventForm {
  title: string;
  description: string;
  date: string;
  category: EventCategory;
  launcherCode: string;
  imageUrl: string;
}

interface ApiError {
  error?: string;
}

async function readJson<T>(response: Response) {
  try {
    return (await response.json()) as T;
  } catch {
    throw new Error(
      "El servidor de administración no está disponible aquí. Abre el panel desde tu sitio de Netlify.",
    );
  }
}

async function readError(response: Response) {
  try {
    const body = (await response.json()) as ApiError;
    return typeof body.error === "string" ? body.error : "";
  } catch {
    return "";
  }
}

function categoryName(category: EventCategory) {
  return CATEGORIES.find((item) => item.id === category)?.label ?? category;
}

function AdminApp() {
  const [session, setSession] = useState<AdminSession | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [events, setEvents] = useState<StudioEvent[]>([]);
  const [form, setForm] = useState<EventForm>(emptyForm);
  const [editingId, setEditingId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    document.title = "Administración | EventsMC Studios";
    const authResult = new URLSearchParams(window.location.search).get("auth");
    if (authResult === "denied") {
      setError("Esta cuenta de GitHub no está autorizada para administrar eventos.");
    } else if (authResult === "failed") {
      setError("No se pudo completar el inicio de sesión. Inténtalo otra vez.");
    }

    void loadSession();
  }, []);

  async function loadEvents() {
    const response = await fetch(`${API_URL}?action=events`, {
      credentials: "same-origin",
      cache: "no-store",
    });
    if (response.status === 401) {
      setSession(null);
      throw new Error("La sesión expiró. Inicia sesión otra vez.");
    }
    if (!response.ok) {
      const message = await readError(response);
      throw new Error(message || "No se pudieron cargar los eventos.");
    }
    const data = await readJson<{ events: StudioEvent[] }>(response);
    setEvents(data.events);
  }

  async function refreshEvents() {
    setError("");
    try {
      await loadEvents();
    } catch (refreshError) {
      setError(
        refreshError instanceof Error
          ? refreshError.message
          : "No se pudieron cargar los eventos.",
      );
    }
  }

  async function loadSession() {
    try {
      const response = await fetch(`${API_URL}?action=session`, {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (response.status === 401) {
        setSession(null);
        return;
      }
      if (!response.ok) {
        throw new Error((await readError(response)) || "No se pudo comprobar el acceso.");
      }
      const data = await readJson<AdminSession>(response);
      setSession(data);
      await loadEvents();
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "No se pudo conectar con el panel.",
      );
    } finally {
      setSessionLoading(false);
    }
  }

  function updateForm(field: keyof EventForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function startEditing(event: StudioEvent) {
    setEditingId(event.id);
    setForm({
      title: event.title,
      description: event.description,
      date: event.date,
      category: event.category,
      launcherCode: event.launcherCode,
      imageUrl: event.imageUrl,
    });
    setNotice("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEditing() {
    setEditingId("");
    setForm(emptyForm);
    setError("");
    setNotice("");
  }

  async function saveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API_URL}?action=events`, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": session.csrfToken,
        },
        body: JSON.stringify({
          operation: editingId ? "update" : "create",
          eventId: editingId,
          event: form,
        }),
      });
      if (response.status === 401) {
        setSession(null);
        throw new Error("La sesión expiró. Inicia sesión otra vez.");
      }
      if (!response.ok) {
        throw new Error((await readError(response)) || "No se pudo guardar el evento.");
      }
      const data = await readJson<{
        events: StudioEvent[];
        eventId: string;
      }>(response);
      setEvents(data.events);
      setNotice(
        editingId
          ? "Evento actualizado y enviado a publicación."
          : `Evento creado con el ID ${data.eventId} y enviado a publicación.`,
      );
      setForm(emptyForm);
      setEditingId("");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "No se pudo guardar el evento.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function deleteEvent(event: StudioEvent) {
    if (!session || !window.confirm(`¿Eliminar «${event.title}» de forma permanente?`)) {
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API_URL}?action=events`, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": session.csrfToken,
        },
        body: JSON.stringify({ operation: "delete", eventId: event.id }),
      });
      if (response.status === 401) {
        setSession(null);
        throw new Error("La sesión expiró. Inicia sesión otra vez.");
      }
      if (!response.ok) {
        throw new Error((await readError(response)) || "No se pudo eliminar el evento.");
      }
      const data = await readJson<{ events: StudioEvent[] }>(response);
      setEvents(data.events);
      if (editingId === event.id) cancelEditing();
      setNotice("Evento eliminado y enviado a publicación.");
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "No se pudo eliminar el evento.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    if (!session) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`${API_URL}?action=logout`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "X-CSRF-Token": session.csrfToken },
      });
      if (!response.ok) {
        throw new Error((await readError(response)) || "No se pudo cerrar la sesión.");
      }
      setSession(null);
      setEvents([]);
      setNotice("");
    } catch (logoutError) {
      setError(
        logoutError instanceof Error
          ? logoutError.message
          : "No se pudo cerrar la sesión.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="admin-page">
      <header className="admin-header">
        <a className="admin-brand" href="/" aria-label="EventsMC Studios">
          <img src="./images/nuevo_logo.png" alt="" />
          <span><b>EventsMC</b><small>ADMINISTRACIÓN</small></span>
        </a>
        {session && (
          <div className="admin-account">
            <span className="account-name">@{session.username}</span>
            <button className="admin-button admin-button-quiet" type="button" onClick={() => void logout()} disabled={busy}>
              <LogOut size={16} /> Cerrar sesión
            </button>
          </div>
        )}
      </header>

      <div className="admin-content">
        {sessionLoading ? (
          <section className="admin-panel admin-loading" aria-live="polite">
            <div className="admin-spinner" />
            <p>Comprobando acceso seguro…</p>
          </section>
        ) : !session ? (
          <section className="admin-login admin-panel">
            <div className="admin-login-icon"><ShieldCheck size={25} /></div>
            <p className="admin-eyebrow">PANEL PRIVADO</p>
            <h1>Gestión de eventos</h1>
            <p className="admin-description">
              Inicia sesión con una cuenta de GitHub autorizada para publicar,
              editar o eliminar eventos.
            </p>
            {error && <p className="admin-alert admin-alert-error" role="alert">{error}</p>}
            <a className="admin-button admin-button-primary admin-login-button" href="/.netlify/functions/auth-start">
              Iniciar sesión con GitHub <ExternalLink size={16} />
            </a>
            <p className="admin-footnote">Solo las cuentas autorizadas por EventsMC pueden administrar este contenido.</p>
          </section>
        ) : (
          <>
            <div className="admin-title-row">
              <div>
                <p className="admin-eyebrow">PANEL PRIVADO</p>
                <h1>Gestión de eventos</h1>
                <p className="admin-description">Los cambios se guardan en GitHub y se publican automáticamente.</p>
              </div>
              <span className="admin-secure-label"><ShieldCheck size={16} /> Sesión protegida</span>
            </div>

            {error && <p className="admin-alert admin-alert-error" role="alert">{error}</p>}
            {notice && <p className="admin-alert admin-alert-success" role="status"><Check size={16} />{notice}</p>}

            <section className="admin-panel editor-panel">
              <div className="admin-panel-heading">
                <span className="admin-panel-icon">{editingId ? <Pencil size={18} /> : <Plus size={19} />}</span>
                <div>
                  <h2>{editingId ? "Editar evento" : "Publicar un evento"}</h2>
                  <p>{editingId ? `ID: ${editingId}` : "Completa los datos; la imagen se añade mediante un enlace público."}</p>
                </div>
              </div>
              <form className="event-form" onSubmit={(event) => void saveEvent(event)}>
                <label>
                  <span>Título</span>
                  <input value={form.title} onChange={(event) => updateForm("title", event.target.value)} minLength={3} maxLength={100} required />
                </label>
                <label>
                  <span>Descripción</span>
                  <textarea value={form.description} onChange={(event) => updateForm("description", event.target.value)} minLength={10} maxLength={1500} rows={4} required />
                </label>
                <div className="form-row">
                  <label>
                    <span>Fecha</span>
                    <input type="date" value={form.date} onChange={(event) => updateForm("date", event.target.value)} required />
                  </label>
                  <label>
                    <span>Categoría</span>
                    <select value={form.category} onChange={(event) => updateForm("category", event.target.value)} required>
                      {CATEGORIES.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}
                    </select>
                  </label>
                </div>
                <label>
                  <span>Enlace público de imagen</span>
                  <input type="url" inputMode="url" value={form.imageUrl} onChange={(event) => updateForm("imageUrl", event.target.value)} placeholder="https://sitio.com/imagen.jpg" required={!editingId} />
                  <small>No se sube el archivo. Usa una URL pública que empiece con https://.</small>
                </label>
                <label>
                  <span>Código del launcher <small>(opcional)</small></span>
                  <input value={form.launcherCode} onChange={(event) => updateForm("launcherCode", event.target.value)} maxLength={80} />
                </label>
                {form.imageUrl.startsWith("https://") && (
                  <div className="image-preview">
                    <img src={form.imageUrl} alt="Vista previa de la imagen promocional" referrerPolicy="no-referrer" />
                    <span><ImageIcon size={15} /> Vista previa del enlace</span>
                  </div>
                )}
                <div className="form-actions">
                  <button className="admin-button admin-button-primary" type="submit" disabled={busy}>
                    {busy ? "Guardando…" : editingId ? "Guardar cambios" : "Publicar evento"}
                  </button>
                  {editingId && (
                    <button className="admin-button admin-button-quiet" type="button" onClick={cancelEditing} disabled={busy}>
                      <X size={16} /> Cancelar edición
                    </button>
                  )}
                </div>
              </form>
            </section>

            <section className="event-list-section">
              <div className="list-heading">
                <div><p className="admin-eyebrow">CONTENIDO PUBLICADO</p><h2>Eventos <span>{events.length}</span></h2></div>
                <button className="admin-button admin-button-quiet" type="button" onClick={() => void refreshEvents()} disabled={busy}>
                  <CalendarDays size={16} /> Actualizar lista
                </button>
              </div>
              {events.length === 0 ? (
                <div className="admin-panel no-events">
                  <CalendarDays size={24} />
                  <h3>Aún no hay eventos</h3>
                  <p>Los eventos publicados aparecerán aquí y en la web principal.</p>
                </div>
              ) : (
                <div className="admin-event-list">
                  {events.map((event) => (
                    <article className="admin-event" key={event.id}>
                      {event.imageUrl ? (
                        <img className="admin-event-image" src={event.imageUrl} alt="" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="admin-event-placeholder"><ImageIcon size={20} /></div>
                      )}
                      <div className="admin-event-info">
                        <span className="admin-event-category">{categoryName(event.category)} · {event.date}</span>
                        <h3>{event.title}</h3>
                        <p>{event.description}</p>
                        <small>ID: {event.id}{event.launcherCode ? ` · Código: ${event.launcherCode}` : ""}</small>
                      </div>
                      <div className="admin-event-actions">
                        <button className="admin-button admin-button-quiet" type="button" onClick={() => startEditing(event)} disabled={busy} aria-label={`Editar ${event.title}`}>
                          <Pencil size={16} /> Editar
                        </button>
                        <button className="admin-button admin-button-danger" type="button" onClick={() => void deleteEvent(event)} disabled={busy} aria-label={`Eliminar ${event.title}`}>
                          <Trash2 size={16} /> Eliminar
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
      <footer className="admin-footer">
        <span>EventsMC Studios</span>
        <a href="/" rel="noreferrer">Volver a la página pública <ExternalLink size={13} /></a>
      </footer>
    </main>
  );
}

export default AdminApp;
