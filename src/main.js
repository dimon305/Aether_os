import './styles/base.css';
import { registerApps, openApp, runningApps, closeAllApps } from './core/app-manager.js';
import { initRouter, navigate } from './core/router.js';
import { installGlobalHandlers, logError } from './core/error-log.js';
import { apps } from './apps/registry.js';
import { mountHome } from './apps/home/index.js';
import { bus } from './core/event-bus.js';
import { showToast } from './core/ui.js';
import { VERSION } from './version.js';

try {
  installGlobalHandlers();
  registerApps(apps);

  const root = document.getElementById('app');
  const homeControls = mountHome(root, {
    onOpenApp: (id) => openApp(id),
    onLock: () => homeControls.lock()
  });

  bus.on('notify', ({ text }) => showToast(text));

  initRouter();

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && runningApps().length > 0) {
      navigate('home');
    }
  });

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      logError('sw', 'Не удалось зарегистрировать service worker', error.message);
    });
  }

  const boot = document.getElementById('boot');
  if (boot) {
    boot.style.opacity = '0';
    setTimeout(() => boot.remove(), 400);
  }

  console.info(`Aether OS ${VERSION} запущена`);
} catch (error) {
  const boot = document.getElementById('boot');
  if (boot) {
    boot.querySelector('.boot-status').textContent = 'Ошибка запуска. ' + error.message;
  }
  logError('boot', 'Ошибка запуска системы', error.stack || error.message);
}
