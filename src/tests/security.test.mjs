import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, element } from '../security/sanitizer.js';
import { isSafeUrl, normalizeUrl, buildSearchUrl, isProbablyUrl } from '../security/url-policy.js';

test('escapeHtml экранирует XSS', () => {
  assert.equal(escapeHtml('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(escapeHtml('"\'&'), '&quot;&#39;&amp;');
});

test('javascript: URL запрещены', () => {
  assert.equal(isSafeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeUrl('data:text/html,<script>'), false);
  assert.equal(isSafeUrl('vbscript:msgbox'), false);
  assert.equal(isSafeUrl('JAVASCRIPT:x'), false);
  assert.equal(normalizeUrl('javascript:alert(1)'), null);
});

test('https URL разрешены', () => {
  assert.equal(isSafeUrl('https://example.com'), true);
  assert.equal(isSafeUrl('http://example.com/page'), true);
  assert.equal(normalizeUrl('example.com'), 'https://example.com/');
});

test('поисковые URL строятся корректно', () => {
  assert.equal(buildSearchUrl('aether os', 'google'), 'https://www.google.com/search?q=aether%20os');
  assert.equal(buildSearchUrl('аэтер', 'yandex'), 'https://yandex.ru/search/?text=' + encodeURIComponent('аэтер'));
});

test('isProbablyUrl определяет адреса', () => {
  assert.equal(isProbablyUrl('example.com'), true);
  assert.equal(isProbablyUrl('https://site.org/x'), true);
  assert.equal(isProbablyUrl('котики в интернете'), false);
});

test('element запрещает html-атрибут', () => {
  if (typeof document === 'undefined') {
    assert.ok(true, 'DOM недоступен в node — проверяется в браузере');
    return;
  }
  assert.throws(() => element('div', { html: '<b>x</b>' }));
});
