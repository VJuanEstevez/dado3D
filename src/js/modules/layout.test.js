import test from 'node:test';
import assert from 'node:assert/strict';

import {
  computeLayout,
  scaleForSize,
  TUMBLE_RADIUS,
} from './layout.js';
import { DICE_SIZE, DICE_COUNT } from './validation.js';

const SIZES = [50, 60, 80, 100, 120, 140, 150];

test('el encuadre de camara NO depende del tamano del dado', () => {
  // Regresion del fallo que dejaba el slider sin efecto visible: si el encuadre
  // crece con el dado, la camara se aleja igual de rapido y el tamano aparente
  // (tamano / distancia) se queda clavado.
  for (const count of [1, 2, 3]) {
    const reference = computeLayout({ count, size: DICE_SIZE.min }).framing;
    for (const size of SIZES) {
      const { framing } = computeLayout({ count, size });
      assert.deepEqual(
        framing,
        reference,
        `el encuadre cambio con size=${size} y ${count} dado(s)`
      );
    }
  }
});

test('el dado si crece con el slider, y de forma proporcional', () => {
  const pequeno = computeLayout({ count: 1, size: 50 }).scale;
  const medio = computeLayout({ count: 1, size: 100 }).scale;
  const grande = computeLayout({ count: 1, size: 150 }).scale;

  assert.ok(pequeno < medio && medio < grande, 'la escala deberia crecer con el slider');
  assert.ok(Math.abs(grande / pequeno - 3) < 1e-9, '150 % deberia ser el triple que 50 %');
  assert.ok(Math.abs(medio / pequeno - 2) < 1e-9, '100 % deberia ser el doble que 50 %');
});

test('las posiciones no se mueven al cambiar el tamano', () => {
  const reference = computeLayout({ count: 3, size: 100 }).positions;
  for (const size of SIZES) {
    assert.deepEqual(computeLayout({ count: 3, size }).positions, reference);
  }
});

test('los dados se reparten centrados alrededor del origen', () => {
  for (const count of [1, 2, 3]) {
    const { positions } = computeLayout({ count, size: 100 });
    assert.equal(positions.length, count);
    const suma = positions.reduce((total, x) => total + x, 0);
    assert.ok(Math.abs(suma) < 1e-9, 'el conjunto deberia quedar centrado');
  }
});

test('al maximo de tamano los dados no se solapan ni girando', () => {
  const { spacing } = computeLayout({ count: 3, size: DICE_SIZE.max });
  const diametro = TUMBLE_RADIUS * 2 * scaleForSize(DICE_SIZE.max);
  assert.ok(spacing > diametro, 'la separacion deberia superar el diametro de volteo');
});

test('el encuadre cabe todos los dados al maximo de tamano', () => {
  for (const count of [1, 2, 3]) {
    const { framing, positions } = computeLayout({ count, size: DICE_SIZE.max });
    const radio = TUMBLE_RADIUS * scaleForSize(DICE_SIZE.max);
    const extremo = Math.max(...positions.map((x) => Math.abs(x))) + radio;
    assert.ok(
      framing.width / 2 >= extremo,
      `con ${count} dados el encuadre (${framing.width / 2}) no cubre el extremo (${extremo})`
    );
  }
});

test('mas dados exigen mas ancho, pero no mas alto', () => {
  const uno = computeLayout({ count: 1, size: 100 }).framing;
  const tres = computeLayout({ count: DICE_COUNT.max, size: 100 }).framing;
  assert.ok(tres.width > uno.width);
  assert.equal(tres.height, uno.height);
});

test('el suelo de la sombra sigue a la base del dado real', () => {
  for (const size of SIZES) {
    const { groundLevel, scale } = computeLayout({ count: 1, size });
    assert.equal(groundLevel, -scale / 2);
  }
});

test('el rebote crece con el dado y siempre es positivo', () => {
  const pequeno = computeLayout({ count: 1, size: 50 }).bounceAmplitude;
  const grande = computeLayout({ count: 1, size: 150 }).bounceAmplitude;
  assert.ok(pequeno > 0 && grande > pequeno);
});

test('el encuadre deja sitio al rebote del dado mas grande', () => {
  const { framing } = computeLayout({ count: 1, size: DICE_SIZE.max });
  const { bounceAmplitude, scale } = computeLayout({ count: 1, size: DICE_SIZE.max });
  assert.ok(framing.height >= bounceAmplitude + scale, 'el dado rebotando se saldria de cuadro');
});
