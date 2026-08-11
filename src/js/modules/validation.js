/**
 * Validacion de toda entrada de usuario antes de que llegue al render.
 * Modulo puro: sin DOM y sin Three.js, para poder probarlo con node --test.
 */

export const DICE_SIZE = Object.freeze({ min: 50, max: 150, step: 10, default: 100 });
export const DICE_COUNT = Object.freeze({ min: 1, max: 3, default: 1 });

const HEX_SHORT = /^#?([0-9a-f]{3})$/i;
const HEX_LONG = /^#?([0-9a-f]{6})$/i;

/**
 * Normaliza un color hexadecimal a la forma `#rrggbb` en minusculas.
 * Acepta la forma corta (`#abc`) y tolera la ausencia de almohadilla.
 *
 * @param {unknown} value color a validar.
 * @returns {string|null} el color normalizado, o null si no es valido.
 */
export function parseHexColor(value) {
  if (typeof value !== 'string') return null;

  const candidate = value.trim();
  const short = candidate.match(HEX_SHORT);
  if (short) {
    // #abc -> #aabbcc
    const expanded = [...short[1]].map((char) => char + char).join('');
    return `#${expanded.toLowerCase()}`;
  }

  const long = candidate.match(HEX_LONG);
  return long ? `#${long[1].toLowerCase()}` : null;
}

/**
 * Restringe el tamano del dado al rango admitido por el slider.
 * Cualquier entrada no numerica cae al valor por defecto en lugar de
 * propagar un NaN hasta la escena.
 *
 * @param {unknown} value porcentaje solicitado.
 * @returns {number} entero dentro de [min, max].
 */
export function clampDiceSize(value) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return DICE_SIZE.default;
  return Math.min(DICE_SIZE.max, Math.max(DICE_SIZE.min, parsed));
}

/**
 * Restringe el numero de dados en juego.
 *
 * @param {unknown} value cantidad solicitada.
 * @returns {number} entero dentro de [min, max].
 */
export function clampDiceCount(value) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return DICE_COUNT.default;
  return Math.min(DICE_COUNT.max, Math.max(DICE_COUNT.min, parsed));
}

/**
 * Valida el par de colores de una opcion de la paleta (cara + puntos).
 * Devuelve null si cualquiera de los dos es invalido: un dado con los puntos
 * del mismo color que la cara seria ilegible.
 *
 * @param {{color: unknown, dotColor: unknown}} pair
 * @returns {{color: string, dotColor: string}|null}
 */
export function parseColorPair({ color, dotColor }) {
  const face = parseHexColor(color);
  const dot = parseHexColor(dotColor);
  if (!face || !dot || face === dot) return null;
  return { color: face, dotColor: dot };
}
