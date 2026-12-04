import { useEffect, useMemo, useState } from "react";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { getDownloadURL, ref } from "firebase/storage";
import {
  ArrowDownToLine,
  ArrowRight,
  CalendarDays,
  Check,
  Code2,
  ExternalLink,
  Gamepad2,
  Menu,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import { db, storage } from "./firebase";
import { CATEGORIES, type StudioEvent } from "./types";

const DISCORD_URL = "https://discord.gg/bM5J9gWkH5";
const LAUNCHER_URL =
  "https://www.dropbox.com/scl/fi/u8yxyrtym1d4hcnh7rdux/EventsMC-Launcher-Setup.exe?rlkey=bxz505g7r6pskpss4pc5wd5f3&st=r0ww08t3&dl=1";
const PUBLIC_ASSETS = `${import.meta.env.BASE_URL}images/`;
const categories = [{ id: "todos", label: "Todos" }, ...CATEGORIES];

type FirebaseEvent = Omit<StudioEvent, "id">;

function formattedDate(value: string) {
  const date = new Date(`${value}T12:00:00`);
  return new Intl.DateTimeFormat("es", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function App() {
  const [events, setEvents] = useState<StudioEvent[]>([]);
  const [activeCategory, setActiveCategory] = useState("todos");
  const [eventsLoading, setEventsLoading] = useState(true);
  const [firebaseError, setFirebaseError] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [eventImages, setEventImages] = useState<Record<string, string>>({});
  const [christmas, setChristmas] = useState(() => new Date().getMonth() === 11);

  useEffect(() => {
    document.title = "EventsMC Studios — Eventos y comunidad Minecraft";
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setChristmas(new Date().getMonth() === 11);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!db) {
      setEventsLoading(false);
      return;
    }
    const publicEvents = query(
      collection(db, "events"),
      where("status", "==", "published"),
      orderBy("date", "asc"),
    );
    return onSnapshot(
      publicEvents,
      (snapshot) => {
        setEvents(
          snapshot.docs.map((event) => ({ id: event.id, ...(event.data() as FirebaseEvent) })),
        );
        setEventsLoading(false);
        setFirebaseError("");
      },
      () => {
        setEventsLoading(false);
        setFirebaseError("No se pudieron cargar los eventos. Inténtalo de nuevo más tarde.");
      },
    );
  }, []);

  useEffect(() => {
    let current = true;
    const pending = events.filter((event) => event.status === "published" && event.imagePath);
    Promise.all(
      pending.map(async (event) => {
        if (!storage || eventImages[event.id]) return null;
        try {
          return [event.id, await getDownloadURL(ref(storage, event.imagePath))] as const;
        } catch {
          return null;
        }
      }),
    ).then((urls) => {
      if (!current) return;
      setEventImages((existing) => {
        const next = { ...existing };
        urls.forEach((item) => {
          if (item) next[item[0]] = item[1];
        });
        return next;
      });
    });
    return () => {
      current = false;
    };
  }, [events, eventImages]);

  const visibleEvents = useMemo(
    () =>
      events.filter((event) => {
        const upcoming = new Date(`${event.date}T23:59:59`) >= new Date();
        return upcoming && (activeCategory === "todos" || event.category === activeCategory);
      }),
    [events, activeCategory],
  );

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="container header-content">
          <a className="brand" href="#inicio" aria-label="EventsMC Studios, inicio">
            <img
              className={`brand-mark${christmas ? " brand-mark-holiday" : ""}`}
              src={`${PUBLIC_ASSETS}${christmas ? "logo-gorro.webp" : "nuevo_logo.png"}`}
              alt=""
            />
            <span className="brand-type">
              <strong>EventsMC</strong>
              <span>STUDIOS</span>
            </span>
          </a>
          <button
            className="menu-toggle icon-button"
            type="button"
            aria-label={mobileMenu ? "Cerrar menú" : "Abrir menú"}
            onClick={() => setMobileMenu((open) => !open)}
          >
            {mobileMenu ? <X size={20} /> : <Menu size={20} />}
          </button>
          <nav className={`main-nav${mobileMenu ? " nav-open" : ""}`} aria-label="Principal">
            <a href="#eventos" onClick={() => setMobileMenu(false)}>Eventos</a>
            <a href="#launcher" onClick={() => setMobileMenu(false)}>Launcher</a>
            <a href="#ayuda" onClick={() => setMobileMenu(false)}>Organiza tu evento</a>
          </nav>
          <a className="button button-light header-download" href={LAUNCHER_URL} target="_blank" rel="noopener noreferrer">
            <ArrowDownToLine size={16} /> Descargar launcher
          </a>
        </div>
      </header>

      <main>
        <section className="hero container" id="inicio">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-line" /> MINECRAFT · EVENTOS · COMUNIDAD</div>
            <h1>Tu próxima aventura <span>empieza aquí.</span></h1>
            <p>Eventos para jugar juntos, crear recuerdos y llevar Minecraft más allá. Descubre lo que viene y encuentra tu próximo plan.</p>
            <div className="hero-actions">
              <a className="button button-light" href="#eventos">Explorar eventos <ArrowRight size={16} /></a>
              <a className="button button-outline" href={DISCORD_URL} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} /> Nuestro Discord</a>
            </div>
            <div className="hero-proof"><span><Check size={15} /> Comunidad activa</span><span><Check size={15} /> Eventos para todos</span></div>
          </div>
          <div className="hero-visual">
            <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
            <div className="hero-glow" />
            <img className="hero-logo" src={`${PUBLIC_ASSETS}studio.png`} alt="EventsMC Studios" />
            <div className="floating-card"><span className="floating-icon"><Sparkles size={16} /></span><span><b>La aventura te espera</b><small>Juega. Comparte. Repite.</small></span></div>
            <span className="visual-caption">CREAMOS MOMENTOS</span>
          </div>
        </section>

        <section className="trust-strip container" aria-label="Nuestra comunidad">
          <div><span className="trust-icon"><Gamepad2 size={19} /></span><span><b>Hecho para jugar</b><small>Eventos de Minecraft</small></span></div>
          <div><span className="trust-icon"><CalendarDays size={18} /></span><span><b>Nuevas aventuras</b><small>Siempre hay algo en camino</small></span></div>
          <div><span className="trust-icon"><MessageCircle size={18} /></span><span><b>Una comunidad</b><small>Ven a formar parte</small></span></div>
        </section>

        <section className="section container" id="eventos">
          <div className="section-heading">
            <div><span className="section-kicker">ENCUENTRA TU PRÓXIMA AVENTURA</span><h2>Próximos eventos</h2></div>
            <p>Elige tu categoría y prepárate para entrar al juego.</p>
          </div>
          <div className="category-list" role="tablist" aria-label="Categorías de eventos">
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={activeCategory === category.id}
                className={`category-chip${activeCategory === category.id ? " selected" : ""}`}
                onClick={() => setActiveCategory(category.id)}
              >
                {category.label}
              </button>
            ))}
          </div>
          {firebaseError && <p className="inline-error" role="alert">{firebaseError}</p>}
          {eventsLoading ? (
            <div className="loading-grid" aria-label="Cargando eventos"><div /><div /><div /></div>
          ) : visibleEvents.length > 0 ? (
            <div className="event-grid">
              {visibleEvents.map((event) => (
                <article className="event-card" key={event.id}>
                  <div className="event-image">
                    {eventImages[event.id] ? <img src={eventImages[event.id]} alt={`Imagen promocional de ${event.title}`} /> : <div className="image-placeholder"><Sparkles size={34} /><span>EVENTSMC STUDIOS</span></div>}
                    <span className="event-category"><Tag size={12} /> {CATEGORIES.find((item) => item.id === event.category)?.label ?? "Evento"}</span>
                  </div>
                  <div className="event-body">
                    <div className="event-date"><CalendarDays size={14} /> {formattedDate(event.date)}</div>
                    <h3>{event.title}</h3>
                    <p>{event.description}</p>
                    <div className="event-card-footer">
                      <span className="event-status"><span /> Próximamente</span>
                      {event.launcherCode && <span className="launcher-code"><Code2 size={13} /> {event.launcherCode}</span>}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-events">
              <span className="empty-icon"><CalendarDays size={23} /></span>
              <h3>{events.length === 0 ? "Se vienen nuevas aventuras" : "No hay eventos en esta categoría"}</h3>
              <p>{events.length === 0 ? "Aún no hay eventos publicados. Únete a Discord para enterarte de las novedades." : "Prueba otra categoría para descubrir más eventos."}</p>
              <a className="text-link" href={DISCORD_URL} target="_blank" rel="noopener noreferrer">Visitar Discord <ExternalLink size={14} /></a>
            </div>
          )}
        </section>

        <section className="launcher-section">
          <div className="container launcher-content" id="launcher">
            <div className="launcher-art">
              <div className="launcher-card"><span className="launcher-icon-box"><img src={`${PUBLIC_ASSETS}logo-negro.png`} alt="" /></span><span>EVENTSMC<br /><b>LAUNCHER</b></span></div>
              <div className="launcher-orbit" />
            </div>
            <div className="launcher-copy">
              <span className="section-kicker">LISTO PARA JUGAR</span>
              <h2>Todo empieza con<br />un solo clic.</h2>
              <p>Descarga EventsMC Launcher para preparar tus instancias, unirte a los eventos y volver a jugar con la comunidad.</p>
              <div className="launcher-features">
                <span><Check size={15} /> Instancias de Minecraft en un solo lugar</span>
                <span><Check size={15} /> Diseñado para la comunidad EventsMC</span>
                <span><Check size={15} /> Instalador para Windows</span>
              </div>
              <a className="button button-light" href={LAUNCHER_URL} target="_blank" rel="noopener noreferrer"><ArrowDownToLine size={16} /> Descargar para Windows</a>
              <p className="launcher-safety"><ShieldCheck size={15} /> El instalador no incluye firma digital ni hash publicado para verificarlo. El enlace se conserva del material recibido; no podemos confirmar la integridad del archivo.</p>
            </div>
          </div>
        </section>

        <section className="section help-section container" id="ayuda">
          <div className="help-card">
            <div className="help-mark"><MessageCircle size={23} /></div>
            <div className="help-copy">
              <span className="section-kicker">¿TIENES UNA IDEA?</span>
              <h2>Hagamos tu evento realidad.</h2>
              <p>Si quieres que te ayudemos con tu evento, abre un ticket en el servidor oficial de Discord. Nuestro equipo te ayudará a darle forma.</p>
            </div>
            <a className="button button-light" href={DISCORD_URL} target="_blank" rel="noopener noreferrer">Abrir ticket en Discord <ArrowRight size={16} /></a>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-content">
          <a className="footer-brand" href="#inicio"><img src={`${PUBLIC_ASSETS}${christmas ? "logo-gorro.webp" : "nuevo_logo.png"}`} alt="" /><span>© {new Date().getFullYear()} EventsMC Studios</span></a>
          <div className="footer-links"><a href={DISCORD_URL} target="_blank" rel="noopener noreferrer">Discord <ExternalLink size={12} /></a></div>
        </div>
      </footer>
    </div>
  );
}

export default App;
