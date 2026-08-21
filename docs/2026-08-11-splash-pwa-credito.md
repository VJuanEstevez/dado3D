# Splash screen, PWA instalable y crédito en el sidebar

- **Objetivo:** Tres mejoras solicitadas sobre la app ya migrada a Three.js:
  1. Texto "Creado por VJE | 2026" al final del panel lateral.
  2. Splash screen con logo mientras arranca la escena 3D.
  3. Compatibilidad PWA: instalable en móvil y escritorio, con soporte offline real.

## Pasos ejecutados

### 1. Logo de la app

Al empezar la tarea se encontró `src/assets/192x192.png` y `src/assets/512x512.png`,
creados minutos antes de iniciar esta sesión: un dado 3D fotorrealista sobre fondo azul en
formato "squircle", exactamente en los tamaños estándar de icono PWA. Es muy superior a
cualquier icono generado a mano, así que se usó como logo oficial en vez de crear uno nuevo.

Se copió a `src/img/` (carpeta ya usada por el resto del proyecto) y se generaron ahí mismo,
mediante un `<canvas>` en Chrome headless (sin instalar ninguna librería de imagen), los
tamaños derivados:
- `apple-touch-icon.png` (180×180, iOS)
- `favicon.png` (48×48, pestaña del navegador)

`src/assets/` se dejó intacto porque no es contenido creado por esta tarea.

### 2. Splash screen — `index.html`, `src/css/styles.css`, `src/js/main.js`

Un `<div id="splash">` a pantalla completa con el logo (animación de pulso) y el nombre de la
app, por encima de todo lo demás (`z-index: 2000`). Se retira con `dismissSplash()` en
`main.js`, llamada tanto si la escena arranca bien como si falla la inicialización de WebGL
(para no dejar el splash tapando el aviso de error). Se fuerza una permanencia mínima de
700 ms para que no parpadee en cargas instantáneas, siguiendo el mismo patrón ya usado en el
proyecto FINDTHATTUNE.

### 3. Crédito del sidebar — `index.html`, `src/css/styles.css`

`<p class="sidebar__credit">` al final del `<aside>`. El sidebar pasó a `display: flex;
flex-direction: column` y el crédito lleva `margin-top: auto`, así queda anclado al fondo del
panel tanto en escritorio como en el cajón móvil, sin importar cuánto contenido haya encima.

### 4. PWA — `manifest.webmanifest`, `sw.js`, `index.html`, `src/js/main.js`

- **Manifest** (`manifest.webmanifest`): nombre, colores de marca (`#1e3a8a`), `display:
  standalone`, y los iconos del logo real en modo `any` y `maskable`.
- **Service worker** (`sw.js`): estrategia network-first para los archivos propios (para no
  servir JS obsoleto durante el desarrollo), con la caché como respaldo offline. **Three.js se
  cachea aparte**: como llega por CDN (cross-origin) y su versión está fijada en el importmap
  (nunca cambia), se sirve cache-first una vez precacheado en la instalación. Sin este caso
  especial, una recarga sin conexión mostraría el aviso de "WebGL no disponible" aunque WebGL
  funcione perfectamente, porque el módulo de Three.js no llegaría a cargar.
- **`index.html`**: `<link rel="manifest">`, `theme-color`, favicon, `apple-touch-icon` y las
  etiquetas `apple-mobile-web-app-*` para iOS.
- **`main.js`**: registro del service worker en `window.load`, solo si `'serviceWorker' in
  navigator` (contextos seguros: https o localhost).

### 5. Tooling

- `tools/dev-server.mjs`: añadido `.webmanifest` → `application/manifest+json` a los
  MIME types (si no, algunos navegadores no procesan el manifest correctamente).
- `tools/build.mjs`: `manifest.webmanifest` y `sw.js` ahora se copian a `dist/` (antes solo se
  copiaban `index.html` y `src/`).

## Verificación

Todo en Chrome real vía CDP (headless, sin dependencias):

- **Splash:** visible nada más navegar, oculto de forma consistente (`splash--hidden`) tras el
  arranque de la escena, con el logo y el texto correctos.
- **Crédito:** `"Creado por VJE | 2026"` presente y anclado al fondo, en escritorio y en el
  cajón móvil.
- **Manifest:** se sirve con `content-type: application/manifest+json`; los tres iconos
  declarados (192, 512 any, 512 maskable) resuelven con `200` y `image/png`.
- **Service worker:** `state: "activated"`, 16 recursos precacheados, incluido `three.module.js`.
- **Offline real:** con `Network.emulateNetworkConditions({ offline: true })` (no un mock de
  DevTools, sino la capa de red real del navegador) y recarga completa — el dado sigue
  renderizando en WebGL, se puede lanzar y el resultado coincide con la cara visible
  (`"Resultado 3"`), sin errores en consola.
- **Regresión:** se repitió la batería de pruebas funcionales previa (color, tamaño, añadir
  dados, lanzar, sidebar por teclado) sin cambios de comportamiento ni errores nuevos.
- `npm run lint` (11 archivos) y `npm run test` (35/35) sin cambios de resultado.

Nota de proceso: la primera pasada de la verificación de splash dio un falso positivo
(`hiddenClass: false` a los 3 segundos) por una lectura en un único instante, sensible al
jitter del sistema tras lanzar muchas instancias de Chrome seguidas. Se confirmó con un
sondeo a 6 tiempos distintos que el splash se oculta de forma fiable en menos de 1 segundo, y
se corrigió el propio script de verificación para sondear en vez de muestrear una sola vez.

## Reutilización

- El patrón de splash (`div` fijo + clase `--hidden` + `dismissSplash()` con mínimo visible)
  es el mismo que en FINDTHATTUNE; solo cambian el logo y los colores de marca.
- `sw.js` es reutilizable en cualquier proyecto estático similar. Lo único que hay que
  adaptar por proyecto es `CACHE_VERSION`, `APP_SHELL` y, si aplica, `THIRD_PARTY_URL`
  (aquí, la URL exacta de Three.js) para los recursos cross-origin con versión fija que
  conviene que funcionen offline.
- El truco de reescalar una imagen con `<canvas>` en Chrome headless (sin librería de imagen)
  sirve para generar cualquier icono derivado a partir de un PNG maestro.
