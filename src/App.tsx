import { useEffect, useMemo, useState } from "react";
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
  Users,
  X,
} from "lucide-react";
import { CATEGORIES, type StudioEvent } from "./types";

const DISCORD_URL = "https://discord.gg/bM5J9gWkH5";
const APPLICATIONS_URL =
  "https://script.google.com/macros/s/AKfycbxRyoVj0loDAe9I7rXQp2VS21l4pEsx7JRCuUzPBzNhUUit2BZZhw5LZ00UTiToe69FZQ/exec";
const LAUNCHER_URL =
  "https://www.dropbox.com/scl/fi/u8yxyrtym1d4hcnh7rdux/EventsMC-Launcher-Setup.exe?rlkey=bxz505g7r6pskpss4pc5wd5f3&st=r0ww08t3&dl=1";
const PUBLIC_ASSETS = `${import.meta.env.BASE_URL}images/`;
const EVENTS_URL = `${import.meta.env.BASE_URL}data/events.json`;
const categories = [{ id: "todos", label: "Todos" }, ...CATEGORIES];
const applicationRoles = [
  "Admin",
  "Staff",
  "Helper",
  "Builder",
  "Modelador 3D",
  "Texturizador",
  "Director creativo / developer de eventos",
];

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function isPublicImageUrl(value: string) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

function isStudioEvent(value: unknown): value is StudioEvent {
  if (!value || typeof value !== "object") return false;
  return (
    "id" in value &&
    typeof value.id === "string" &&
    /^[a-z0-9][a-z0-9-]{0,63}$/.test(value.id) &&
    "title" in value &&
    typeof value.title === "string" &&
    "description" in value &&
    typeof value.description === "string" &&
    "date" in value &&
    typeof value.date === "string" &&
    isValidDate(value.date) &&
    "category" in value &&
    typeof value.category === "string" &&
    CATEGORIES.some((category) => category.id === value.category) &&
    "launcherCode" in value &&
    typeof value.launcherCode === "string" &&
    "imageUrl" in value &&
    typeof value.imageUrl === "string" &&
    isPublicImageUrl(value.imageUrl)
  );
}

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
  const [eventsError, setEventsError] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [christmas, setChristmas] = useState(() => new Date().getMonth() === 11);
  const [cookieNoticeOpen, setCookieNoticeOpen] = useState(false);

  useEffect(() => {
    document.title = "EventsMC Studios — Eventos y comunidad Minecraft";
  }, []);

  useEffect(() => {
    try {
      setCookieNoticeOpen(window.localStorage.getItem("eventsmc-cookie-notice-v1") !== "ack");
    } catch {
      setCookieNoticeOpen(true);
    }
  }, []);

  useEffect(() => {
    const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!favicon) return;
    favicon.href = `${PUBLIC_ASSETS}${christmas ? "logo-gorro.webp" : "nuevo_logo.png"}`;
    favicon.type = christmas ? "image/webp" : "image/png";
  }, [christmas]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setChristmas(new Date().getMonth() === 11);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    let latestRequest = 0;
    const loadEvents = async () => {
      const requestId = ++latestRequest;
      try {
        const response = await fetch(`${EVENTS_URL}?t=${Date.now()}`, { cache: "no-store" });
        if (!response.ok) throw new Error(`Event data request failed: ${response.status}`);
        const data: unknown = await response.json();
        if (!Array.isArray(data) || !data.every(isStudioEvent)) {
          throw new Error("Event data is invalid.");
        }
        if (!active || requestId !== latestRequest) return;
        setEvents([...data].sort((a, b) => a.date.localeCompare(b.date)));
        setEventsError("");
      } catch {
        if (!active || requestId !== latestRequest) return;
        setEventsError("No se pudieron cargar los eventos. Inténtalo de nuevo más tarde.");
      } finally {
        if (active && requestId === latestRequest) setEventsLoading(false);
      }
    };

    void loadEvents();
    const timer = window.setInterval(() => void loadEvents(), 30_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const visibleEvents = useMemo(
    () =>
      events.filter((event) => {
        const upcoming = new Date(`${event.date}T23:59:59`) >= new Date();
        return upcoming && (activeCategory === "todos" || event.category === activeCategory);
      }),
    [events, activeCategory],
  );

  const acknowledgeCookieNotice = () => {
    try {
      window.localStorage.setItem("eventsmc-cookie-notice-v1", "ack");
    } finally {
      setCookieNoticeOpen(false);
    }
  };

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
            <a href="#postulaciones" onClick={() => setMobileMenu(false)}>Postulaciones</a>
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
          {eventsError && <p className="inline-error" role="alert">{eventsError}</p>}
          {eventsLoading ? (
            <div className="loading-grid" aria-label="Cargando eventos"><div /><div /><div /></div>
          ) : visibleEvents.length > 0 ? (
            <div className="event-grid">
              {visibleEvents.map((event) => (
                <article className="event-card" key={event.id}>
                  <div className="event-image">
                    {event.imageUrl ? <img src={event.imageUrl} alt={`Imagen promocional de ${event.title}`} loading="lazy" referrerPolicy="no-referrer" /> : <div className="image-placeholder"><Sparkles size={34} /><span>EVENTSMC STUDIOS</span></div>}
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

        <section className="section applications-section container" id="postulaciones">
          <div className="applications-card">
            <div className="applications-heading">
              <span className="applications-mark"><Users size={23} /></span>
              <div>
                <span className="section-kicker">FORMA PARTE DEL EQUIPO</span>
                <h2>Únete al equipo</h2>
                <p>Buscamos personas para crear y organizar eventos de Minecraft Java.</p>
              </div>
            </div>
            <div className="application-roles" aria-label="Puestos disponibles">
              {applicationRoles.map((role) => <span key={role}>{role}</span>)}
            </div>
            {APPLICATIONS_URL ? (
              <a className="button button-light" href={APPLICATIONS_URL} target="_blank" rel="noopener noreferrer">
                Ver puestos y postular <ExternalLink size={15} />
              </a>
            ) : (
              <span className="button button-disabled" aria-disabled="true">Portal de postulaciones no disponible</span>
            )}
            <p className="applications-note">
              El formulario externo requiere iniciar sesión con Google. Si eres menor de 18 años, se solicitará una declaración de permiso de tu tutor/a; esta no es una verificación independiente.
            </p>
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
          <div className="footer-links">
            <a href={`${import.meta.env.BASE_URL}legal.html#privacidad`}>Privacidad</a>
            <a href={`${import.meta.env.BASE_URL}legal.html#cookies`}>Cookies</a>
            <a href={`${import.meta.env.BASE_URL}legal.html#terminos`}>Términos</a>
            <a href={DISCORD_URL} target="_blank" rel="noopener noreferrer">Discord <ExternalLink size={12} /></a>
          </div>
        </div>
      </footer>
      {cookieNoticeOpen && (
        <aside className="cookie-notice" aria-label="Aviso de cookies">
          <div>
            <strong>Cookies y almacenamiento</strong>
            <p>Este sitio no usa cookies de seguimiento. Google puede usar cookies necesarias para iniciar sesión en el portal de postulaciones. Guardamos esta preferencia en tu navegador.</p>
            <a href={`${import.meta.env.BASE_URL}legal.html#cookies`}>Leer política de cookies</a>
          </div>
          <button className="button button-light" type="button" onClick={acknowledgeCookieNotice}>Aceptar necesarias</button>
        </aside>
      )}
    </div>
  );
}

export default App;
