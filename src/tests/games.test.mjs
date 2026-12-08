import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame2048Api } from '../apps/games/g2048/game.js';

const api = createGame2048Api();

test('пустое поле создаётся', () => {
  const board = api.emptyBoard();
  assert.equal(board.length, 4);
  assert.ok(board.every((row) => row.every((cell) => cell === 0)));
});

test('слайд влево складывает плитки', () => {
  const board = [
    [2, 2, 4, 0],
    [0, 0, 0, 0],
    [2, 0, 0, 2],
    [4, 4, 4, 4]
  ];
  const result = api.move(board, 'left');
  assert.deepEqual(result.board[0], [4, 4, 0, 0]);
  assert.deepEqual(result.board[2], [4, 0, 0, 0]);
  assert.deepEqual(result.board[3], [8, 8, 0, 0]);
  assert.equal(result.gained, 4 + 4 + 8 + 8);
  assert.equal(result.moved, true);
});

test('движение без изменений не считается', () => {
  const board = [
    [2, 4, 2, 4],
    [4, 2, 4, 2],
    [2, 4, 2, 4],
    [4, 2, 4, 2]
  ];
  const result = api.move(board, 'left');
  assert.equal(result.moved, false);
});

test('нет ходов определяется', () => {
  const board = [
    [2, 4, 2, 4],
    [4, 2, 4, 2],
    [2, 4, 2, 4],
    [4, 2, 4, 2]
  ];
  assert.equal(api.hasMoves(board), false);
  assert.equal(api.hasMoves(api.emptyBoard()), true);
});
