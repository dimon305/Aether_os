const BLOCKED_PROTOCOLS = /^(javascript|data|vbscript|file|blob|about):/i;
const SAFE_PROTOCOLS = /^(https?):/i;

export function isSafeUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (trimmed.length === 0 || trimmed.length > 2048) return false;
  if (BLOCKED_PROTOCOLS.test(trimmed)) return false;
  try {
    const url = new URL(trimmed, 'https://example.invalid');
    if (!SAFE_PROTOCOLS.test(url.protocol)) return false;
    return true;
  } catch {
    return false;
  }
}

export function normalizeUrl(rawUrl) {
  if (!isSafeUrl(rawUrl)) return null;
  let value = rawUrl.trim();
  if (!/^[a-z]+:\/\//i.test(value)) value = 'https://' + value;
  try {
    const url = new URL(value);
    if (!SAFE_PROTOCOLS.test(url.protocol)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export const SEARCH_ENGINES = {
  google: {
    name: 'Google',
    buildQuery: (q) => 'https://www.google.com/search?q=' + encodeURIComponent(q)
  },
  yandex: {
    name: 'Яндекс',
    buildQuery: (q) => 'https://yandex.ru/search/?text=' + encodeURIComponent(q)
  }
};

export function buildSearchUrl(query, engine = 'google') {
  const item = SEARCH_ENGINES[engine] || SEARCH_ENGINES.google;
  return item.buildQuery(String(query).slice(0, 512));
}

export function isProbablyUrl(text) {
  const value = text.trim();
  if (/\s/.test(value)) return false;
  if (SAFE_PROTOCOLS.test(value)) return true;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/.*)?$/i.test(value);
}
