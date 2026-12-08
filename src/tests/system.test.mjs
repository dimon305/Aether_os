import { test } from 'node:test';
import assert from 'node:assert/strict';
import { processCommand } from '../apps/terminal/index.js';
import { apps } from '../apps/registry.js';
import { formatBytes } from '../core/storage.js';
import { highlightAether } from '../apps/script-editor/index.js';

test('терминал: help', () => {
  const result = processCommand('help', {});
  assert.equal(result.kind, 'text');
  assert.ok(result.lines.some((line) => line.includes('help')));
});

test('терминал: version содержит Aether OS', () => {
  const result = processCommand('version', {});
  assert.match(result.lines[0], /Aether OS/);
});

test('терминал: echo', () => {
  const result = processCommand('echo привет мир', {});
  assert.deepEqual(result.lines, ['привет мир']);
});

test('терминал: неизвестная команда', () => {
  const result = processCommand('rm -rf /', {});
  assert.match(result.lines[0], /Неизвестная команда/);
});

test('терминал: clear', () => {
  assert.equal(processCommand('clear', {}).kind, 'clear');
});

test('все приложения зарегистрированы и валидны', () => {
  assert.equal(apps.length, 12);
  for (const app of apps) {
    assert.ok(app.id, 'у приложения нет id');
    assert.ok(app.name, 'у приложения нет имени');
    assert.equal(typeof app.mount, 'function');
  }
});

test('форматирование размера', () => {
  assert.equal(formatBytes(0), '0 Б');
  assert.equal(formatBytes(1024), '1.0 КБ');
  assert.equal(formatBytes(1536), '1.5 КБ');
});

test('подсветка синтаксиса не ломает текст', () => {
  const html = highlightAether('let x = 5 // комментарий');
  assert.ok(html.includes('tok-kw'));
  assert.ok(html.includes('let'));
});

test('реестр содержит все системные приложения ТЗ', () => {
  const ids = apps.map((app) => app.id);
  for (const expected of ['browser', 'files', 'notes', 'calculator', 'calendar', 'gallery', 'settings', 'terminal', 'script-editor', 'admin', 'games', 'help']) {
    assert.ok(ids.includes(expected), `нет приложения: ${expected}`);
  }
});
