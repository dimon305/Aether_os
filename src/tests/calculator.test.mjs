import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateExpression } from '../apps/calculator/index.js';

test('базовые операции', () => {
  assert.equal(evaluateExpression('2+3'), 5);
  assert.equal(evaluateExpression('2+3*4'), 14);
  assert.equal(evaluateExpression('(2+3)*4'), 20);
  assert.equal(evaluateExpression('10/4'), 2.5);
  assert.equal(evaluateExpression('-5+2'), -3);
  assert.equal(evaluateExpression('10%3'), 1);
});

test('деление на ноль', () => {
  assert.throws(() => evaluateExpression('1/0'), /Деление на ноль/);
});

test('некорректный ввод отклоняется', () => {
  assert.throws(() => evaluateExpression('2++3'));
  assert.throws(() => evaluateExpression('alert(1)'));
  assert.throws(() => evaluateExpression('(1+2'));
});
