# Migración del Dado 3D a Three.js y a la arquitectura de AGENTS.md

**Fecha de entrega:** 2026-08-10
**Estado:** ✅ Completado y verificado en Chrome real (headless vía CDP, WebGL 2.0 con SwiftShader)

- **Objetivo:** Llevar la app de un único `index.html` de 1195 líneas (CSS y JS embebidos, dado
  dibujado con transforms CSS 3D) a la arquitectura que exige `AGENTS.md`: Three.js vía CDN,
  módulos ES en `src/js/modules/`, CSS en BEM, HTML semántico, validación de entradas, manejo de
  errores de WebGL y los cuatro comandos npm — todo **sin instalar una sola dependencia**.

## Resumen

| # | Punto de AGENTS.md | Antes | Ahora |
|---|---|---|---|
| 1 | Gráficos 3D con Three.js (CDN) | Transforms CSS 3D | `BoxGeometry` + `CanvasTexture` por cara, luz ambiental + direccional, sombra |
| 2 | Estructura `src/`, `src/js/modules/`, `docs/` | Todo en un archivo | 6 módulos + entrada + CSS separados |
| 3 | CSS bajo BEM | `.face-1`, `.dice-wrapper` | `sidebar__title`, `color-picker__option`, `controls__button--roll`… |
| 4 | Sin variables globales | 15 `const` globales | Todo en closures de factorías |
| 5 | Validar entrada (tamaño, color) | Ninguna validación | `validation.js`, aplicado antes de tocar la escena |
| 6 | Excepciones en la init de WebGL | No aplicaba | `WebGLUnavailableError` + aviso accesible |
| 7 | HTML5 semántico | Parcial | `header`/`main`/`aside`/`section`/`footer` |
| 8 | Comandos dev/test/lint/build | No existían | 4 scripts, **0 dependencias** |
| 9 | Tests de física y estados | Ninguno | 25 pruebas con `node --test` |

## Pasos ejecutados

### 1. Decisiones previas

Dos puntos de `AGENTS.md` chocaban entre sí y se consultaron antes de tocar nada:

- La spec pide **Three.js**, pero el código usaba CSS 3D → se optó por migración completa.
- La sección Comandos nombra Vite/Vitest/ESLint, pero el límite duro dice «no instalar
  dependencias sin avisar» y el stack se define «sin runtime adicional» → se optó por **cero
  dependencias**, con `node --test` (runner nativo) en lugar de Vitest y herramientas propias
  en `tools/`, siguiendo el patrón ya usado en el proyecto FINDTHATTUNE.

### 2. Lógica pura primero (`rollEngine.js`, `validation.js`)

Se separó lo que no necesita navegador para poder probarlo con `node --test`. El núcleo es el
mapeo de caras sobre el orden de materiales de `BoxGeometry` `[+X, −X, +Y, −Y, +Z, −Z]`:

| Cara | +X | −X | +Y | −Y | +Z | −Z |
|---|---|---|---|---|---|---|
| Valor | 1 | 6 | 2 | 5 | 3 | 4 |

Las opuestas suman 7, como en un dado real. La animación se construye como
`orientación(t) = objetivo × giro(eje, ángulo_restante(t))`, con el ángulo restante decayendo a 0
por `easeOutCubic`. En `t = 1` el giro desaparece y **queda exactamente la orientación objetivo**:
el dado no puede pararse en una cara distinta a la anunciada, que era el riesgo de encadenar
rotaciones aleatorias como hacía el `setInterval` de 30 ms original.

Un test comprobó que con un número **entero** de vueltas la pose inicial coincidía con la final
(el dado parecía salir ya resuelto). Se corrigió añadiendo media vuelta aleatoria:
`(turns + 0.25 + rng() * 0.5)`.

### 3. Capa Three.js (`scene.js`, `diceMesh.js`, `diceManager.js`)

- `createScene(canvas)` encapsula renderer, cámara, luces y bucle. La creación del
  `WebGLRenderer` va en `try/catch` y lanza `WebGLUnavailableError`, que `main.js` convierte en
  un aviso `role="alert"` y deshabilita los controles, en vez de dejar un canvas negro.
- `diceMesh.js` pinta cada cara en un canvas 2D y la envuelve en `CanvasTexture`. Cambiar de
  color solo regenera texturas (liberando las anteriores con `dispose()`), sin recrear la malla.
- `diceManager.js` mantiene los dados, el color y el tamaño vigentes, y traduce lo que devuelve
  `rollEngine` a `mesh.quaternion` / `mesh.position`.

### 4. HTML y CSS

HTML semántico y accesible: las 9 opciones de color pasaron de `<div>` (inalcanzables por
teclado) a `<button>` con `aria-pressed`; el toggle del panel usa `aria-expanded`/`aria-controls`
y cierra con `Escape`; el resultado vive en una región `aria-live="polite"`.

El CSS bajó de 835 a ~560 líneas: desaparecieron `.face-1`…`.face-6`, `.dot`, `perspective`,
`@keyframes rotateDice` y los tres juegos de media queries que reescalaban caras y puntos a mano,
porque de todo eso se encarga ahora la escena 3D.

### 5. Verificación en navegador real

Se automatizó Chrome headless por CDP usando el `WebSocket` nativo de Node 24 (sin Puppeteer, para
no romper la regla de dependencias). Salieron **tres fallos que las pruebas unitarias no podían
ver**, los tres corregidos:

1. **Sombra despegada del dado.** El plano que recoge la sombra estaba fijo en `y = -2.2` y la
   cámara a la altura del suelo, así que la sombra se veía de canto y como una mancha suelta. Se
   ata la altura del plano a la base del dado (`-escala / 2`) y se sube la cámara a `y = 1.15`
   para una vista en 3/4.
2. **El pie de página se salía de la ventana.** El canvas estaba en el flujo con `height: 100%` y
   el renderer le escribe su tamaño a partir de `clientHeight`: eso se realimentaba y el visor
   crecía (840 px de alto dentro de una ventana de 500 px). Se saca el canvas del flujo con
   `position: absolute; inset: 0` y se da altura definida a `.page`.
3. **Dados cortados al cambiar de tamaño de ventana.** El encuadre de cámara depende del aspect
   ratio pero solo se recalculaba al añadir dados o cambiar el tamaño, no al redimensionar. Ahora
   `resize()` reaplica el último encuadre.

También se comprobó la ruta de error simulando un navegador sin WebGL
(`HTMLCanvasElement.prototype.getContext = () => null`): aparece el aviso y se deshabilitan los
controles, sin excepciones sueltas.

## Incidencia posterior: el slider de tamaño no se notaba

El slider cambiaba el `%` del panel y el dado sí crecía en la escena, pero **en pantalla se veía
igual**. La causa era un error de proporcionalidad en `diceManager.layout()`: el encuadre de
cámara se calculaba con el tamaño actual, y todos sus términos eran proporcionales a la escala.

```
distancia ∝ escala   →   tamaño aparente = escala / distancia = constante
```

Es decir, la cámara se alejaba exactamente en la misma proporción en que crecía el dado. Medido
con capturas: 50 % daba un dado de ~135 px y 150 % de ~142 px, con el slider triplicado.

**Corrección:** el cálculo se extrajo a `src/js/modules/layout.js` (puro y testeable) y el
encuadre pasa a calcularse sobre un **tamaño de referencia fijo** (el máximo del slider), no sobre
el actual. Así el hueco reservado es constante y solo cambia el dado. Efecto secundario deseable:
las posiciones ya no bailan al mover el slider.

Tras la corrección: 50 % → ~47 px, 150 % → ~142 px (el triple exacto).

Se añadieron 10 pruebas en `layout.test.js`, la primera de ellas específica de este fallo: el
encuadre debe ser **idéntico** para todos los tamaños con el mismo número de dados.

## Resultado

```
index.html                         HTML semántico + importmap de Three.js 0.185.1
src/css/styles.css                 BEM + custom properties
src/js/main.js                     Cableado (único punto de entrada)
src/js/modules/scene.js            Renderer, cámara, luces, bucle, errores de WebGL
src/js/modules/diceMesh.js         BoxGeometry + CanvasTexture por cara
src/js/modules/diceManager.js      Colección de dados: alta, color, tamaño, lanzamiento
src/js/modules/rollEngine.js       Lógica pura del lanzamiento
src/js/modules/layout.js           Posiciones y encuadre de cámara (puro)
src/js/modules/validation.js       Validación de color y tamaño
src/js/modules/sidebar.js          Panel lateral accesible
src/js/modules/*.test.js           35 pruebas
tools/{dev-server,lint,build}.mjs  Tooling sin dependencias
```

Comprobaciones finales:

```bash
npm run lint    # OK: 11 archivos sin problemas
npm run test    # 35 pruebas, 35 pass, 0 fail
npm run build   # dist/ listo (excluye los .test.js)
npm run dev     # http://localhost:5173
```

En navegador: WebGL 2.0 activo, **cero errores y cero warnings en consola**, el número anunciado
coincide con la cara visible (verificado por captura en 1 y 3 dados), los 9 colores y el slider
50–150 % se aplican en vivo, el botón se deshabilita al llegar a 3 dados y el panel se maneja
con teclado.

## Incidencia posterior: «no se ve el dado»

Tras la entrega, la app se veía vacía (canvas en 300×150, botones sin efecto). **No era el
código**: dos procesos **Vite huérfanos** de una sesión anterior (PID 4690 y 7459) seguían
ocupando `::1:5173`, con su `node_modules` ya borrado. Vite resuelve los *bare specifiers* él
mismo e **ignora los importmap**, así que devolvía un módulo de error:

```
Failed to resolve import "three" from "src/js/modules/scene.js". Does the file exist?
```

Al no cargar `scene.js`, `main.js` nunca se ejecutaba.

Lo que lo hacía invisible: este servidor escuchaba en el comodín `*:5173` mientras Vite tenía
solo `::1:5173`. Eso **no produce `EADDRINUSE`**, y como el navegador resuelve `localhost` a `::1`
antes que a IPv4, todas las peticiones se iban al intruso sin que nada avisara.

Corregido en dos frentes:

1. Se mataron los procesos huérfanos.
2. `tools/dev-server.mjs` ahora sondea el puerto en `127.0.0.1` **y** en `::1` antes de escuchar;
   si está ocupado, avisa por consola y salta al siguiente puerto libre.

> **Recordatorio:** la app necesita servidor (`npm run dev`). Abrir `index.html` con doble clic
> no funciona: los módulos ES y el importmap no cargan sobre `file://`.

## Reutilización

Qué cambiar para aplicar esto en otro proyecto:

- **`tools/dev-server.mjs`, `tools/lint.mjs`, `tools/build.mjs`** son genéricos para cualquier
  app estática con módulos ES: se copian tal cual y solo se ajusta `PORT` y las carpetas.
- **El patrón de verificación por CDP** (Chrome headless + `WebSocket` nativo de Node ≥ 22, sin
  Puppeteer) sirve para cualquier front. Para WebGL en headless hacen falta
  `--enable-unsafe-swiftshader` y `--use-angle=swiftshader`.
- **`rollEngine.js`** vale para cualquier dado de 6 caras; para un d20 hay que cambiar la tabla
  de caras y sus orientaciones, pero la construcción `objetivo × giro_restante(t)` se mantiene.
- **La lección del canvas**: cualquier canvas cuyo tamaño lo escriba el renderer debe ir fuera
  del flujo (`position: absolute`), o el layout se realimenta.
- **La lección del puerto**: un servidor de desarrollo debe sondear el puerto en IPv4 **e** IPv6
  antes de escuchar. Atarse al comodín no da `EADDRINUSE` frente a un proceso que solo tiene
  `::1`, y el navegador se irá con el otro sin avisar. El sondeo de `dev-server.mjs` es copiable
  tal cual.
- **Vite y los importmap no se llevan**: si algún día se añade un bundler, el `import 'three'`
  dejará de resolverse por el importmap y habrá que instalar `three` como dependencia real.
- **Cuidado con encuadrar la cámara a partir de lo que se quiere escalar**: si la distancia crece
  en proporción al objeto, el tamaño aparente no cambia y el control parece roto. El encuadre debe
  atarse a una referencia fija (aquí, el máximo del slider). `layout.js` es reutilizable en
  cualquier escena que coloque N objetos en fila con tamaño ajustable.
- La versión de Three.js está fijada en el importmap de `index.html`; conviene subirla a mano y
  volver a pasar la verificación, no dejarla flotando en `latest`.
