import { appFrame } from '../../core/app-frame.js';
import { element } from '../../security/sanitizer.js';
import { getSettings, setSetting, resetSettings } from '../../core/settings.js';
import { idbClear, storageEstimate, formatBytes } from '../../core/storage.js';
import { showConfirm, showToast } from '../../core/ui.js';
import { bus } from '../../core/event-bus.js';
import { VERSION } from '../../version.js';

function toggle(label, key, hint = '') {
  const settings = getSettings();
  const state = { checked: Boolean(settings[key]) };
  const toggleBtn = element('button', {
    class: 'btn',
    text: state.checked ? 'Вкл ✓' : 'Выкл',
    style: `min-width:92px;${state.checked ? 'background:rgba(47,181,107,0.15);color:var(--ok)' : ''}`,
    onclick: () => {
      state.checked = !state.checked;
      setSetting(key, state.checked);
      applyBodyClass();
      toggleBtn.textContent = state.checked ? 'Вкл ✓' : 'Выкл';
      toggleBtn.style.cssText = `min-width:92px;${state.checked ? 'background:rgba(47,181,107,0.15);color:var(--ok)' : ''}`;
    }
  });
  return element('div', { class: 'glass', style: 'padding:14px;margin-top:10px;display:flex;align-items:center;gap:12px' }, [
    element('div', { style: 'flex:1' }, [
      element('div', { text: label, style: 'font-weight:600' }),
      hint ? element('div', { text: hint, style: 'font-size:12px;color:var(--text-3)' }) : null
    ]),
    toggleBtn
  ]);
}

function applyBodyClass() {
  document.body.classList.toggle('lightweight', Boolean(getSettings().lightweight));
}

export default {
  id: 'settings',
  name: 'Настройки',
  icon: '⚙️',
  tint: '#adb5bd',
  mount(body, { close }) {
    const { content } = appFrame(body, { title: 'Настройки', icon: '⚙️', onClose: close });
    applyBodyClass();

    const engine = getSettings().searchEngine;
    const engineSelect = element('select', { class: 'select', style: 'margin-top:8px' }, [
      element('option', { value: 'google', text: 'Google', selected: engine === 'google' ? '' : null }),
      element('option', { value: 'yandex', text: 'Яндекс', selected: engine === 'yandex' ? '' : null })
    ]);
    engineSelect.value = engine;
    engineSelect.addEventListener('change', () => {
      setSetting('searchEngine', engineSelect.value);
      showToast('Поисковая система: ' + engineSelect.value);
    });

    const storageInfo = element('div', { text: 'Измерение…', style: 'font-size:13px;color:var(--text-2);margin-top:8px' });
    storageEstimate().then(({ usage, quota }) => {
      storageInfo.textContent = `Занято: ${formatBytes(usage)} из ${formatBytes(quota)}`;
    });

    content.appendChild(element('div', { class: 'glass', style: 'padding:14px;margin-top:10px' }, [
      element('div', { text: 'Поисковая система для Aether Browser', style: 'font-weight:600' }),
      engineSelect
    ]));
    content.appendChild(toggle('24-часовой формат часов', 'clock24'));
    content.appendChild(toggle('Уменьшить анимации', 'reduceMotion', 'Также учитывается системная настройка prefers-reduced-motion'));
    content.appendChild(toggle('Облегчённый режим', 'lightweight', 'Отключает размытие и тяжёлые анимации для слабых устройств'));
    content.appendChild(toggle('Экспериментальные функции', 'experimental', 'Включает скрытые возможности системы'));

    content.appendChild(element('div', { class: 'glass', style: 'padding:14px;margin-top:10px' }, [
      element('div', { text: 'Хранилище', style: 'font-weight:600' }),
      storageInfo
    ]));

    content.appendChild(element('div', { class: 'glass', style: 'padding:14px;margin-top:10px' }, [
      element('div', { text: 'Aether OS', style: 'font-weight:600' }),
      element('div', { text: `Версия ${VERSION} · гостевой режим, локальные данные`, style: 'font-size:12px;color:var(--text-3);margin-top:4px' })
    ]));

    content.appendChild(element('button', {
      class: 'btn btn-danger',
      text: 'Сбросить настройки',
      style: 'margin-top:16px;width:100%',
      onclick: async () => {
        const ok = await showConfirm({ title: 'Сбросить настройки?', text: 'Настройки вернутся к значениям по умолчанию. Заметки и файлы не удаляются.', danger: true });
        if (!ok) return;
        resetSettings();
        applyBodyClass();
        showToast('Настройки сброшены');
      }
    }));

    content.appendChild(element('button', {
      class: 'btn btn-danger',
      text: 'Очистить все данные',
      style: 'margin-top:10px;width:100%',
      onclick: async () => {
        const ok = await showConfirm({
          title: 'Удалить все данные?',
          text: 'Будут удалены заметки, файлы, фото, события, скрипты и рекорды. Отменить нельзя.',
          danger: true,
          confirmLabel: 'Удалить всё'
        });
        if (!ok) return;
        for (const store of ['files', 'notes', 'events', 'gallery', 'scripts', 'scores', 'browser']) {
          await idbClear(store);
        }
        bus.emit('notify', { text: 'Все данные удалены' });
        showToast('Все данные удалены');
      }
    }));
  }
};
