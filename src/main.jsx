import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import { ArrowDown, CalendarDays, Clock3, MapPin, Music2, Pause, Play, Send, Users, Camera, Check, AlertCircle, LoaderCircle, PencilLine } from "lucide-react";
import "./style.css";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = SUPABASE_URL && SUPABASE_KEY ? createClient(SUPABASE_URL, SUPABASE_KEY) : null;
const EVENT_DATE = new Date("2026-12-26T13:00:00-03:00");

function App() {
  const [now, setNow] = useState(Date.now());
  const [session, setSession] = useState(null);
  const [guest, setGuest] = useState(null);
  const [guests, setGuests] = useState([]);
  const [name, setName] = useState("");
  const [contribution, setContribution] = useState("");
  const [step, setStep] = useState("rsvp");
  const [loading, setLoading] = useState(false);
  const [listLoading, setListLoading] = useState(true);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioReady, setAudioReady] = useState(false);
  const [photos, setPhotos] = useState([]);
  const [songs, setSongs] = useState([]);
const [songTitle, setSongTitle] = useState("");
const [songArtist, setSongArtist] = useState("");
const [songsLoading, setSongsLoading] = useState(false);
const [songSubmitting, setSongSubmitting] = useState(false);
const [photosLoading, setPhotosLoading] = useState(false);
const [photoUploading, setPhotoUploading] = useState(false);
  const [adminEmail, setAdminEmail] = useState("");
const [adminPassword, setAdminPassword] = useState("");
const [showAdminLogin, setShowAdminLogin] = useState(false);
const [adminLoading, setAdminLoading] = useState(false);

const isAdmin = session?.user?.app_metadata?.role === "admin";

  const countdown = useMemo(() => {
    const distance = Math.max(0, EVENT_DATE.getTime() - now);
    return {
      days: Math.floor(distance / 86400000),
      hours: Math.floor((distance % 86400000) / 3600000),
      minutes: Math.floor((distance % 3600000) / 60000),
      seconds: Math.floor((distance % 60000) / 1000),
      passed: now >= EVENT_DATE.getTime()
    };
  }, [now]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!supabase) { setListLoading(false); return; }
    let active = true;
    async function init() {
      const { data: { session: current } } = await supabase.auth.getSession();
      if (!current) {
        const { data, error } = await supabase.auth.signInAnonymously();
        if (error) {
          if (active) setMessage({ type: "error", text: `Error de Supabase: ${error.message}` });
          return;
        }
        if (active) setSession(data.session);
      } else if (active) setSession(current);
    }
    init();
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, current) => {
      if (active) setSession(current);
    });
    return () => { active = false; authListener.subscription.unsubscribe(); };
  }, []);

  async function loadGuests() {
    if (!supabase) return;
    setListLoading(true);
    const { data, error } = await supabase
      .from("guests")
      .select("id, full_name, contribution, created_at")
      .order("created_at", { ascending: true });
    if (error) setMessage({ type: "error", text: "No se pudo cargar la lista de invitados." });
    else setGuests(data || []);
    setListLoading(false);
  }

  useEffect(() => {
    if (!supabase || !session) return;
    let active = true;
    async function loadOwn() {
      const { data, error } = await supabase.from("guests").select("id, full_name, contribution").eq("owner_id", session.user.id).maybeSingle();
      if (!active) return;
      if (!error && data) {
        setGuest(data); setName(data.full_name); setContribution(data.contribution || ""); setStep("contribution");
      }
      loadGuests();
    }
    loadOwn();
    const channel = supabase.channel("guest-list-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "guests" }, () => loadGuests())
      .subscribe();
    return () => { active = false; supabase.removeChannel(channel); };
  }, [session]);

  function showMessage(type, text) {
    setMessage({ type, text });
    window.setTimeout(() => setMessage({ type: "", text: "" }), 5000);
  }
  async function adminLogin(e) {
  e.preventDefault();
  setAdminLoading(true);

  const { data, error } = await supabase.auth.signInWithPassword({
    email: adminEmail,
    password: adminPassword
  });

  setAdminLoading(false);

  if (error) {
    return showMessage("error", "Correo o contraseña incorrectos.");
  }

  if (data.user.app_metadata?.role !== "admin") {
    await supabase.auth.signOut();
    return showMessage("error", "No tenés permisos de administrador.");
  }

  setAdminPassword("");
  setShowAdminLogin(false);
  showMessage("success", "Modo administrador activado.");
}

async function adminLogout() {
  await supabase.auth.signOut();
  setShowAdminLogin(false);
  setAdminPassword("");
  showMessage("success", "Sesión cerrada.");
}

async function deletePhoto(fileName) {
  if (!isAdmin) return;

  const confirmed = window.confirm("¿Seguro que querés eliminar esta foto?");
  if (!confirmed) return;

  const { error } = await supabase.storage
    .from("fotos.")
    .remove([fileName]);

  if (error) {
    return showMessage("error", "No se pudo eliminar la foto.");
  }

  showMessage("success", "Foto eliminada correctamente.");
  await loadPhotos();
}
async function loadPhotos() {
  if (!supabase) return;

  setPhotosLoading(true);

  const { data, error } = await supabase.storage
    .from("fotos.")
    .list("", {
      limit: 100,
      sortBy: { column: "created_at", order: "desc" }
    });

  if (error) {
    showMessage("error", "No se pudieron cargar las fotos.");
  } else {
    const loadedPhotos = (data || [])
      .filter(file => file.name && !file.name.startsWith("."))
      .map(file => ({
        name: file.name,
        url: supabase.storage.from("fotos.").getPublicUrl(file.name).data.publicUrl
      }));

    setPhotos(loadedPhotos);
  }

  setPhotosLoading(false);
}

async function loadSongs() {
  if (!supabase) return;

  setSongsLoading(true);

  const { data, error } = await supabase
    .from("songs")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) {
    showMessage("error", "No se pudieron cargar las canciones.");
  } else {
    setSongs(data || []);
  }

  setSongsLoading(false);
}

async function addSong(e) {
  e.preventDefault();

  if (!songTitle.trim() || !songArtist.trim()) {
    return showMessage("error", "Completá la canción y el artista.");
  }

  setSongSubmitting(true);

  const { error } = await supabase
    .from("songs")
    .insert({
      title: songTitle.trim(),
      artist: songArtist.trim()
    });

  setSongSubmitting(false);

  if (error) {
  console.error("Error al agregar canción:", error);
  return showMessage("error", error.message);
}

  setSongTitle("");
  setSongArtist("");

  showMessage("success", "¡Canción agregada!");
  await loadSongs();
}

async function uploadPhoto(e) {
  const file = e.target.files?.[0];
  e.target.value = "";

  if (!file) return;

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    return showMessage("error", "Elegí una foto JPG, PNG o WEBP.");
  }

  if (file.size > 8 * 1024 * 1024) {
    return showMessage("error", "La foto no puede superar los 8 MB.");
  }

  if (!supabase || !session) {
    return showMessage("error", "Esperá a que se conecte la página.");
  }

  setPhotoUploading(true);

  const extension = file.name.split(".").pop().toLowerCase();
  const fileName = `${Date.now()}-${crypto.randomUUID()}.${extension}`;

  const { error } = await supabase.storage
    .from("fotos.")
    .upload(fileName, file, { contentType: file.type });

  setPhotoUploading(false);

  if (error) {
    return showMessage("error", `Error al subir: ${error.message}`);
  }

  showMessage("success", "¡Foto subida correctamente!");
  await loadPhotos();
}

useEffect(() => {
  if (!session) return;

  loadPhotos();
  loadSongs();

  const channel = supabase
    .channel("song-list-live")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "songs"
      },
      () => {
        loadSongs();
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}, [session]);

  async function confirmAttendance(e) {
    e.preventDefault();
    const cleanName = name.trim().replace(/\s+/g, " ");
    if (cleanName.length < 3) return showMessage("error", "Escribí tu nombre y apellido.");
    if (!supabase || !session) return showMessage("error", "La base de datos todavía no está conectada.");
    setLoading(true);
    const { data, error } = await supabase.from("guests").insert({
      owner_id: session.user.id,
      full_name: cleanName,
      contribution: ""
    }).select("id, full_name, contribution").single();
    setLoading(false);
    if (error) {
      if (error.code === "23505") return showMessage("error", "Ese nombre ya figura en la lista. Si sos vos, usá el mismo dispositivo donde confirmaste.");
      return showMessage("error", "No se pudo guardar la confirmación. Probá nuevamente.");
    }
    setGuest(data); setStep("contribution"); setContribution("");
    showMessage("success", "¡Confirmación guardada! Ahora contanos qué podés traer.");
    loadGuests();
  }

  async function saveContribution(e) {
    e.preventDefault();
    if (!guest || !supabase) return;
    setLoading(true);
    const cleanName = name.trim().replace(/\s+/g, " ");
    if (cleanName.length < 3) { setLoading(false); return showMessage("error", "Escribí tu nombre y apellido."); }
    const { data, error } = await supabase.from("guests")
      .update({ full_name: cleanName, contribution: contribution.trim() })
      .eq("id", guest.id)
      .select("id, full_name, contribution")
      .single();
    setLoading(false);
    if (error) return showMessage("error", "No se pudo guardar el aporte. Intentá otra vez.");
    setGuest(data); setStep("done");
    showMessage("success", "¡Listo! Tu aporte quedó guardado.");
    loadGuests();
  }

  function editOwnResponse() {
    setStep("contribution");
    setMessage({ type: "", text: "" });
    document.getElementById("confirmacion")?.scrollIntoView({ behavior: "smooth" });
  }

  function scrollTo(id) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }

  function toggleAudio() {
    const audio = document.getElementById("event-audio");
    if (!audio) return;
    if (!audioReady) return showMessage("error", "Todavía no se agregó un archivo de música.");
    if (audio.paused) {
      audio.play().then(() => setAudioPlaying(true)).catch(() => showMessage("error", "No se pudo reproducir el audio."));
    } else {
      audio.pause(); setAudioPlaying(false);
    }
  }

  useEffect(() => {
    const audio = document.getElementById("event-audio");
    if (!audio) return;
    const onEnd = () => setAudioPlaying(false);
    audio.addEventListener("ended", onEnd);
    return () => audio.removeEventListener("ended", onEnd);
  }, []);

  const dbReady = Boolean(supabase);
  return (
    <main>
      <nav className="nav">
        <a className="brand" href="#inicio">LQSE<span>.</span></a>
        <button className="nav-link" onClick={() => scrollTo("informacion")}>LA INVITACIÓN <ArrowDown size={14}/></button>
      </nav>

      <section className="hero" id="inicio">
        <div className="hero-grain" />
        <div className="hero-content">
          <p className="eyebrow"><span className="dot" /> ESTÁS INVITADO/A</p>
          <h1>LO QUE SALGA<br/><em>EL SABADOOOO</em></h1>
          <p className="hero-subtitle">Una tarde, una noche y buenos momentos.</p>
          <button className="primary-button" onClick={() => scrollTo("informacion")}>DESCUBRIR LA INVITACIÓN <ArrowDown size={16}/></button>
        </div>
        <div className="hero-bottom"><span>26.12.2026</span><span>MORENO · BUENOS AIRES</span></div>
      </section>

      <section className="countdown-section section-pad">
        <div className="section-kicker">01 / LA ESPERA</div>
        <div className="section-heading">
          <h2>{countdown.passed ? "HOY NOS VEMOS." : "EL TIEMPO CORRE."}</h2>
          <p>La cuenta regresiva empieza ahora.</p>
        </div>
        <div className="countdown">
          {[["DÍAS", countdown.days], ["HORAS", countdown.hours], ["MINUTOS", countdown.minutes], ["SEGUNDOS", countdown.seconds]].map(([label, value]) =>
            <div className="time-unit" key={label}><strong>{String(value).padStart(2, "0")}</strong><span>{label}</span></div>
          )}
        </div>
        <div className="countdown-line"><span /></div>
      </section>

      <section className="info-section section-pad" id="informacion">
        <div className="section-kicker">02 / LOS DATOS</div>
        <div className="info-layout">
          <div><h2>GUARDATE<br/><em>EL DÍA.</em></h2><p className="muted-copy">No hace falta mucho más que ganas de pasarla bien. El resto, lo vemos sobre la marcha.</p></div>
          <div className="info-cards">
            <div className="info-card"><CalendarDays/><div><span>FECHA</span><strong>Sábado 26 de diciembre, 2026</strong></div></div>
            <div className="info-card"><Clock3/><div><span>HORARIO</span><strong>Desde las 13:00 · hasta la noche</strong></div></div>
            <div className="info-card"><MapPin/><div><span>UBICACIÓN</span><strong>Moreno, Buenos Aires</strong><small>La dirección exacta se comparte por privado con los invitados.</small></div></div>
          </div>
        </div>
      </section>

      <section className="rsvp-section section-pad" id="confirmacion">
        <div className="section-kicker">03 / CONFIRMÁ TU LUGAR</div>
        <div className="rsvp-wrap">
          <div className="rsvp-copy"><h2>¿VENÍS<br/><em>O QUÉ?</em></h2><p>Confirmá tu asistencia y sumate a la lista.</p></div>
          <div className="form-panel">
            {!dbReady ? <div className="setup-warning"><AlertCircle/><div><strong>Base de datos pendiente</strong><p>La página ya está preparada, pero falta conectar las credenciales de Supabase para guardar respuestas.</p></div></div> :
              !session ? <div className="loading-state"><LoaderCircle className="spin"/> Preparando confirmación segura…</div> :
              step === "rsvp" ? <form onSubmit={confirmAttendance}>
                <label htmlFor="guest-name">NOMBRE Y APELLIDO</label>
                <input id="guest-name" value={name} onChange={e => setName(e.target.value)} placeholder="Cómo te llamás" maxLength={80} autoComplete="name" required />
                <button className="submit-button" disabled={loading}>{loading ? "GUARDANDO…" : "CONFIRMAR ASISTENCIA"} {loading ? <LoaderCircle className="spin"/> : <Check size={16}/>}</button>
                <p className="form-note">Solo se mostrará tu nombre en la lista de invitados.</p>
              </form> :
              step === "contribution" ? <form onSubmit={saveContribution}>
                <div className="form-success"><Check size={18}/> ASISTENCIA CONFIRMADA</div>
                <label htmlFor="guest-name-edit">NOMBRE Y APELLIDO</label>
                <input id="guest-name-edit" value={name} onChange={e => setName(e.target.value)} maxLength={80} required />
                <label htmlFor="contribution">¿QUÉ PODÉS TRAER?</label>
                <textarea id="contribution" value={contribution} onChange={e => setContribution(e.target.value)} placeholder="Algo para comer, tomar… o lo que tengas ganas." maxLength={240} rows={4}/>
                <button className="submit-button" disabled={loading}>{loading ? "GUARDANDO…" : "ENVIAR MI APORTE"} <Send size={16}/></button>
                <button type="button" className="text-button" onClick={() => setStep("done")}>Lo decido más adelante</button>
              </form> :
              <div className="done-state"><div className="done-icon"><Check/></div><h3>YA ESTÁS EN LA LISTA.</h3><p>Tu respuesta quedó guardada. ¡Nos vemos!</p><button className="text-button" onClick={editOwnResponse}><PencilLine size={14}/> Editar mi aporte</button></div>
            }
          </div>
        </div>
      </section>

      <section className="guests-section section-pad" id="invitados">
        <div className="section-kicker">04 / LA BANDA</div>
        <div className="guests-title"><div><h2>QUIÉNES<br/><em>SE SUMAN.</em></h2><p>La lista se actualiza cuando alguien confirma.</p></div><div className="guest-count"><strong>{guests.length}</strong><span>CONFIRMADOS</span></div></div>
        <div className="guest-list">
          {listLoading ? <p className="empty-state">Cargando lista…</p> : guests.length === 0 ? <p className="empty-state">Todavía no hay confirmaciones. ¡Podés ser el primero!</p> :
            guests.map((g, i) => <div className="guest-row" key={g.id}><span className="guest-number">{String(i + 1).padStart(2, "0")}</span><strong>{g.full_name}</strong><span className="guest-contribution">{g.contribution || "Aporte pendiente"}</span></div>)
          }
        </div>
        <p className="privacy-note">La lista muestra únicamente nombres y aportes. No se publican otros datos personales.</p>
      </section>


<section className="gallery-section section-pad">
  <div className="section-kicker">05 / RECUERDOS</div>

  <div className="admin-controls">
    {isAdmin ? (
      <button type="button" onClick={adminLogout}>
        CERRAR SESIÓN ADMIN
      </button>
    ) : (
      <button
        type="button"
        onClick={() => setShowAdminLogin(!showAdminLogin)}
      >
        {showAdminLogin ? "CANCELAR" : "ADMINISTRADOR"}
      </button>
    )}

    {showAdminLogin && !isAdmin && (
      <form onSubmit={adminLogin} className="admin-login">
        <input
          type="email"
          placeholder="Tu correo"
          value={adminEmail}
          onChange={e => setAdminEmail(e.target.value)}
          required
        />

        <input
          type="password"
          placeholder="Tu contraseña"
          value={adminPassword}
          onChange={e => setAdminPassword(e.target.value)}
          required
        />

        <button type="submit" disabled={adminLoading}>
          {adminLoading ? "INGRESANDO..." : "INICIAR SESIÓN"}
        </button>
      </form>
    )}
  </div>

  <div className="gallery-heading">
    <h2>ALGUNOS<br/><em>MOMENTOS.</em></h2>
    <p>Compartamos las fotos de esta juntada.</p>
  </div>

  <label className="gallery-upload-button">
    <Camera size={17}/>
    {photoUploading ? "SUBIENDO FOTO..." : "COMPARTIR UNA FOTO"}
    <input
      type="file"
      accept="image/jpeg,image/png,image/webp"
      onChange={uploadPhoto}
      disabled={photoUploading}
      hidden
    />
  </label>

  {photosLoading ? (
    <p className="empty-state">Cargando fotos...</p>
  ) : photos.length === 0 ? (
    <div className="gallery-placeholder">
      <Camera/>
      <span>TODAVÍA NO HAY FOTOS</span>
    </div>
  ) : (
    <div className="gallery-grid">
      {photos.map(photo => (
        <div className="gallery-photo" key={photo.name}>
          <img src={photo.url} alt="Foto de la juntada" loading="lazy"/>
          {isAdmin && (
            <button
              type="button"
              onClick={() => deletePhoto(photo.name)}
              className="delete-photo-button"
            >
              ELIMINAR FOTO
            </button>
          )}
        </div>
      ))}
    </div>
  )}
</section>
      <section className="music-section section-pad" id="musica">
  <div className="section-kicker">06 / LA PLAYLIST</div>

  <div className="music-heading">
    <h2>¿QUÉ<br/><em>ESCUCHAMOS?</em></h2>
    <p>Sumá canciones para la juntada. Entre todos armamos la playlist.</p>
  </div>

  <form className="song-form" onSubmit={addSong}>
    <label htmlFor="song-title">CANCIÓN</label>
    <input
      id="song-title"
      value={songTitle}
      onChange={e => setSongTitle(e.target.value)}
      placeholder="Nombre de la canción"
      maxLength={120}
      required
    />

    <label htmlFor="song-artist">ARTISTA</label>
    <input
      id="song-artist"
      value={songArtist}
      onChange={e => setSongArtist(e.target.value)}
      placeholder="Nombre del artista"
      maxLength={100}
      required
    />

    <button
      className="submit-button"
      type="submit"
      disabled={songSubmitting || !session}
    >
      {songSubmitting ? "AGREGANDO..." : "AGREGAR CANCIÓN"}
      <Music2 size={16}/>
    </button>
  </form>

  <div className="song-list">
    {songsLoading ? (
      <p className="empty-state">Cargando canciones...</p>
    ) : songs.length === 0 ? (
      <p className="empty-state">Todavía no hay canciones. ¡Agregá la primera!</p>
    ) : (
      songs.map((song, i) => (
        <div className="song-row" key={song.id}>
          <span className="song-number">
            {String(i + 1).padStart(2, "0")}
          </span>
          <div>
            <strong>{song.title}</strong>
            <span>{song.artist}</span>
          </div>
        </div>
      ))
    )}
  </div>

  <p className="music-note">
    Las canciones que agregues van a aparecer para todos.
  </p>
</section>

      <footer><a className="brand" href="#inicio">LQSE<span>.</span></a><p>UNA TARDE, UNA NOCHE Y BUENOS MOMENTOS.</p><span>26 · 12 · 2026</span></footer>

      {message.text && <div className={`toast ${message.type}`} role="status">{message.type === "success" ? <Check size={17}/> : <AlertCircle size={17}/>} {message.text}</div>}
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
