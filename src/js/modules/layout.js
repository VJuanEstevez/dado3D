/**
 * Colocacion de los dados y encuadre de camara.
 *
 * Modulo puro (sin Three.js ni DOM) para poder probarlo con node --test.
 *
 * Regla que da sentido a todo el archivo: el encuadre se calcula sobre un
 * tamano de referencia FIJO (el maximo del slider), nunca sobre el tamano
 * actual. Si la camara se alejara en proporcion al dado, el tamano aparente
 * (tamano / distancia) seria constante y el slider no se notaria en pantalla.
 */
import { DICE_SIZE } from './validation.js';

/** Lado del dado en unidades de escena al 100 %. */
export const BASE_SCALE = 1.6;
/** Separacion entre centros de dados, en lados de dado. */
export const SPACING_RATIO = 1.35;
/** Radio de la esfera que envuelve al cubo girando: media diagonal. */
export const TUMBLE_RADIUS = Math.sqrt(3) / 2;
/** Margen alrededor del contenido, en lados de dado. */
const PADDING_RATIO = 0.6;

/**
 * Lado del dado en unidades de escena para un porcentaje dado.
 *
 * @param {number} size porcentaje ya validado.
 * @returns {number}
 */
export function scaleForSize(size) {
  return (size / 100) * BASE_SCALE;
}

/**
 * Altura del rebote para un dado de ese lado.
 *
 * @param {number} scale
 * @returns {number}
 */
export function bounceAmplitudeFor(scale) {
  return scale * 0.9;
}

/**
 * Calcula posiciones, escala y encuadre para la configuracion actual.
 *
 * @param {{count: number, size: number}} options
 * @returns {{
 *   scale: number, spacing: number, positions: number[], groundLevel: number,
 *   bounceAmplitude: number, framing: {width: number, height: number}
 * }}
 */
export function computeLayout({ count, size }) {
  const scale = scaleForSize(size);

  // Referencia fija: el hueco reservado es el que hace falta con los dados al
  // maximo, asi las posiciones no bailan al mover el slider y al 150 % sigue
  // cabiendo todo.
  const reference = scaleForSize(DICE_SIZE.max);
  const spacing = reference * (1 + SPACING_RATIO);
  const referenceDiameter = TUMBLE_RADIUS * 2 * reference;

  const positions = Array.from(
    { length: count },
    (unused, index) => (index - (count - 1) / 2) * spacing
  );

  return {
    scale,
    spacing,
    positions,
    // El suelo que recoge la sombra sigue a la cara inferior del dado real.
    groundLevel: -scale / 2,
    bounceAmplitude: bounceAmplitudeFor(scale),
    framing: {
      width: Math.max(0, count - 1) * spacing + referenceDiameter + reference * PADDING_RATIO,
      height:
        referenceDiameter + bounceAmplitudeFor(reference) + reference * PADDING_RATIO,
    },
  };
}
