import { bus } from './event-bus.js';
import { openApp, closeAllApps } from './app-manager.js';

let applying = false;

function parseHash() {
  const hash = location.hash.replace(/^#\/?/, '');
  if (!hash || hash === 'home') return { screen: 'home' };
  const parts = hash.split('/');
  if (parts[0] === 'app' && parts[1]) return { screen: 'app', id: parts[1], args: parts.slice(2) };
  return { screen: 'home' };
}

export function navigate(screen, id = '') {
  const target = screen === 'app' ? `#/app/${id}` : '#/home';
  if (location.hash === target) return;
  location.hash = target;
}

export function initRouter() {
  const apply = () => {
    if (applying) return;
    applying = true;
    try {
      const route = parseHash();
      if (route.screen === 'home') {
        closeAllApps();
        bus.emit('home:show', {});
      } else {
        openApp(route.id, { routeArgs: route.args });
      }
    } finally {
      setTimeout(() => { applying = false; }, 0);
    }
  };
  window.addEventListener('hashchange', apply);
  apply();
}

bus.on('app:opened', ({ id }) => {
  applying = true;
  location.hash = `#/app/${id}`;
  setTimeout(() => { applying = false; }, 0);
});

bus.on('app:closed', () => {
  applying = true;
  location.hash = '#/home';
  setTimeout(() => { applying = false; }, 0);
});
