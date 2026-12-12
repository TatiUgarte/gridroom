# GRIDROOM

**Follow the season. Predict the outcome. Compete with your people.**

App web para seguir la temporada 2027 de Fórmula 1 entre amigos:

- Calendario de las 24 fechas, con todas las sesiones en hora de Uruguay.
- Campeonato de pilotos y constructores.
- Calculadora matemática de título.
- Pronósticos de temporada y por Gran Premio.
- Ligas privadas con código de invitación.

Producción: https://gridroom-f1.vercel.app

---

## Arquitectura

```
index.html            Página única (SPA sin framework, ES modules nativos)
web/                  Interfaz: router, vistas, estilos, lista ordenable
lib/                  Lógica pura compartida por navegador y servidor
  calendar-data.js    Calendario FIA 2027 (UTC)
  calendar.js         Unión con la API, estados de sesión, cierres
  championship.js     Eliminación, título asegurado, calculadora
  scoring.js          Puntajes de pronósticos (deterministas)
  model.js            Modelo de temporada a partir de /api/f1
  config.js           Puntos FIA y puntajes de pronósticos (editables)
  seed.js             Grilla 2027 provisional y colores de equipos
  circuits.js         Siluetas de los 24 circuitos (por número de fecha)
api/                  Funciones de Vercel (Node 22)
  f1.js               GET  datos de temporada (Jolpica), caché CDN
  auth.js             POST registro / ingreso con usuario + PIN
  me.js               GET  datos del usuario
  predict.js          POST pronósticos (cierres validados en el servidor)
  league.js           GET/POST ligas y rankings
  _lib/               HTTP, sesiones, persistencia, fuentes de datos
tests/unit/           Tests de lógica (node --test)
tests/e2e/run.py      Test de punta a punta con Playwright
dev/                  Servidor local y generador de datos de prueba
```

**Por qué sin framework:** el proyecto empezó como un HTML único. Agregar Next.js no suma nada para este tamaño, y así no hay paso de build. Los tipos se verifican con TypeScript en modo estricto sobre JSDoc (`npm run typecheck`).

### Datos

| Qué | Fuente | Actualización |
|---|---|---|
| Calendario y horarios | FIA (en el código) + Jolpica | Jolpica gana si difiere; las diferencias quedan en el log |
| Resultados, clasificación, sprint, tablas | [Jolpica-F1](https://github.com/jolpica/jolpica-f1) | Caché CDN de 15 min; 5 min cerca de las sesiones |
| Safety Car | [OpenF1](https://openf1.org) | Se consulta una vez por carrera terminada y queda guardado |

- Todo se guarda en UTC y se muestra con `Intl` en `America/Montevideo`.
- Si una sesión no tiene horario confirmado, se muestra «A confirmar».
- Si Jolpica falla, se sirve el último dato bueno (`stale-if-error`).
- Las llamadas a la API tienen timeout de 8 s, reintentos con backoff y respetan `Retry-After`.

### Persistencia

Un documento JSON versionado en **Vercel Blob**:

- Cada escritura crea una versión nueva e inmutable. El CDN nunca sirve datos viejos.
- Si dos escrituras chocan, gana la primera y la otra se reintenta.
- Se conservan las últimas 10 versiones como respaldo.

Los puntajes no se guardan: se calculan al leer, a partir de los pronósticos y los resultados oficiales. Por eso son idempotentes y no pueden duplicarse.

### Seguridad

- **PIN:** se guarda con scrypt y sal propia de cada usuario. Tras 5 intentos fallidos la cuenta se bloquea 15 minutos (bloqueo persistente) y hay rate limit por IP.
- **Sesión:** token firmado con HMAC (`SESSION_SECRET`) que vence a los 180 días.
- **Cierres:** se validan siempre con el reloj del servidor.
- **Privacidad:** antes de cada cierre, el servidor no devuelve las elecciones ajenas. No es algo que solo esconda la interfaz.
- **Entradas:** se validan en el servidor (`lib/validate.js`), y los textos se escapan antes de insertarlos en la página.

---

## Desarrollo local

Requiere Node 22.

```bash
npm install
cp .env.example .env.local        # opcional
npm run dev                        # http://localhost:3000 con datos guardados en .data/
```

Variables útiles para trabajar sin internet o simular la temporada:

```bash
STORE=fs F1_FIXTURE=tests/fixtures/midseason.json node dev/server.mjs
node dev/make-fixtures.mjs         # regenera los datos de prueba
```

En modo local (`STORE=fs`) se puede simular la fecha del servidor con `POST /__dev/now {"now":"2027-09-08T12:00:00Z"}`.

### Tests

```bash
npm test             # 28 tests de lógica: campeonato, calculadora, puntajes, calendario, validaciones
npm run typecheck    # TypeScript estricto sobre JSDoc
npm run e2e          # Playwright: registro, liga, pronósticos, cierres, revelado
```

---

## Deploy en Vercel

1. Subí el repositorio a GitHub y conectalo al proyecto en Vercel: **Settings → Git**.
2. En **Storage**, creá un Blob store y conectalo al proyecto. Eso crea `BLOB_READ_WRITE_TOKEN`.
3. En **Settings → Environment Variables**, agregá `SESSION_SECRET` (32 caracteres o más, al azar).
4. No hace falta comando de build. Las funciones usan Node 22.

El proyecto `gridroom` ya tiene los pasos 2 y 3 hechos.

---

## Diseño

Sistema visual en `web/styles.css`: fondo #0B0B0C, tarjetas #161618, rojo GRIDROOM #D7263D, tipografía Archivo (ancho variable), brillo rojo superior, placas de piloto con el color del equipo, siluetas de circuito y barra de navegación flotante en el celular. Las siluetas se asignan por número de fecha: si cambia el orden del calendario, actualizá `lib/circuits.js`.

## Configuración

- **Puntajes:** `lib/config.js`.
  - Temporada: 5 / 3 / 1 por puesto.
  - GP: pole 3, ganador 5, podio 3 exacto o 1, Safety Car 2.
- **Calendario:** `lib/calendar-data.js`, con las horas en UTC.
- **Grilla provisional:** `lib/seed.js`. Se reemplaza sola cuando Jolpica publique los inscriptos.
- **Fotos de pilotos:** `lib/photos.js`. Ver abajo.

---

## Limitaciones conocidas

- **Usuario + PIN no es autenticación robusta.** Alcanza para ligas privadas entre amigos, no para datos sensibles. No hay recuperación automática del PIN: si alguien lo olvida, el admin tiene que borrar ese usuario del documento.
- **Vercel Blob como base de datos.** Sirve para decenas de usuarios. El plan Hobby tiene un cupo mensual de operaciones: cada lectura fresca hace un `list`. Con mucho tráfico conviene migrar a Postgres (Neon o Supabase); el esquema está en el typedef `Db` de `api/_lib/store.js`.
- **No es en vivo.** Jolpica publica los resultados unos minutos después de cada sesión.
- **Safety Car.** Depende de OpenF1. Si no tiene el dato, el admin de la liga lo carga a mano en «Por fecha».
- **«Con chances».** Evalúa a cada rival por separado. Es la regla matemática estándar: una condición necesaria, no una garantía.
- **Fotos de pilotos.** Todavía no hay fotos y se muestran iniciales con el color del equipo. Las fotos oficiales de F1 y de los equipos tienen derechos, así que solo deben agregarse fotos con licencia libre (por ejemplo de Wikimedia Commons, con autor y licencia en `lib/photos.js`), subidas a Vercel Blob. Tampoco se usan logos de equipos porque son marcas registradas.
- **Proyecto de fans,** sin relación con la Fórmula 1 ni la FIA.
