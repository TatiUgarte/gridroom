// Guía para instalar GRIDROOM en el celular y sumar el widget del calendario.

/** ¿Ya se abrió como app instalada? */
const installed = () => matchMedia('(display-mode: standalone)').matches || /** @type {any} */ (navigator).standalone === true;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = () => /Android/.test(navigator.userAgent);

/** @param {string[]} steps */
const list = (steps) => `<ol class="steps">${steps.map((s) => `<li>${s}</li>`).join('')}</ol>`;

const IOS = list([
  'Abrí <b>gridroom-f1.vercel.app</b> en <b>Safari</b> (desde otro navegador no aparece la opción).',
  'Tocá <b>Compartir</b>: el cuadrado con la flecha hacia arriba, abajo en la pantalla.',
  'Bajá y elegí <b>Agregar a pantalla de inicio</b>. Si no la ves, tocá <b>Editar acciones</b> y sumala.',
  'Dejá el nombre <b>GRIDROOM</b> y tocá <b>Agregar</b>.',
]);
const ANDROID = list([
  'Abrí <b>gridroom-f1.vercel.app</b> en <b>Chrome</b>.',
  'Tocá el menú <b>⋮</b> arriba a la derecha.',
  'Elegí <b>Instalar app</b> o <b>Agregar a la pantalla principal</b>.',
  'Confirmá con <b>Instalar</b>.',
]);
const WIDGET = list([
  'Actualizá el iPhone a <b>iOS 26.4 o posterior</b> y la <b>app de Claude</b> a la última versión.',
  'En la pantalla de inicio, mantené presionado un espacio vacío hasta que los íconos tiemblen y tocá <b>Editar → Agregar widget</b>.',
  'Buscá <b>Claude</b>, elegí <b>Widgets</b>, el tamaño que quieras y tocá <b>Agregar widget</b>.',
  'Mantené presionado el widget nuevo, tocá <b>Editar widget</b> y elegí <b>Calendario GRIDROOM</b>.',
  'Si te pide acceso a <b>gridroom-f1.vercel.app</b>, tocá <b>Permitir</b>: de ahí saca los horarios.',
]);

/** @param {HTMLElement} main */
export function install(main) {
  const ios = isIOS(), android = isAndroid();
  const app = installed()
    ? '<p class="ok-line">Ya la tenés instalada en este celular.</p>'
    : ios ? IOS : android ? ANDROID
    : `<h3 class="sub">iPhone</h3>${IOS}<h3 class="sub">Android</h3>${ANDROID}`;
  const other = installed() || (!ios && !android) ? '' : `<details class="other"><summary>${ios ? '¿Tenés Android?' : '¿Tenés iPhone?'}</summary>${ios ? ANDROID : IOS}</details>`;
  main.innerHTML = `
    <h1>Instalar</h1>
    <p class="lead">Tené GRIDROOM a un toque y el calendario siempre a la vista.</p>
    <div class="grid2 even">
      <section class="panel" aria-labelledby="h-app">
        <h3 id="h-app">GRIDROOM en tu pantalla de inicio</h3>
        <p class="small muted" style="margin:0 0 6px">Queda como una app más: con su ícono y sin la barra del navegador.</p>
        ${app}${other}
      </section>
      <section class="panel" aria-labelledby="h-widget">
        <h3 id="h-widget">Widget del calendario</h3>
        <p class="small muted" style="margin:0 0 6px">La próxima sesión con su cuenta regresiva y los horarios del fin de semana en hora de Uruguay. Es para iPhone y funciona con la app de Claude: lo ve quien tenga el widget en su cuenta de Claude.</p>
        ${WIDGET}
      </section>
    </div>`;
}
