/**
 * Gestion de los dados en escena: alta, color, tamano, lanzamiento y reinicio.
 *
 * Hace de puente entre la logica pura de rollEngine y la escena de Three.js.
 * El estado (dados, color y tamano vigentes) queda encerrado en el closure.
 */
import { createDiceMesh, updateDiceColors, disposeDiceMesh } from './diceMesh.js';
import { createRollAnimation, rollValue } from './rollEngine.js';
import { computeLayout } from './layout.js';
import { DICE_COUNT, DICE_SIZE } from './validation.js';

const ROLL_DURATION = 1600;
const REDUCED_MOTION_DURATION = 350;

/**
 * @param {object} options
 * @param {object} options.scene3d API devuelta por createScene.
 * @param {{color: string, dotColor: string}} options.colors colores iniciales ya validados.
 * @param {() => boolean} [options.prefersReducedMotion]
 * @returns {object} API del gestor de dados.
 */
export function createDiceManager({ scene3d, colors, prefersReducedMotion = () => false }) {
  const dice = [];
  let currentColors = { ...colors };
  let currentSize = DICE_SIZE.default;
  let onSettled = null;

  /** Recoloca los dados en fila y reencuadra la camara para que quepan todos. */
  function layout() {
    const { scale, positions, groundLevel, framing } = computeLayout({
      count: dice.length,
      size: currentSize,
    });

    dice.forEach((die, index) => {
      die.mesh.scale.setScalar(scale);
      die.mesh.position.x = positions[index];
    });

    scene3d.setGroundLevel(groundLevel);
    scene3d.frameContents(framing);
  }

  const bounceAmplitude = () =>
    computeLayout({ count: dice.length, size: currentSize }).bounceAmplitude;

  function createDie() {
    const mesh = createDiceMesh(currentColors);
    scene3d.diceGroup.add(mesh);
    return {
      mesh,
      // 'idle' gira sin parar, 'rolling' anima el lanzamiento, 'stopped' se queda
      // en la cara del resultado hasta que se reinicia.
      state: 'idle',
      elapsed: 0,
      animation: null,
      value: null,
      // Velocidad de giro en reposo, distinta en cada dado para que no vayan a la vez.
      idleSpin: { x: 0.35 + Math.random() * 0.25, y: 0.45 + Math.random() * 0.3 },
    };
  }

  function update(delta) {
    const duration = prefersReducedMotion() ? REDUCED_MOTION_DURATION : ROLL_DURATION;

    for (const die of dice) {
      if (die.state === 'idle') {
        die.mesh.rotation.x += die.idleSpin.x * delta;
        die.mesh.rotation.y += die.idleSpin.y * delta;
        continue;
      }

      if (die.state !== 'rolling') continue;

      die.elapsed += delta * 1000;
      const t = Math.min(1, die.elapsed / duration);
      const q = die.animation.orientationAt(t);

      die.mesh.quaternion.set(q.x, q.y, q.z, q.w);
      die.mesh.position.y = die.animation.heightAt(t);

      if (t >= 1) {
        die.state = 'stopped';
        die.mesh.position.y = 0;
      }
    }

    // Cuando el ultimo dado se para, se resuelve la promesa de rollAll.
    if (onSettled && dice.every((die) => die.state === 'stopped')) {
      const settle = onSettled;
      onSettled = null;
      settle(dice.map((die) => die.value));
    }
  }

  const stopFrame = scene3d.onFrame(update);

  return {
    get count() {
      return dice.length;
    },

    get isRolling() {
      return dice.some((die) => die.state === 'rolling');
    },

    /**
     * Anade un dado si no se ha llegado al maximo.
     *
     * @returns {boolean} true si se ha anadido.
     */
    add() {
      if (dice.length >= DICE_COUNT.max) return false;
      dice.push(createDie());
      layout();
      return true;
    },

    /**
     * Elimina el ultimo dado si hay mas de uno.
     *
     * @returns {boolean} true si se ha eliminado.
     */
    remove() {
      if (dice.length <= 1) return false;
      const die = dice.pop();
      scene3d.diceGroup.remove(die.mesh);
      disposeDiceMesh(die.mesh);
      layout();
      return true;
    },

    /**
     * @param {{color: string, dotColor: string}} colors colores ya validados.
     */
    setColors(colors) {
      currentColors = { ...colors };
      dice.forEach((die) => updateDiceColors(die.mesh, currentColors));
    },

    /**
     * @param {number} size porcentaje ya validado (50-150).
     */
    setSize(size) {
      currentSize = size;
      layout();
    },

    /**
     * Lanza todos los dados a la vez.
     *
     * @returns {Promise<number[]>} valores obtenidos, al pararse el ultimo dado.
     */
    rollAll() {
      if (this.isRolling || dice.length === 0) return Promise.resolve([]);

      const amplitude = bounceAmplitude();
      for (const die of dice) {
        die.value = rollValue();
        die.animation = createRollAnimation({ value: die.value, amplitude });
        die.elapsed = 0;
        die.state = 'rolling';
      }

      return new Promise((resolve) => {
        onSettled = resolve;
      });
    },

    /** Devuelve los dados al giro en reposo. */
    reset() {
      onSettled = null;
      for (const die of dice) {
        die.state = 'idle';
        die.value = null;
        die.animation = null;
        die.elapsed = 0;
        die.mesh.position.y = 0;
        // Basta con rotation: Three.js sincroniza el cuaternion al asignarla.
        die.mesh.rotation.set(0, 0, 0);
      }
    },

    dispose() {
      stopFrame();
      for (const die of dice) {
        scene3d.diceGroup.remove(die.mesh);
        disposeDiceMesh(die.mesh);
      }
      dice.length = 0;
    },
  };
}
