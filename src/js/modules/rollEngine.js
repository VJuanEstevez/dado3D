/**
 * Logica del lanzamiento del dado: que numero sale y como gira hasta pararse.
 *
 * Modulo puro a proposito: no importa Three.js ni toca el DOM, asi que se puede
 * probar con `node --test` sin navegador. La escena solo consume los cuaterniones
 * y alturas que devuelve.
 */

const HALF_PI = Math.PI / 2;

/**
 * Valor de cada cara segun el orden de materiales de BoxGeometry:
 * [+X, -X, +Y, -Y, +Z, -Z]. Las caras opuestas suman 7, como en un dado real.
 */
export const FACE_VALUES = Object.freeze([1, 6, 2, 5, 3, 4]);

/** Normal de cada cara, en el mismo orden que FACE_VALUES. */
export const FACE_NORMALS = Object.freeze([
  Object.freeze({ x: 1, y: 0, z: 0 }),
  Object.freeze({ x: -1, y: 0, z: 0 }),
  Object.freeze({ x: 0, y: 1, z: 0 }),
  Object.freeze({ x: 0, y: -1, z: 0 }),
  Object.freeze({ x: 0, y: 0, z: 1 }),
  Object.freeze({ x: 0, y: 0, z: -1 }),
]);

/**
 * Rotacion (eje + angulo) que deja cada valor mirando a la camara (+Z).
 * Se define directamente en eje-angulo porque las seis orientaciones finales
 * son giros simples de 90 o 180 grados sobre un unico eje.
 */
const TARGET_ROTATIONS = Object.freeze({
  1: { axis: { x: 0, y: 1, z: 0 }, angle: -HALF_PI },
  2: { axis: { x: 1, y: 0, z: 0 }, angle: HALF_PI },
  3: { axis: { x: 0, y: 1, z: 0 }, angle: 0 },
  4: { axis: { x: 0, y: 1, z: 0 }, angle: Math.PI },
  5: { axis: { x: 1, y: 0, z: 0 }, angle: -HALF_PI },
  6: { axis: { x: 0, y: 1, z: 0 }, angle: HALF_PI },
});

/**
 * @param {unknown} value
 * @returns {boolean} true si es un valor de dado valido (entero de 1 a 6).
 */
export function isDiceValue(value) {
  return Number.isInteger(value) && value >= 1 && value <= 6;
}

/**
 * Saca un numero aleatorio de 1 a 6.
 *
 * @param {() => number} [rng] fuente de aleatoriedad, inyectable para los tests.
 * @returns {number} entero de 1 a 6.
 */
export function rollValue(rng = Math.random) {
  return Math.floor(rng() * 6) + 1;
}

/**
 * Angulos de Euler (radianes, orden XYZ) que dejan `value` mirando a camara.
 *
 * @param {number} value valor del dado, de 1 a 6.
 * @returns {{x: number, y: number, z: number}}
 */
export function eulerForValue(value) {
  if (!isDiceValue(value)) throw new RangeError(`Valor de dado no valido: ${value}`);
  const { axis, angle } = TARGET_ROTATIONS[value];
  return { x: axis.x * angle, y: axis.y * angle, z: axis.z * angle };
}

/**
 * Cuaternion que deja `value` mirando a camara.
 *
 * @param {number} value valor del dado, de 1 a 6.
 * @returns {{x: number, y: number, z: number, w: number}}
 */
export function quaternionForValue(value) {
  if (!isDiceValue(value)) throw new RangeError(`Valor de dado no valido: ${value}`);
  const { axis, angle } = TARGET_ROTATIONS[value];
  return quaternionFromAxisAngle(axis, angle);
}

/**
 * Construye un cuaternion a partir de un eje (se normaliza) y un angulo.
 *
 * @param {{x: number, y: number, z: number}} axis
 * @param {number} angle en radianes.
 * @returns {{x: number, y: number, z: number, w: number}}
 */
export function quaternionFromAxisAngle(axis, angle) {
  const length = Math.hypot(axis.x, axis.y, axis.z) || 1;
  const half = angle / 2;
  const sin = Math.sin(half) / length;
  return { x: axis.x * sin, y: axis.y * sin, z: axis.z * sin, w: Math.cos(half) };
}

/**
 * Producto de Hamilton: aplica `b` y despues `a`.
 *
 * @returns {{x: number, y: number, z: number, w: number}}
 */
export function multiplyQuaternions(a, b) {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  };
}

/**
 * Rota un vector por un cuaternion (v' = q v q*).
 *
 * @returns {{x: number, y: number, z: number}}
 */
export function rotateVector(q, v) {
  // Formula de Rodrigues en forma de cuaternion, sin construir la matriz.
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  return {
    x: v.x + q.w * tx + q.y * tz - q.z * ty,
    y: v.y + q.w * ty + q.z * tx - q.x * tz,
    z: v.z + q.w * tz + q.x * ty - q.y * tx,
  };
}

/**
 * Devuelve el valor de la cara que mira a la camara (+Z) con esa orientacion.
 * Es la operacion inversa de quaternionForValue y la que usan los tests para
 * comprobar que el dado se para en el numero anunciado.
 *
 * @param {{x: number, y: number, z: number, w: number}} quaternion
 * @returns {number} valor de 1 a 6.
 */
export function faceTowardCamera(quaternion) {
  let best = 0;
  let bestZ = -Infinity;

  FACE_NORMALS.forEach((normal, index) => {
    const { z } = rotateVector(quaternion, normal);
    if (z > bestZ) {
      bestZ = z;
      best = index;
    }
  });

  return FACE_VALUES[best];
}

/**
 * Desaceleracion del giro: rapido al principio, casi parado al final.
 *
 * @param {number} t progreso normalizado de 0 a 1.
 * @returns {number}
 */
export function easeOutCubic(t) {
  const clamped = Math.min(1, Math.max(0, t));
  return 1 - (1 - clamped) ** 3;
}

/**
 * Altura del rebote sobre la mesa. Vale 0 al empezar y al terminar, con
 * rebotes cada vez mas bajos por el factor (1 - t)^2.
 *
 * @param {number} t progreso normalizado de 0 a 1.
 * @param {{amplitude?: number, bounces?: number}} [options]
 * @returns {number} altura, siempre >= 0.
 */
export function bounceOffset(t, { amplitude = 1.6, bounces = 3 } = {}) {
  const clamped = Math.min(1, Math.max(0, t));
  const decay = (1 - clamped) ** 2;
  return amplitude * decay * Math.abs(Math.sin(Math.PI * bounces * clamped));
}

/**
 * Prepara la animacion de un lanzamiento.
 *
 * El truco esta en construir la orientacion como `objetivo x giro(t)`, donde el
 * giro restante decae hasta 0: en t = 1 el giro desaparece y queda exactamente
 * la orientacion objetivo. Asi el dado nunca se para en una cara equivocada,
 * que era el riesgo de encadenar rotaciones aleatorias.
 *
 * @param {object} options
 * @param {number} options.value valor en el que debe pararse el dado.
 * @param {() => number} [options.rng] aleatoriedad, inyectable.
 * @param {number} [options.turns] vueltas completas antes de parar.
 * @param {number} [options.amplitude] altura del rebote.
 * @returns {{value: number, orientationAt: (t: number) => object, heightAt: (t: number) => number}}
 */
export function createRollAnimation({ value, rng = Math.random, turns = 4, amplitude = 1.6 }) {
  if (!isDiceValue(value)) throw new RangeError(`Valor de dado no valido: ${value}`);

  const target = quaternionForValue(value);
  // Eje de volteo aleatorio para que dos lanzamientos no se vean iguales.
  const axis = { x: rng() * 2 - 1, y: rng() * 2 - 1, z: rng() * 2 - 1 };
  if (axis.x === 0 && axis.y === 0 && axis.z === 0) axis.y = 1;
  // Media vuelta extra (aleatoria, nunca entera): con un numero exacto de vueltas
  // la pose inicial coincidiria con la final y el dado pareceria salir ya resuelto.
  const totalAngle = (turns + 0.25 + rng() * 0.5) * Math.PI * 2;

  return {
    value,
    orientationAt(t) {
      const remaining = totalAngle * (1 - easeOutCubic(t));
      return multiplyQuaternions(target, quaternionFromAxisAngle(axis, remaining));
    },
    heightAt(t) {
      return bounceOffset(t, { amplitude, bounces: 3 });
    },
  };
}
