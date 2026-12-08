import { localStorageSafe } from './storage.js';
import { bus } from './event-bus.js';

const KEY = 'aether.settings';
const defaults = {
  searchEngine: 'google',
  reduceMotion: false,
  lightweight: false,
  wallpaper: 'aether',
  clock24: true,
  experimental: false,
  devEgg: false,
  guest: false
};

let state = { ...defaults, ...(localStorageSafe.get(KEY, {}) || {}) };

export function getSetting(key) {
  return state[key];
}

export function getSettings() {
  return { ...state };
}

export function setSetting(key, value) {
  state[key] = value;
  localStorageSafe.set(KEY, state);
  bus.emit('settings:changed', { key, value });
  return value;
}

export function resetSettings() {
  state = { ...defaults };
  localStorageSafe.set(KEY, state);
  bus.emit('settings:changed', { key: '*', value: defaults });
}
