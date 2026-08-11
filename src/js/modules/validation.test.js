import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DICE_SIZE,
  DICE_COUNT,
  parseHexColor,
  clampDiceSize,
  clampDiceCount,
  parseColorPair,
} from './validation.js';

test('parseHexColor normaliza la forma larga', () => {
  assert.equal(parseHexColor('#FF1744'), '#ff1744');
  assert.equal(parseHexColor('ff1744'), '#ff1744');
  assert.equal(parseHexColor('  #FF1744  '), '#ff1744');
});

test('parseHexColor expande la forma corta', () => {
  assert.equal(parseHexColor('#abc'), '#aabbcc');
  assert.equal(parseHexColor('#FFF'), '#ffffff');
});

test('parseHexColor rechaza entradas invalidas', () => {
  for (const invalid of ['', '#12345', 'rojo', '#gggggg', null, undefined, 42, {}]) {
    assert.equal(parseHexColor(invalid), null, `deberia rechazar ${JSON.stringify(invalid)}`);
  }
});

test('parseHexColor no deja pasar inyeccion en el atributo de estilo', () => {
  assert.equal(parseHexColor('red; background: url(javascript:alert(1))'), null);
});

test('clampDiceSize recorta al rango del slider', () => {
  assert.equal(clampDiceSize(120), 120);
  assert.equal(clampDiceSize(10), DICE_SIZE.min);
  assert.equal(clampDiceSize(9999), DICE_SIZE.max);
  assert.equal(clampDiceSize('130'), 130);
});

test('clampDiceSize cae al valor por defecto con entradas no numericas', () => {
  for (const invalid of ['abc', '', null, undefined, NaN, {}]) {
    assert.equal(clampDiceSize(invalid), DICE_SIZE.default);
  }
});

test('clampDiceCount respeta el maximo de dados', () => {
  assert.equal(clampDiceCount(1), 1);
  assert.equal(clampDiceCount(3), DICE_COUNT.max);
  assert.equal(clampDiceCount(7), DICE_COUNT.max);
  assert.equal(clampDiceCount(0), DICE_COUNT.min);
  assert.equal(clampDiceCount('dos'), DICE_COUNT.default);
});

test('parseColorPair valida cara y puntos a la vez', () => {
  assert.deepEqual(parseColorPair({ color: '#FFF', dotColor: '#000000' }), {
    color: '#ffffff',
    dotColor: '#000000',
  });
  assert.equal(parseColorPair({ color: '#ffffff', dotColor: 'nope' }), null);
  assert.equal(parseColorPair({ color: 'nope', dotColor: '#000000' }), null);
});

test('parseColorPair rechaza puntos del mismo color que la cara', () => {
  // Un dado con los puntos del color de la cara seria ilegible.
  assert.equal(parseColorPair({ color: '#ffffff', dotColor: '#FFF' }), null);
});
