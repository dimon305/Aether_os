import { bus } from './event-bus.js';

const GUEST_KEY = 'aether.auth.mode';

let currentMode = 'guest';
try {
  const saved = localStorage.getItem(GUEST_KEY);
  if (saved === 'guest') currentMode = 'guest';
} catch {
  currentMode = 'guest';
}

const providers = {
  google: {
    id: 'google',
    name: 'Google',
    type: 'oauth2',
    flow: 'authorization_code + PKCE',
    connected: false,
    note: 'Требуется Client ID и авторизационный сервер. Client Secret хранится только на backend.'
  },
  oidc: {
    id: 'oidc',
    name: 'Другой OIDC-провайдер',
    type: 'oauth2 / oidc',
    flow: 'authorization_code + PKCE',
    connected: false,
    note: 'Требуется issuer URL, Client ID и backend для обмена кода на токены.'
  }
};

export function getAuthState() {
  return {
    mode: currentMode,
    authenticated: false,
    user: null,
    providers: Object.values(providers).map((p) => ({
      id: p.id,
      name: p.name,
      type: p.type,
      flow: p.flow,
      connected: p.connected,
      note: p.note
    })),
    notice: 'Реальная авторизация не подключена. Гостевой режим работает локально, все данные остаются на устройстве.'
  };
}

export function enterGuest() {
  currentMode = 'guest';
  try {
    localStorage.setItem(GUEST_KEY, 'guest');
  } catch {
    /* localStorage недоступен — режим сессии */
  }
  bus.emit('auth:changed', getAuthState());
  return getAuthState();
}

export function isGuest() {
  return currentMode === 'guest';
}
