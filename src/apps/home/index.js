import { element } from '../../security/sanitizer.js';
import { listApps, runningApps, getRecents, closeApp } from '../../core/app-manager.js';
import { getSettings, setSetting } from '../../core/settings.js';
import { isSafeUrl, buildSearchUrl } from '../../security/url-policy.js';
import { showToast } from '../../core/ui.js';
import { bus } from '../../core/event-bus.js';

export function mountHome(root, { onOpenApp, onLock }) {
  const home = element('div', { id: 'home-screen', style: 'position:absolute;inset:0;display:flex;flex-direction:column;z-index:10;padding-top:var(--safe-t)' });

  /* --- Статус-бар --- */
  const clock = element('div', { text: '--:--', style: 'font-size:44px;font-weight:700;letter-spacing:0.02em' });
  const dateEl = element('div', { text: '', style: 'font-size:14px;color:var(--text-2);margin-top:2px' });
  const statusIcons = element('div', { text: '', style: 'font-size:14px' });
  const statusBar = element('div', { class: 'glass glass-soft', style: 'margin:12px 16px 0;padding:10px 16px;display:flex;align-items:center;gap:8px' }, [
    element('div', { style: 'flex:1' }, [clock, dateEl]),
    statusIcons
  ]);

  function updateClock() {
    const now = new Date();
    const settings = getSettings();
    clock.textContent = now.toLocaleTimeString('ru-RU', {
      hour: '2-digit', minute: '2-digit', hour12: !settings.clock24
    });
    dateEl.textContent = now.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
    statusIcons.textContent = navigator.onLine ? '📶' : '📴';
  }
  updateClock();
  setInterval(updateClock, 10000);

  /* --- Поиск --- */
  const searchInput = element('input', {
    class: 'input', placeholder: '🔍 Поиск в интернете…',
    style: 'margin:12px 16px 0'
  });
  searchInput.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    const value = searchInput.value.trim();
    if (!value) return;
    if (isSafeUrl(value) && /^https?:/i.test(value)) {
      onOpenApp('browser');
      return;
    }
    window.open(buildSearchUrl(value, getSettings().searchEngine), '_blank', 'noopener,noreferrer');
    searchInput.value = '';
  });

  /* --- Виджет календаря (мини) --- */
  const widget = element('div', {
    class: 'glass', style: 'margin:12px 16px 0;padding:12px 16px;display:flex;align-items:center;gap:12px;cursor:pointer'
  }, [
    element('span', { text: '📅', style: 'font-size:24px' }),
    element('div', {}, [
      element('div', { text: 'Календарь', style: 'font-weight:600;font-size:14px' }),
      element('div', { text: 'События и планы', style: 'font-size:12px;color:var(--text-3)' })
    ])
  ]);
  widget.addEventListener('click', () => onOpenApp('calendar'));

  /* --- Сетка приложений --- */
  const grid = element('div', { style: 'display:grid;grid-template-columns:repeat(4,1fr);gap:14px;padding:18px 16px;overflow-y:auto;flex:1;align-content:start' });
  function renderGrid() {
    grid.textContent = '';
    for (const app of listApps()) {
      const item = element('div', {
        style: 'display:flex;flex-direction:column;align-items:center;gap:6px;cursor:pointer',
        onclick: () => onOpenApp(app.id)
      }, [
        element('div', {
          class: 'glass',
          text: app.icon,
          style: `width:56px;height:56px;display:flex;align-items:center;justify-content:center;font-size:26px;border-radius:18px;transition:transform var(--dur-1) var(--ease)`
        }),
        element('span', { text: app.name, style: 'font-size:11px;color:var(--text-2);text-align:center;max-width:74px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' })
      ]);
      grid.appendChild(item);
    }
  }
  renderGrid();
  bus.on('apps:changed', renderGrid);

  /* --- Панель избранного (док) --- */
  const dock = element('div', { class: 'glass glass-strong', style: 'margin:0 16px calc(14px + var(--safe-b));padding:10px;display:flex;justify-content:space-around;gap:8px' });
  const dockApps = ['browser', 'notes', 'calculator', 'settings'];
  function renderDock() {
    dock.textContent = '';
    for (const id of dockApps) {
      const app = listApps().find((item) => item.id === id);
      if (!app) continue;
      dock.appendChild(element('div', {
        class: 'glass',
        text: app.icon,
        style: 'width:48px;height:48px;display:flex;align-items:center;justify-content:center;font-size:22px;border-radius:14px;cursor:pointer',
        onclick: () => onOpenApp(app.id)
      }));
    }
  }
  renderDock();
  bus.on('apps:changed', renderDock);

  /* --- Быстрые настройки и уведомления --- */
  const quickPanel = element('div', {
    class: 'glass glass-strong',
    style: 'position:absolute;left:16px;right:16px;bottom:calc(96px + var(--safe-b));z-index:50;padding:16px;display:none;flex-direction:column;gap:10px'
  });
  const toggles = [
    { label: 'Облегчённый режим', key: 'lightweight', apply: (value) => document.body.classList.toggle('lightweight', value) },
    { label: 'Меньше анимаций', key: 'reduceMotion', apply: () => { } },
    { label: '24-часовой формат', key: 'clock24', apply: () => updateClock() }
  ];
  for (const toggle of toggles) {
    const btn = element('button', {
      class: 'btn',
      text: `${toggle.label}: ${getSettings()[toggle.key] ? 'вкл' : 'выкл'}`,
      onclick: () => {
        const value = !getSettings()[toggle.key];
        setSetting(toggle.key, value);
        toggle.apply(value);
        btn.textContent = `${toggle.label}: ${value ? 'вкл' : 'выкл'}`;
      }
    });
    quickPanel.appendChild(btn);
  }
  quickPanel.appendChild(element('button', { class: 'btn btn-ghost', text: 'Закрыть', onclick: () => { quickPanel.style.display = 'none'; } }));

  const notifPanel = element('div', {
    class: 'glass glass-strong',
    style: 'position:absolute;left:16px;right:16px;top:calc(var(--safe-t) + 8px);z-index:60;padding:16px;display:none;flex-direction:column;gap:8px'
  });

  function renderNotifications() {
    notifPanel.textContent = '';
    notifPanel.appendChild(element('div', { text: 'Уведомления', style: 'font-weight:700' }));
    const recents = runningApps();
    if (recents.length === 0) {
      notifPanel.appendChild(element('div', { text: 'Новых уведомлений нет', style: 'font-size:13px;color:var(--text-3)' }));
    } else {
      for (const id of recents) {
        const app = listApps().find((item) => item.id === id);
        notifPanel.appendChild(element('div', {
          text: `${app?.icon || '📦'} ${app?.name || id} — запущено`,
          style: 'font-size:13px;cursor:pointer',
          onclick: () => { notifPanel.style.display = 'none'; onOpenApp(id); }
        }));
      }
    }
    notifPanel.appendChild(element('button', { class: 'btn btn-ghost', text: 'Закрыть', onclick: () => { notifPanel.style.display = 'none'; } }));
  }

  /* --- Пасхалка: 4 нажатия на логотип --- */
  let eggTaps = 0;
  const eggZone = element('div', {
    text: '✦',
    style: 'position:absolute;right:18px;top:calc(var(--safe-t) + 14px);font-size:22px;color:var(--accent);opacity:0.5;cursor:pointer;z-index:20'
  });
  eggZone.addEventListener('click', () => {
    eggTaps++;
    if (eggTaps === 3) showToast('…ещё раз? 🤫');
    if (eggTaps >= 4) {
      eggTaps = 0;
      document.body.classList.add('aether-party-active');
      for (const el of [eggZone]) el.classList.add('aether-party');
      showToast('🥚 Секретный режим разработчика разблокирован!');
      setSetting('devEgg', true);
      setTimeout(() => { eggZone.classList.remove('aether-party'); document.body.classList.remove('aether-party-active'); }, 4000);
    }
  });

  /* --- Системная навигация --- */
  const navBar = element('div', { class: 'glass glass-strong', style: 'position:absolute;left:0;right:0;bottom:0;display:flex;justify-content:space-around;padding:10px 0;padding-bottom:calc(10px + var(--safe-b));z-index:40' }, [
    element('button', { class: 'btn btn-icon btn-ghost', text: '⏰', title: 'Уведомления', onclick: () => { renderNotifications(); notifPanel.style.display = notifPanel.style.display === 'none' ? 'flex' : 'none'; quickPanel.style.display = 'none'; } }),
    element('button', { class: 'btn btn-icon btn-ghost', text: '▲', title: 'Домой', onclick: () => { quickPanel.style.display = 'none'; notifPanel.style.display = 'none'; } }),
    element('button', { class: 'btn btn-icon btn-ghost', text: '☰', title: 'Меню приложений', onclick: () => onOpenApp('games') }),
    element('button', { class: 'btn btn-icon btn-ghost', text: '⚙', title: 'Быстрые настройки', onclick: () => { quickPanel.style.display = quickPanel.style.display === 'none' ? 'flex' : 'none'; notifPanel.style.display = 'none'; } }),
    element('button', { class: 'btn btn-icon btn-ghost', text: '🔒', title: 'Экран блокировки', onclick: () => onLock() })
  ]);

  home.append(statusBar, searchInput, widget, grid, dock, quickPanel, notifPanel, eggZone, navBar);
  root.appendChild(home);

  /* --- Экран блокировки --- */
  const lockScreen = element('div', {
    id: 'lock-screen',
    style: 'position:absolute;inset:0;z-index:800;display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:linear-gradient(160deg,var(--bg-1),var(--bg-3));backdrop-filter:blur(30px)'
  });
  const lockClock = element('div', { text: '', style: 'font-size:56px;font-weight:700' });
  const lockDate = element('div', { text: '', style: 'font-size:15px;color:var(--text-2)' });
  lockScreen.append(
    element('div', { text: '🔒', style: 'font-size:30px' }),
    lockClock,
    lockDate,
    element('button', {
      class: 'btn btn-primary', text: 'Разблокировать', style: 'margin-top:20px',
      onclick: () => { lockScreen.style.display = 'none'; }
    })
  );
  root.appendChild(lockScreen);

  function lock() {
    lockClock.textContent = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    lockDate.textContent = new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
    lockScreen.style.display = 'flex';
  }

  /* --- Недавние приложения --- */
  const recentsPanel = element('div', {
    id: 'recents-panel',
    class: 'glass glass-strong',
    style: 'position:absolute;inset:auto 16px calc(80px + var(--safe-b)) 16px;z-index:70;padding:16px;display:none;flex-direction:column;gap:8px;max-height:50vh;overflow:auto'
  });
  root.appendChild(recentsPanel);

  function openRecents() {
    recentsPanel.textContent = '';
    recentsPanel.appendChild(element('div', { text: 'Недавние приложения', style: 'font-weight:700' }));
    const recents = getRecents();
    if (recents.length === 0) {
      recentsPanel.appendChild(element('div', { text: 'Нет недавних приложений', style: 'font-size:13px;color:var(--text-3)' }));
    }
    for (const id of recents) {
      const app = listApps().find((item) => item.id === id);
      recentsPanel.appendChild(element('div', { style: 'display:flex;gap:10px;align-items:center' }, [
        element('button', {
          class: 'btn', text: `${app?.icon || '📦'} ${app?.name || id}`, style: 'flex:1;justify-content:flex-start',
          onclick: () => { recentsPanel.style.display = 'none'; onOpenApp(id); }
        }),
        element('button', {
          class: 'btn btn-danger', text: '✕', title: 'Закрыть',
          onclick: () => { closeApp(id); openRecents(); }
        })
      ]));
    }
    recentsPanel.appendChild(element('button', { class: 'btn btn-ghost', text: 'Закрыть панель', onclick: () => { recentsPanel.style.display = 'none'; } }));
    recentsPanel.style.display = 'flex';
  }

  bus.on('recents:changed', () => {
    if (recentsPanel.style.display === 'flex') openRecents();
  });

  function toggleRecents() {
    if (recentsPanel.style.display === 'flex') recentsPanel.style.display = 'none';
    else openRecents();
  }

  return { lock, toggleRecents, updateClock };
}
