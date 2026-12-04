import { useEffect, useState, type FormEvent } from "react";
import {
  browserSessionPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { ref, uploadBytes } from "firebase/storage";
import {
  ImagePlus,
  LockKeyhole,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { auth, functions } from "./firebase-admin";
import { db, isFirebaseConfigured, storage } from "./firebase";
import { CATEGORIES, type EventInput, type StudioEvent } from "./types";

const PUBLIC_ASSETS = `${import.meta.env.BASE_URL}images/`;
type FirebaseEvent = Omit<StudioEvent, "id">;
type SaveEventResult = { id: string };

function formattedDate(value: string) {
  return new Intl.DateTimeFormat("es", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}

function AdminApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(Boolean(auth));
  const [isAdmin, setIsAdmin] = useState(false);
  const [roleLoading, setRoleLoading] = useState(false);
  const [events, setEvents] = useState<StudioEvent[]>([]);
  const [editing, setEditing] = useState<StudioEvent | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Gestión de eventos | EventsMC Studios";
  }, []);

  useEffect(() => {
    if (!auth) {
      setAuthLoading(false);
      return;
    }
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setIsAdmin(false);
      setError("");
      if (!currentUser) {
        setAuthLoading(false);
        setRoleLoading(false);
        return;
      }
      setRoleLoading(true);
      try {
        const token = await currentUser.getIdTokenResult();
        if (active) setIsAdmin(token.claims.admin === true);
      } catch {
        if (active) setError("No se pudieron comprobar los permisos de esta cuenta.");
      } finally {
        if (active) {
          setAuthLoading(false);
          setRoleLoading(false);
        }
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!isAdmin || !db) {
      setEvents([]);
      return;
    }
    return onSnapshot(
      query(collection(db, "events"), orderBy("date", "asc")),
      (snapshot) => {
        setEvents(
          snapshot.docs.map((document) => ({
            id: document.id,
            ...(document.data() as FirebaseEvent),
          })),
        );
        setError("");
      },
      () => setError("No se pudieron cargar los eventos. Comprueba los permisos del administrador."),
    );
  }, [isAdmin]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!auth) return;
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      await setPersistence(auth, browserSessionPersistence);
      await signInWithEmailAndPassword(
        auth,
        String(form.get("email") ?? "").trim(),
        String(form.get("password") ?? ""),
      );
    } catch {
      setError("No se pudo iniciar sesión. Revisa el correo y la contraseña.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !isAdmin || !functions || !storage) return;
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const file = form.get("image");
    try {
      let imagePath = editing?.imagePath ?? "";
      if (file instanceof File && file.size > 0) {
        if (file.size > 5 * 1024 * 1024) throw new Error("La imagen debe pesar 5 MB o menos.");
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
          throw new Error("Usa una imagen JPG, PNG o WebP.");
        }
        const extension = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
        const imageRef = ref(storage, `events/${user.uid}/${crypto.randomUUID()}.${extension}`);
        await uploadBytes(imageRef, file, { contentType: file.type });
        imagePath = imageRef.fullPath;
      }
      const input: EventInput = {
        ...(editing ? { id: editing.id } : {}),
        title: String(form.get("title") ?? "").trim(),
        description: String(form.get("description") ?? "").trim(),
        date: String(form.get("date") ?? ""),
        category: String(form.get("category") ?? "comunidad") as EventInput["category"],
        launcherCode: String(form.get("launcherCode") ?? "").trim(),
        imagePath,
        status: form.get("status") === "published" ? "published" : "draft",
      };
      await httpsCallable<EventInput, SaveEventResult>(functions, "saveEvent")(input);
      setEditing(null);
      setFormKey((key) => key + 1);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar el evento.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    if (!functions || !window.confirm("¿Eliminar este evento de forma permanente?")) return;
    setBusy(true);
    setError("");
    try {
      await httpsCallable<{ id: string }, { success: boolean }>(functions, "deleteEvent")({ id });
    } catch {
      setError("No se pudo eliminar el evento.");
    } finally {
      setBusy(false);
    }
  }

  function editEvent(event: StudioEvent) {
    setEditing(event);
    setFormKey((key) => key + 1);
    window.setTimeout(() => {
      document.getElementById("event-form")?.scrollIntoView({ behavior: "smooth" });
    }, 0);
  }

  function resetForm() {
    setEditing(null);
    setFormKey((key) => key + 1);
    setError("");
  }

  return (
    <div className="admin-site">
      <header className="admin-site-header">
        <div className="container">
          <a className="brand" href="/" aria-label="EventsMC Studios">
            <img className="brand-mark" src={`${PUBLIC_ASSETS}nuevo_logo.png`} alt="" />
            <span className="brand-type"><strong>EventsMC</strong><span>STUDIOS</span></span>
          </a>
        </div>
      </header>

      <main className="admin-page">
        <div className="admin-intro">
          <span className="section-kicker">ACCESO RESTRINGIDO</span>
          <h1>Gestión de eventos</h1>
          <p>Administra borradores, imágenes promocionales, fechas y códigos del launcher.</p>
        </div>

        {!isFirebaseConfigured ? (
          <div className="admin-panel admin-message">
            <ShieldCheck size={25} />
            <p>Este sitio aún no está conectado al proyecto. Completa la configuración de la guía de instalación.</p>
          </div>
        ) : authLoading || roleLoading ? (
          <div className="admin-panel admin-message"><p>Comprobando acceso…</p></div>
        ) : !user ? (
          <form className="admin-panel admin-form admin-login" onSubmit={handleLogin}>
            <h2><LockKeyhole size={17} /> Inicia sesión</h2>
            <label>Correo electrónico<input name="email" type="email" autoComplete="username" required /></label>
            <label>Contraseña<input name="password" type="password" autoComplete="current-password" required /></label>
            {error && <p className="admin-error" role="alert">{error}</p>}
            <button className="button button-light" type="submit" disabled={busy}>
              <LockKeyhole size={15} /> {busy ? "Ingresando…" : "Entrar"}
            </button>
            <p className="admin-help">Solo las cuentas autorizadas por EventsMC pueden gestionar el contenido.</p>
          </form>
        ) : !isAdmin ? (
          <div className="admin-panel admin-message">
            <ShieldCheck size={25} />
            <p>Esta cuenta no tiene autorización para gestionar eventos.</p>
            {error && <p className="admin-error" role="alert">{error}</p>}
            <button className="button button-outline" type="button" onClick={() => auth && void signOut(auth)}>Cerrar sesión</button>
          </div>
        ) : (
          <section className="admin-workspace">
            <div className="admin-toolbar">
              <span>Sesión iniciada: {user.email}</span>
              <button className="admin-logout" type="button" onClick={() => auth && void signOut(auth)}>Cerrar sesión</button>
            </div>
            <div className="admin-panel">
              <form key={`${editing?.id ?? "new"}-${formKey}`} id="event-form" className="admin-form" onSubmit={handleSave}>
                <h2 className="admin-form-heading">{editing ? "Editar evento" : "Crear evento"}</h2>
                <label>Título<input name="title" defaultValue={editing?.title ?? ""} maxLength={120} required /></label>
                <label>Descripción<textarea name="description" defaultValue={editing?.description ?? ""} maxLength={2000} rows={4} required /></label>
                <div className="form-row">
                  <label>Fecha<input name="date" type="date" defaultValue={editing?.date ?? ""} required /></label>
                  <label>Categoría<select name="category" defaultValue={editing?.category ?? "comunidad"}>{CATEGORIES.map((category) => <option value={category.id} key={category.id}>{category.label}</option>)}</select></label>
                </div>
                <label>Código del launcher<input name="launcherCode" defaultValue={editing?.launcherCode ?? ""} maxLength={80} placeholder="Opcional" /></label>
                <label className="upload-field"><ImagePlus size={16} /> Imagen promocional<input name="image" type="file" accept="image/png,image/jpeg,image/webp" required={!editing?.imagePath} /><small>JPG, PNG o WebP · máximo 5 MB</small></label>
                <label>Publicación<select name="status" defaultValue={editing?.status ?? "draft"}><option value="draft">Guardar como borrador</option><option value="published">Publicar en la web</option></select></label>
                {error && <p className="admin-error" role="alert">{error}</p>}
                <div className="form-actions">
                  <button className="button button-outline" type="button" onClick={resetForm}>Cancelar</button>
                  <button className="button button-light" type="submit" disabled={busy}><Plus size={15} /> {busy ? "Guardando…" : editing ? "Guardar cambios" : "Crear evento"}</button>
                </div>
              </form>

              <div className="admin-event-list">
                <h2>Eventos existentes</h2>
                {error && <p className="admin-error" role="alert">{error}</p>}
                {events.length === 0 ? <p className="admin-empty">Aún no hay eventos.</p> : events.map((item) => (
                  <div className="admin-event-row" key={item.id}>
                    <span><b>{item.title}</b><small>{formattedDate(item.date)} · {item.status === "published" ? "Publicado" : "Borrador"}</small></span>
                    <div className="admin-event-actions">
                      <button className="text-button" type="button" onClick={() => editEvent(item)}>Editar</button>
                      <button className="text-button danger" type="button" disabled={busy} onClick={() => void handleDelete(item.id)}><Trash2 size={13} /> Eliminar</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default AdminApp;
