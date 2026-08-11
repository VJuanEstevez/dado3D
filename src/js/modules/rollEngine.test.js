import test from 'node:test';
import assert from 'node:assert/strict';

import {
  FACE_VALUES,
  rollValue,
  isDiceValue,
  eulerForValue,
  quaternionForValue,
  faceTowardCamera,
  easeOutCubic,
  bounceOffset,
  createRollAnimation,
} from './rollEngine.js';

const VALUES = [1, 2, 3, 4, 5, 6];

test('las caras opuestas suman 7, como en un dado real', () => {
  // Orden de materiales de BoxGeometry: [+X, -X, +Y, -Y, +Z, -Z].
  assert.equal(FACE_VALUES[0] + FACE_VALUES[1], 7);
  assert.equal(FACE_VALUES[2] + FACE_VALUES[3], 7);
  assert.equal(FACE_VALUES[4] + FACE_VALUES[5], 7);
});

test('el dado tiene los seis valores, sin repetidos', () => {
  assert.deepEqual([...FACE_VALUES].sort(), VALUES);
});

test('rollValue solo devuelve enteros de 1 a 6', () => {
  for (let i = 0; i < 1000; i += 1) {
    assert.ok(isDiceValue(rollValue()), 'rollValue salio del rango 1-6');
  }
});

test('rollValue cubre los extremos del rango', () => {
  // rng inyectable: 0 debe dar 1 y el limite superior debe dar 6, sin desbordar.
  assert.equal(rollValue(() => 0), 1);
  assert.equal(rollValue(() => 0.999999), 6);
});

test('cada valor queda mirando a la camara con su orientacion final', () => {
  // Es la comprobacion clave de la migracion a Three.js: el numero que se
  // anuncia tiene que ser el que se ve.
  for (const value of VALUES) {
    assert.equal(faceTowardCamera(quaternionForValue(value)), value);
  }
});

test('eulerForValue devuelve giros simples sobre un solo eje', () => {
  for (const value of VALUES) {
    const euler = eulerForValue(value);
    const nonZero = [euler.x, euler.y, euler.z].filter((angle) => angle !== 0);
    assert.ok(nonZero.length <= 1, `el valor ${value} deberia girar sobre un unico eje`);
  }
});

test('las funciones de orientacion rechazan valores fuera de rango', () => {
  for (const invalid of [0, 7, 1.5, '3', NaN]) {
    assert.throws(() => quaternionForValue(invalid), RangeError);
    assert.throws(() => eulerForValue(invalid), RangeError);
  }
});

test('easeOutCubic va de 0 a 1 y siempre crece', () => {
  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.equal(easeOutCubic(-5), 0, 'deberia recortar por debajo');
  assert.equal(easeOutCubic(5), 1, 'deberia recortar por encima');

  let previous = -Infinity;
  for (let t = 0; t <= 1; t += 0.05) {
    const current = easeOutCubic(t);
    assert.ok(current >= previous, 'easeOutCubic no puede retroceder');
    previous = current;
  }
});

test('easeOutCubic desacelera: avanza mas en la primera mitad', () => {
  assert.ok(easeOutCubic(0.5) > 0.5);
});

test('bounceOffset arranca y acaba en la mesa, sin alturas negativas', () => {
  assert.equal(bounceOffset(0), 0);
  assert.ok(Math.abs(bounceOffset(1)) < 1e-9);

  for (let t = 0; t <= 1; t += 0.01) {
    assert.ok(bounceOffset(t) >= 0, `altura negativa en t=${t}`);
  }
});

test('los rebotes van perdiendo altura', () => {
  const primer = bounceOffset(1 / 6);
  const ultimo = bounceOffset(5 / 6);
  assert.ok(primer > ultimo, 'el ultimo rebote deberia ser mas bajo que el primero');
});

test('la animacion termina exactamente en el valor pedido', () => {
  for (const value of VALUES) {
    const animation = createRollAnimation({ value, rng: () => 0.42 });
    assert.equal(faceTowardCamera(animation.orientationAt(1)), value);
  }
});

test('la animacion mantiene el cuaternion normalizado durante todo el giro', () => {
  const animation = createRollAnimation({ value: 5, rng: () => 0.7 });
  for (let t = 0; t <= 1; t += 0.05) {
    const q = animation.orientationAt(t);
    const length = Math.hypot(q.x, q.y, q.z, q.w);
    assert.ok(Math.abs(length - 1) < 1e-9, `cuaternion sin normalizar en t=${t}`);
  }
});

test('la animacion gira de verdad antes de pararse', () => {
  const animation = createRollAnimation({ value: 3, rng: () => 0.3 });
  const inicio = animation.orientationAt(0);
  const fin = animation.orientationAt(1);
  const iguales = ['x', 'y', 'z', 'w'].every((k) => Math.abs(inicio[k] - fin[k]) < 1e-6);
  assert.ok(!iguales, 'el dado deberia haber girado entre el inicio y el final');
});

test('un eje aleatorio degenerado no rompe la animacion', () => {
  // Si el rng devuelve siempre 0.5 el eje sale (0,0,0) y habria que normalizar
  // un vector nulo: el modulo debe sustituirlo por un eje valido.
  const animation = createRollAnimation({ value: 6, rng: () => 0.5 });
  const q = animation.orientationAt(0.5);
  assert.ok(Number.isFinite(q.x + q.y + q.z + q.w), 'la orientacion salio NaN');
  assert.equal(faceTowardCamera(animation.orientationAt(1)), 6);
});

test('createRollAnimation rechaza valores invalidos', () => {
  assert.throws(() => createRollAnimation({ value: 9 }), RangeError);
});
