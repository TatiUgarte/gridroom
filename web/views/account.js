import { S, api, setToken } from '../store.js';
import { GP_SCORING, SEASON_SCORING } from '../../lib/config.js';
import { PHOTOS } from '../../lib/photos.js';
import { checkUsername, checkPin } from '../../lib/validate.js';
import { esc } from '../ui.js';

/** Formulario de ingreso / registro (se engancha solo vía delegación). */
export function loginForm() {
  return `
    <h3>Entrá para jugar</h3>
    <p class="small muted" style="margin:0 0 6px">Elegí un usuario y un PIN de 4 números. Usalos en cualquier dispositivo.</p>
    <form class="authf" novalidate>
      <label class="f" for="a-user">Usuario</label>
      <input class="f" id="a-user" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="20" required>
      <label class="f" for="a-pin">PIN</label>
      <input class="f" id="a-pin" name="pin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="4" pattern="\\d{4}" required>
      <div class="row" style="margin-top:16px"><button class="btn" name="action" value="login">Entrar</button><button class="btn ghost" name="action" value="register">Crear usuario</button></div>
      <p class="msg" role="status"></p>
    </form>
    <p class="small dim" style="margin-top:8px">Si ya jugabas en la versión anterior, entrá con el mismo nombre (en minúsculas, con guiones en vez de espacios) y tu PIN.</p>`;
}

document.addEventListener('submit', async (e) => {
  const f = /** @type {HTMLFormElement} */ (e.target);
  if (!f.classList.contains('authf')) return;
  e.preventDefault();
  const action = /** @type {HTMLButtonElement|null} */ (/** @type {SubmitEvent} */ (e).submitter)?.value ?? 'login';
  const msg = /** @type {HTMLElement} */ (f.querySelector('.msg'));
  const username = /** @type {HTMLInputElement} */ (f.querySelector('[name=username]')).value.trim().toLowerCase();
  const pin = /** @type {HTMLInputElement} */ (f.querySelector('[name=pin]')).value.trim();
  const err = checkUsername(username) ?? checkPin(pin);
  if (err) { msg.className = 'msg err'; msg.textContent = err; return; }
  msg.className = 'msg'; msg.textContent = action === 'register' ? 'Creando…' : 'Entrando…';
  try {
    const r = await api('/api/auth', { method: 'POST', body: { action, username, pin } });
    setToken(r.token);
  } catch (x) { msg.className = 'msg err'; msg.textContent = /** @type {Error} */ (x).message; }
});

/** @param {HTMLElement} main */
export function account(main) {
  if (!S.me) {
    main.innerHTML = `<h1>Tu cuenta</h1><p class="lead">GRIDROOM funciona con usuario y PIN, pensado para ligas privadas entre amigos.</p><section class="panel" style="max-width:460px">${loginForm()}</section>`;
    return;
  }
  main.innerHTML = `
    <h1>Hola, ${esc(S.me.username)}</h1>
    <p class="lead">Tu pronóstico de temporada ${S.me.season ? 'está cargado' : 'todavía no está cargado'} y estás en ${S.me.leagues.length} ${S.me.leagues.length === 1 ? 'liga' : 'ligas'}.</p>
    <div class="row"><a class="btn" href="#/pronosticos">Mis pronósticos</a><a class="btn ghost" href="#/ligas">Mis ligas</a><button class="btn ghost" id="logout">Salir</button></div>
    <p class="small dim" style="margin-top:20px">Si olvidás el PIN no hay forma automática de recuperarlo: pedile a quien administra la app que lo resetee.</p>`;
  /** @type {HTMLElement} */ (document.getElementById('logout')).addEventListener('click', () => { setToken(null); location.hash = '#/'; });
}

/** @param {HTMLElement} main */
export function rules(main) {
  const credits = Object.entries(PHOTOS);
  main.innerHTML = `
    <h1>Reglas y limitaciones</h1>
    <div class="grid2 even">
      <section class="panel"><h3>Pronóstico de temporada</h3>
        <p class="small muted">Ordenás los 22 pilotos y los 11 equipos. Cierra al empezar la primera práctica de la temporada (la valida el servidor). Por cada puesto: ${SEASON_SCORING[0]} si es exacto, ${SEASON_SCORING[1]} si errás por uno, ${SEASON_SCORING[2]} si errás por dos. Durante el año se calcula como si el campeonato terminara hoy. Si un piloto elegido deja de correr, ese puesto suma 0.</p></section>
      <section class="panel"><h3>Pronóstico por Gran Premio</h3>
        <p class="small muted">Pole: ${GP_SCORING.pole} pts, cierra al empezar la clasificación. Ganador: ${GP_SCORING.winner} pts. Podio: ${GP_SCORING.podiumExact} por cada puesto exacto, ${GP_SCORING.podiumAny} si el piloto sube al podio en otro puesto. Safety Car: ${GP_SCORING.safetyCar} pts (el virtual no cuenta). Todo eso cierra al empezar la carrera. No se puede editar después del cierre.</p></section>
      <section class="panel"><h3>Ranking de liga</h3>
        <p class="small muted">Temporada y Grandes Premios son competencias separadas. Empates: gana quien tenga más aciertos exactos y después el mejor GP individual.</p></section>
      <section class="panel"><h3>Datos</h3>
        <p class="small muted">Calendario y horarios oficiales FIA; resultados y tablas de Jolpica-F1 (se publican minutos después de cada sesión, no en vivo); Safety Car de OpenF1. Si OpenF1 no tiene el dato, el admin de la liga lo puede cargar.</p></section>
      <section class="panel"><h3>Seguridad</h3>
        <p class="small muted">Usuario + PIN de 4 números, guardado con hash scrypt y bloqueo tras 5 intentos fallidos. Alcanza para una liga entre amigos, no para nada sensible: no uses un PIN que uses en otro lado.</p></section>
      <section class="panel"><h3>Fotos</h3>
        <p class="small muted">${credits.length ? credits.map(([, c]) => `${esc(c.author)} · ${esc(c.license)}`).join('<br>') : 'Sin fotos por ahora: se muestran iniciales con el color del equipo. Solo se usarán fotos con licencia libre y crédito al autor.'}</p></section>
    </div>`;
}
