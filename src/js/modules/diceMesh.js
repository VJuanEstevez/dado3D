/**
 * Construccion de la malla del dado.
 *
 * Se usa BoxGeometry porque trae sus seis grupos de material ya separados, uno
 * por cara, con UV de 0 a 1: eso permite pintar cada cara con su propia textura
 * de canvas. Cambiar de color solo regenera las texturas, sin recrear la malla.
 */
import * as THREE from 'three';

import { FACE_VALUES } from './rollEngine.js';

const TEXTURE_SIZE = 256;
const PIP_RADIUS = TEXTURE_SIZE * 0.072;

/**
 * Calcula la luminancia de un color hex (para determinar contraste automaticamente).
 * Usa la formula ITU-R BT.709 (la misma que los navegadores).
 */
function getLuminance(hexColor) {
  const hex = hexColor.replace('#', '');
  const r = parseInt(hex.substring(0, 2), 16) / 255;
  const g = parseInt(hex.substring(2, 4), 16) / 255;
  const b = parseInt(hex.substring(4, 6), 16) / 255;
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  return lum;
}

/**
 * Elige un color de puntos que contraste bien con el fondo.
 * Si el fondo es claro, puntos negros; si es oscuro, puntos blancos.
 */
function getContrastingDotColor(backgroundColor) {
  const lum = getLuminance(backgroundColor);
  return lum > 0.5 ? '#1a1a1a' : '#ffffff';
}

/**
 * Posicion de los puntos de cada cara en una rejilla de 3x3 ([columna, fila]).
 */
const PIP_LAYOUTS = Object.freeze({
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
});

/**
 * Dibuja una cara del dado en un canvas y la envuelve en una textura.
 *
 * @param {number} value valor de la cara, de 1 a 6.
 * @param {{color: string, dotColor: string}} colors colores ya validados.
 * @returns {THREE.CanvasTexture}
 */
function createFaceTexture(value, { color, dotColor }) {
  const canvas = document.createElement('canvas');
  canvas.width = TEXTURE_SIZE;
  canvas.height = TEXTURE_SIZE;
  const context = canvas.getContext('2d');

  context.fillStyle = color;
  context.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);

  // Bisel: un borde suave hacia el interior da sensacion de canto redondeado
  // sin tener que redondear la geometria (que romperia el mapeado UV por cara).
  const bevel = context.createLinearGradient(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  bevel.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
  bevel.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  bevel.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
  context.fillStyle = bevel;
  context.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);

  context.strokeStyle = 'rgba(0, 0, 0, 0.14)';
  context.lineWidth = TEXTURE_SIZE * 0.045;
  context.strokeRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);

  // Puntos sobre la rejilla de 3x3.
  const margin = TEXTURE_SIZE * 0.26;
  const step = (TEXTURE_SIZE - margin * 2) / 2;

  context.fillStyle = dotColor;
  context.shadowColor = 'rgba(0, 0, 0, 0.35)';
  context.shadowBlur = TEXTURE_SIZE * 0.02;
  context.shadowOffsetY = TEXTURE_SIZE * 0.008;

  for (const [column, row] of PIP_LAYOUTS[value]) {
    context.beginPath();
    context.arc(margin + column * step, margin + row * step, PIP_RADIUS, 0, Math.PI * 2);
    context.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * Crea los seis materiales del dado, en el orden de caras de BoxGeometry.
 *
 * @param {{color: string, dotColor?: string}} colors
 * @returns {THREE.MeshStandardMaterial[]}
 */
function createFaceMaterials(colors) {
  // Si no se proporciona dotColor, calcular automaticamente para mejor contraste.
  const dotColor = colors.dotColor || getContrastingDotColor(colors.color);
  const normalizedColors = { ...colors, dotColor };

  return FACE_VALUES.map(
    (value) =>
      new THREE.MeshStandardMaterial({
        map: createFaceTexture(value, normalizedColors),
        roughness: 0.38,
        metalness: 0.04,
      })
  );
}

/**
 * Crea la malla de un dado.
 *
 * @param {{color: string, dotColor: string}} colors colores ya validados.
 * @returns {THREE.Mesh}
 */
export function createDiceMesh(colors) {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const mesh = new THREE.Mesh(geometry, createFaceMaterials(colors));
  return mesh;
}

/**
 * Repinta las caras con colores nuevos, liberando las texturas anteriores.
 *
 * @param {THREE.Mesh} mesh
 * @param {{color: string, dotColor?: string}} colors colores ya validados.
 */
export function updateDiceColors(mesh, colors) {
  const dotColor = colors.dotColor || getContrastingDotColor(colors.color);
  const normalizedColors = { ...colors, dotColor };

  mesh.material.forEach((material, index) => {
    // Sin dispose() de la textura vieja la GPU se va llenando a cada cambio.
    material.map?.dispose();
    material.map = createFaceTexture(FACE_VALUES[index], normalizedColors);
    material.needsUpdate = true;
  });
}

/**
 * Libera geometria, materiales y texturas de un dado retirado de la escena.
 *
 * @param {THREE.Mesh} mesh
 */
export function disposeDiceMesh(mesh) {
  mesh.geometry.dispose();
  mesh.material.forEach((material) => {
    material.map?.dispose();
    material.dispose();
  });
}
