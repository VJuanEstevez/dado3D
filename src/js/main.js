/**
 * Punto de entrada: busca los elementos del DOM, monta la escena y cablea los
 * controles. No declara nada en el ambito global; todo vive dentro del modulo.
 */
import { createScene, WebGLUnavailableError } from './modules/scene.js';
import { createDiceManager } from './modules/diceManager.js';
import { createSidebar } from './modules/sidebar.js';
import { clampDiceSize, parseColorPair, DICE_COUNT, DICE_SIZE } from './modules/validation.js';

const elements = {
  splash: document.getElementById('splash'),
  canvas: document.getElementById('diceCanvas'),
  stage: document.getElementById('diceStage'),
  stageError: document.getElementById('stageError'),
  rollBtn: document.getElementById('rollBtn'),
  resetBtn: document.getElementById('resetBtn'),
  result: document.getElementById('result'),
  colorPicker: document.getElementById('colorPicker'),
  sizeSlider: document.getElementById('sizeSlider'),
  sizeOutput: document.getElementById('sizeOutput'),
  addDiceBtn: document.getElementById('addDiceBtn'),
  removeDiceBtn: document.getElementById('removeDiceBtn'),
  diceCount: document.getElementById('diceCount'),
  maxDiceMessage: document.getElementById('maxDiceMessage'),
  sidebar: document.getElementById('sidebar'),
  sidebarToggle: document.getElementById('sidebarToggle'),
  sidebarOverlay: document.getElementById('sidebarOverlay'),
};

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const prefersReducedMotion = () => reducedMotion.matches;

const SPLASH_MIN_MS = 700;
const splashStart = performance.now();

/** Retira el splash dejandolo un minimo visible, para que no parpadee en cargas rapidas. */
function dismissSplash() {
  const remaining = Math.max(0, SPLASH_MIN_MS - (performance.now() - splashStart));
  setTimeout(() => elements.splash?.classList.add('splash--hidden'), remaining);
}

/** Muestra el aviso de WebGL no disponible en lugar de dejar un canvas negro. */
function showStageError(message) {
  elements.canvas.hidden = true;
  elements.stageError.hidden = false;
  elements.stageError.textContent = message;
  [elements.rollBtn, elements.resetBtn, elements.addDiceBtn, elements.sizeSlider].forEach(
    (control) => {
      control.disabled = true;
    }
  );
  elements.colorPicker.querySelectorAll('button').forEach((button) => {
    button.disabled = true;
  });
}

/** Colores iniciales: los de la opcion marcada como activa en el HTML. */
function readInitialColors() {
  const active = elements.colorPicker.querySelector('[aria-pressed="true"]');
  return (
    parseColorPair({
      color: active?.dataset.color,
      dotColor: active?.dataset.dot,
    }) ?? { color: '#ffffff', dotColor: '#000000' }
  );
}

function renderResult(values) {
  if (values.length === 0) {
    elements.result.innerHTML = '';
    return;
  }

  const total = values.reduce((sum, value) => sum + value, 0);
  const heading = values.length === 1 ? 'Resultado' : 'Resultados';
  const detail =
    values.length === 1
      ? ''
      : `<p class="result__detail">${values.join(' + ')} = ${total}</p>`;

  elements.result.innerHTML = `
    <p class="result__label">${heading}</p>
    <p class="result__number">${total}</p>
    ${detail}
  `;
}

function updateDiceCounter(manager) {
  elements.diceCount.textContent = String(manager.count);
  const atMax = manager.count >= DICE_COUNT.max;
  const atMin = manager.count <= 1;
  elements.addDiceBtn.disabled = atMax;
  elements.removeDiceBtn.disabled = atMin;
  elements.maxDiceMessage.hidden = !atMax;
}

function start() {
  let scene3d;
  try {
    scene3d = createScene(elements.canvas);
  } catch (error) {
    if (error instanceof WebGLUnavailableError) {
      showStageError(
        'Tu navegador no puede mostrar graficos 3D (WebGL). Activalo o prueba con otro navegador para ver el dado.'
      );
      dismissSplash();
      return;
    }
    throw error;
  }

  const manager = createDiceManager({
    scene3d,
    colors: readInitialColors(),
    prefersReducedMotion,
  });

  createSidebar({
    panel: elements.sidebar,
    toggle: elements.sidebarToggle,
    overlay: elements.sidebarOverlay,
  });

  manager.add();
  updateDiceCounter(manager);
  scene3d.start();
  dismissSplash();

  elements.rollBtn.addEventListener('click', async () => {
    if (manager.isRolling) return;

    elements.rollBtn.disabled = true;
    elements.result.innerHTML = '<p class="result__label">Lanzando...</p>';

    const values = await manager.rollAll();
    renderResult(values);
    elements.rollBtn.disabled = false;
  });

  elements.resetBtn.addEventListener('click', () => {
    manager.reset();
    renderResult([]);
    elements.rollBtn.disabled = false;
  });

  elements.addDiceBtn.addEventListener('click', () => {
    if (!manager.add()) return;
    updateDiceCounter(manager);
    renderResult([]);
    manager.reset();
  });

  elements.removeDiceBtn.addEventListener('click', () => {
    if (!manager.remove()) return;
    updateDiceCounter(manager);
    renderResult([]);
  });

  // Paleta de colores: delegacion de eventos + validacion antes de renderizar.
  elements.colorPicker.addEventListener('click', (event) => {
    const option = event.target.closest('.color-picker__option');
    if (!option) return;

    const colors = parseColorPair({ color: option.dataset.color, dotColor: option.dataset.dot });
    if (!colors) return;

    elements.colorPicker.querySelectorAll('.color-picker__option').forEach((button) => {
      button.setAttribute('aria-pressed', String(button === option));
    });
    manager.setColors(colors);
  });

  elements.sizeSlider.addEventListener('input', (event) => {
    const size = clampDiceSize(event.target.value);
    elements.sizeOutput.textContent = `${size}%`;
    manager.setSize(size);
  });

  // Parallax: el puntero inclina ligeramente la camara, como el efecto original.
  elements.stage.addEventListener('pointermove', (event) => {
    const bounds = elements.stage.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
    const y = -(((event.clientY - bounds.top) / bounds.height) * 2 - 1);
    scene3d.setPointer(x, y);
  });

  elements.stage.addEventListener('pointerleave', () => scene3d.setPointer(0, 0));

  // Con la pestana oculta no hace falta seguir gastando GPU.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) scene3d.stop();
    else scene3d.start();
  });

  // Estado inicial coherente con el valor por defecto del slider.
  elements.sizeSlider.value = String(DICE_SIZE.default);
  elements.sizeOutput.textContent = `${DICE_SIZE.default}%`;
}

start();

// PWA: el service worker solo se registra en contextos seguros (https o localhost).
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Sin service worker la app funciona igual, solo pierde el modo offline.
    });
  });
}
