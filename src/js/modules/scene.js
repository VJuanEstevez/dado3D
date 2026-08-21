/**
 * Escena de Three.js: renderer, camara, luces y bucle de animacion.
 *
 * Todo el estado vive en el closure de createScene: no se expone ninguna
 * variable global fuera del modulo (antipatron prohibido en AGENTS.md).
 */
import * as THREE from 'three';

/** Error propio para distinguir el fallo de WebGL de cualquier otro. */
export class WebGLUnavailableError extends Error {
  constructor(cause) {
    super('No se ha podido inicializar WebGL en este navegador.');
    this.name = 'WebGLUnavailableError';
    this.cause = cause;
  }
}

/**
 * Monta la escena sobre un canvas.
 *
 * @param {HTMLCanvasElement} canvas
 * @returns {object} API de la escena.
 * @throws {WebGLUnavailableError} si el navegador no puede crear el contexto.
 */
export function createScene(canvas) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    // Un contexto perdido nada mas crearse tambien es un fallo de inicializacion:
    // sin esta comprobacion la app seguiria adelante con un canvas en negro.
    if (renderer.getContext() === null) throw new Error('Contexto WebGL nulo.');
  } catch (error) {
    throw new WebGLUnavailableError(error);
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  // Ligeramente elevada: a la altura del suelo la sombra se veria de canto,
  // reducida a una linea. Con esta vista en 3/4 el dado se apoya de verdad.
  const CAMERA_HEIGHT = 1.15;
  camera.position.set(0, CAMERA_HEIGHT, 8);

  // Iluminacion ambiental + direccional, como pide la especificacion.
  const ambientLight = new THREE.AmbientLight(0xffffff, 1.4);
  scene.add(ambientLight);

  const directionalLight = new THREE.DirectionalLight(0xffffff, 2.6);
  directionalLight.position.set(4, 7, 6);
  scene.add(directionalLight);

  // Luz de relleno fria por detras para despegar el dado del fondo.
  const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.8);
  rimLight.position.set(-5, -2, -4);
  scene.add(rimLight);

  const diceGroup = new THREE.Group();
  scene.add(diceGroup);

  const pointer = { x: 0, y: 0 };
  const updaters = new Set();
  let frameId = null;
  let lastTime = 0;

  // Ultimo encuadre pedido: hay que rehacerlo en cada resize porque depende del
  // aspect ratio. Sin esto, al girar el movil o cambiar la ventana los dados de
  // los extremos se quedaban fuera de cuadro.
  let framing = { width: 4, height: 4 };

  function applyFraming() {
    const vFov = (camera.fov * Math.PI) / 180;
    const distanceForHeight = framing.height / 2 / Math.tan(vFov / 2);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
    const distanceForWidth = framing.width / 2 / Math.tan(hFov / 2);
    camera.position.z = Math.max(distanceForHeight, distanceForWidth) * 1.15;
  }

  function resize() {
    const { clientWidth, clientHeight } = canvas;
    if (clientWidth === 0 || clientHeight === 0) return;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    applyFraming();
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  resize();

  function frame(time) {
    frameId = requestAnimationFrame(frame);
    const delta = lastTime === 0 ? 0 : (time - lastTime) / 1000;
    lastTime = time;

    // Parallax suave: la camara sigue al puntero sin llegar a marearse.
    camera.position.x += (pointer.x * 0.9 - camera.position.x) * 0.05;
    camera.position.y += (CAMERA_HEIGHT + pointer.y * 0.6 - camera.position.y) * 0.05;
    camera.lookAt(0, 0, 0);

    updaters.forEach((update) => update(delta, time));
    renderer.render(scene, camera);
  }

  return {
    diceGroup,

    /** Registra una funcion que se ejecuta en cada fotograma. */
    onFrame(update) {
      updaters.add(update);
      return () => updaters.delete(update);
    },

    /** Mueve la camara para que quepa un area de ancho x alto centrada. */
    frameContents({ width, height }) {
      framing = { width, height };
      applyFraming();
    },

    /** Sin sombras: setGroundLevel ahora es un no-op. */
    setGroundLevel() {},

    /** Coordenadas del puntero normalizadas de -1 a 1. */
    setPointer(x, y) {
      pointer.x = x;
      pointer.y = y;
    },

    start() {
      if (frameId === null) frameId = requestAnimationFrame(frame);
    },

    stop() {
      if (frameId !== null) cancelAnimationFrame(frameId);
      frameId = null;
      lastTime = 0;
    },

    dispose() {
      this.stop();
      resizeObserver.disconnect();
      updaters.clear();
      renderer.dispose();
    },
  };
}
