import { bus } from './event-bus.js';
import { element } from '../security/sanitizer.js';
import { logError } from './error-log.js';

const windows = new Map();
let recents = [];
const registry = new Map();

export function registerApp(app) {
  if (!app || !app.id) throw new Error('Приложение без id');
  if (registry.has(app.id)) return;
  registry.set(app.id, app);
}

export function registerApps(apps) {
  for (const app of apps) registerApp(app);
}

export function listApps() {
  return [...registry.values()];
}

export function getApp(id) {
  return registry.get(id) || null;
}

export function isRunning(id) {
  return windows.has(id);
}

export function getRecents() {
  return recents.slice().reverse();
}

export function openApp(id, args = {}) {
  const app = registry.get(id);
  if (!app) {
    bus.emit('notify', { text: `Приложение «${id}» не найдено` });
    return false;
  }
  if (windows.has(id)) {
    focusApp(id);
    return true;
  }
  const appRoot = document.getElementById('app');
  const win = element('div', { class: 'app-window', 'data-app': app.id });
  const body = element('div', { class: 'app-body-full', style: 'display:flex;flex-direction:column;flex:1;overflow:hidden' });
  win.appendChild(body);
  appRoot.appendChild(win);
  windows.set(id, { win, body, app });
  recents = recents.filter((item) => item !== id);
  recents.push(id);
  bus.emit('app:opened', { id, app });
  bus.emit('recents:changed', { recents: getRecents() });
  try {
    app.mount(body, { close: () => closeApp(id), args });
  } catch (error) {
    logError(`app:${id}`, 'Ошибка запуска приложения', error.stack || error.message);
    body.textContent = 'Приложение не удалось запустить. Подробности в журнале ошибок.';
  }
  return true;
}

export function focusApp(id) {
  const entry = windows.get(id);
  if (!entry) return;
  entry.win.style.zIndex = String(200 + windows.size);
}

export function closeApp(id) {
  const entry = windows.get(id);
  if (!entry) return;
  entry.win.classList.add('closing');
  windows.delete(id);
  bus.emit('app:closed', { id });
  bus.emit('recents:changed', { recents: getRecents() });
  setTimeout(() => entry.win.remove(), 150);
}

export function closeAllApps() {
  for (const id of [...windows.keys()]) closeApp(id);
}

export function runningApps() {
  return [...windows.keys()];
}
