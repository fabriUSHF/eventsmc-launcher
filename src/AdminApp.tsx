import { useEffect, useState, type FormEvent } from "react";
import {
  CalendarDays,
  ExternalLink,
  Image as ImageIcon,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { CATEGORIES, type EventCategory, type StudioEvent } from "./types";
import { ADMIN_REPOSITORY, makeAdminIssueUrl } from "../shared/admin-request.mjs";

const emptyForm = {
  title: "",
  description: "",
  date: "",
  category: "comunidad" as EventCategory,
  launcherCode: "",
  imageUrl: "",
};

interface EventForm {
  title: string;
  description: string;
  date: string;
  category: EventCategory;
  launcherCode: string;
  imageUrl: string;
}

type Operation = "create" | "update";

function categoryName(category: EventCategory) {
  return CATEGORIES.find((item) => item.id === category)?.label ?? category;
}

function AdminApp() {
  const [events, setEvents] = useState<StudioEvent[]>([]);
  const [form, setForm] = useState<EventForm>(emptyForm);
  const [operation, setOperation] = useState<Operation>("create");
  const [editingId, setEditingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Gestión de eventos | EventsMC Studios";
    void loadEvents();
  }, []);

  async function loadEvents() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("./data/events.json", { cache: "no-store" });
      if (!response.ok) throw new Error("No se pudieron cargar los eventos publicados.");
      const data: unknown = await response.json();
      if (!Array.isArray(data)) throw new Error("El archivo público de eventos no es válido.");
      setEvents(data as StudioEvent[]);
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : "No se pudieron cargar los eventos.",
      );
    } finally {
      setLoading(false);
    }
  }

  function updateForm(field: keyof EventForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function startEditing(event: StudioEvent) {
    setOperation("update");
    setEditingId(event.id);
    setForm({
      title: event.title,
      description: event.description,
      date: event.date,
      category: event.category,
      launcherCode: event.launcherCode,
      imageUrl: event.imageUrl,
    });
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startCreating() {
    setOperation("create");
    setEditingId("");
    setForm(emptyForm);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEditing() {
    startCreating();
  }

  function openGitHubRequest(title: string, request: object) {
    window.location.assign(makeAdminIssueUrl(title, request));
  }

  function saveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const request = {
      operation,
      eventId: editingId,
      event: form,
    };
    const label = operation === "create" ? form.title : editingId;
    openGitHubRequest(`EventsMC: ${operation === "create" ? "crear" : "editar"} ${label}`, request);
  }

  function deleteEvent(event: StudioEvent) {
    if (!window.confirm(`¿Preparar una solicitud para eliminar «${event.title}»?`)) return;
    openGitHubRequest(`EventsMC: eliminar ${event.id}`, {
      operation: "delete",
      eventId: event.id,
      event: {},
    });
  }

  return (
    <main className="admin-page">
      <header className="admin-header">
        <a className="admin-brand" href="./" aria-label="EventsMC Studios">
          <img src="./images/nuevo_logo.png" alt="" />
          <span><b>EventsMC</b><small>GESTIÓN DE EVENTOS</small></span>
        </a>
        <a className="admin-button admin-button-quiet" href={`https://github.com/${ADMIN_REPOSITORY}`} target="_blank" rel="noreferrer">
          GitHub <ExternalLink size={15} />
        </a>
      </header>

      <div className="admin-content">
        <div className="admin-title-row">
          <div>
            <p className="admin-eyebrow">EVENTSMC STUDIOS</p>
            <h1>Gestión de eventos</h1>
            <p className="admin-description">
              Crea, edita y elimina eventos desde este panel. GitHub verifica los permisos antes
              de aplicar cada solicitud.
            </p>
          </div>
          <span className="admin-secure-label"><ShieldCheck size={16} /> Acciones autorizadas por GitHub</span>
        </div>

        <p className="admin-alert admin-alert-note" role="note">
          Al continuar se abrirá GitHub para confirmar la solicitud. En este repositorio público,
          los detalles enviados pueden ser visibles públicamente. Solo el propietario o un
          colaborador con permiso de escritura, mantenimiento o administración puede publicar cambios.
        </p>
        {error && <p className="admin-alert admin-alert-error" role="alert">{error}</p>}
        <section className="admin-panel editor-panel">
          <div className="admin-panel-heading">
            <span className="admin-panel-icon">{operation === "update" ? <Pencil size={18} /> : <Plus size={19} />}</span>
            <div>
              <h2>{operation === "update" ? "Editar evento" : "Publicar un evento"}</h2>
              <p>{editingId ? `ID: ${editingId}` : "Completa los datos de la promoción."}</p>
            </div>
          </div>
          <form className="event-form" onSubmit={saveEvent}>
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
                <select value={form.category} onChange={(event) => updateForm("category", event.target.value as EventCategory)} required>
                  {CATEGORIES.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}
                </select>
              </label>
            </div>
            <label>
              <span>Enlace público de imagen</span>
              <input type="url" inputMode="url" value={form.imageUrl} onChange={(event) => updateForm("imageUrl", event.target.value)} placeholder="https://sitio.com/imagen.jpg" required={operation === "create"} maxLength={2048} />
              <small>Debe comenzar con https://. El enlace se publica junto con el evento.</small>
            </label>
            <label>
              <span>Código del launcher <small>(opcional)</small></span>
              <input value={form.launcherCode} onChange={(event) => updateForm("launcherCode", event.target.value)} maxLength={80} />
            </label>
            {form.imageUrl.startsWith("https://") && (
              <div className="image-preview">
                <img src={form.imageUrl} alt="Vista previa de la imagen promocional" referrerPolicy="no-referrer" />
                <span><ImageIcon size={15} /> Vista previa</span>
              </div>
            )}
            <div className="form-actions">
              <button className="admin-button admin-button-primary" type="submit">
                {operation === "update" ? "Continuar a GitHub para guardar" : "Continuar a GitHub para publicar"}
                <ExternalLink size={15} />
              </button>
              {operation === "update" && (
                <button className="admin-button admin-button-quiet" type="button" onClick={cancelEditing}>
                  <X size={16} /> Cancelar edición
                </button>
              )}
              {operation === "create" && (
                <button className="admin-button admin-button-quiet" type="button" onClick={() => void loadEvents()}>
                  <CalendarDays size={16} /> Actualizar lista
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="event-list-section">
          <div className="list-heading">
            <div><p className="admin-eyebrow">CONTENIDO PÚBLICO</p><h2>Eventos <span>{events.length}</span></h2></div>
            <button className="admin-button admin-button-primary" type="button" onClick={startCreating}>
              <Plus size={16} /> Nuevo evento
            </button>
          </div>
          {loading ? (
            <div className="admin-panel no-events"><div className="admin-spinner" /><p>Cargando eventos…</p></div>
          ) : events.length === 0 ? (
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
                    <button className="admin-button admin-button-quiet" type="button" onClick={() => startEditing(event)} aria-label={`Editar ${event.title}`}>
                      <Pencil size={16} /> Editar
                    </button>
                    <button className="admin-button admin-button-danger" type="button" onClick={() => deleteEvent(event)} aria-label={`Eliminar ${event.title}`}>
                      <Trash2 size={16} /> Eliminar
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
      <footer className="admin-footer">
        <span>EventsMC Studios · solicitudes procesadas por GitHub Actions</span>
        <a href="./" rel="noreferrer">Volver a la página pública <ExternalLink size={13} /></a>
      </footer>
    </main>
  );
}

export default AdminApp;
