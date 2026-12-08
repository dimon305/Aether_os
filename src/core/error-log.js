import { localStorageSafe } from './storage.js';

const KEY = 'aether.errorlog';
const MAX_ENTRIES = 200;
const listeners = new Set();

function load() {
  return localStorageSafe.get(KEY, []);
}

function save(entries) {
  localStorageSafe.set(KEY, entries.slice(-MAX_ENTRIES));
}

export function logError(source, message, details = '') {
  const entries = load();
  entries.push({
    time: new Date().toISOString(),
    source: String(source),
    message: String(message),
    details: String(details).slice(0, 2000)
  });
  save(entries);
  for (const listener of listeners) {
    try { listener(entries); } catch { /* ignore */ }
  }
}

export function getErrors() {
  return load().slice().reverse();
}

export function clearErrors() {
  save([]);
  for (const listener of listeners) {
    try { listener([]); } catch { /* ignore */ }
  }
}

export function onErrorLog(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function installGlobalHandlers() {
  window.addEventListener('error', (event) => {
    logError('window', event.message, `${event.filename}:${event.lineno}`);
  });
  window.addEventListener('unhandledrejection', (event) => {
    logError('promise', 'Необработанный отказ Promise', event.reason?.stack || event.reason);
  });
}
