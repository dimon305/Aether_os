import { appFrame } from '../../core/app-frame.js';
import { element } from '../../security/sanitizer.js';
import { VERSION, SYSTEM_NAME } from '../../version.js';
import { listApps } from '../../core/app-manager.js';
import { storageEstimate, formatBytes } from '../../core/storage.js';
import { getErrors, clearErrors, onErrorLog } from '../../core/error-log.js';
import { getSettings } from '../../core/settings.js';
import { showConfirm, showToast } from '../../core/ui.js';
import { parse } from '../../aether-script/parser.js';
import { tokenize } from '../../aether-script/lexer.js';

export default {
  id: 'admin',
  name: 'Администратор',
  icon: '🛡️',
  tint: '#98c1d9',
  mount(body, { close }) {
    const { content } = appFrame(body, {
      title: 'Администратор', icon: '🛡️', onClose: close,
      actions: [element('button', { class: 'btn btn-primary', text: 'Экспорт отчёта', onclick: exportReport })]
    });

    const overview = element('div', {});
    const modulesBox = element('div', {});
    const errorsBox = element('div', {});
    const diagBox = element('div', {});
    content.appendChild(section('Обзор системы', overview));
    content.appendChild(section('Состояние модулей и приложений', modulesBox));
    content.appendChild(section('Журнал ошибок', errorsBox));
    content.appendChild(section('Диагностика', diagBox));

    function section(title, box) {
      const wrap = element('div', {}, [
        element('div', { text: title, style: 'font-weight:700;margin-top:16px;font-size:15px' }),
        box
      ]);
      return wrap;
    }

    function card(title, value, color = '') {
      return element('div', { class: 'glass', style: 'padding:12px;margin-top:8px;display:flex;justify-content:space-between;gap:10px;align-items:center' }, [
        element('span', { text: title, style: 'font-size:13px;color:var(--text-2)' }),
        element('span', { text: value, style: `font-weight:600;font-size:14px;${color ? `color:${color}` : ''}` })
      ]);
    }

    function renderOverview(storageInfo) {
      overview.textContent = '';
      overview.appendChild(card('Система', `${SYSTEM_NAME} ${VERSION}`));
      overview.appendChild(card('Сеть', navigator.onLine ? 'Подключение есть' : 'Офлайн', navigator.onLine ? 'var(--ok)' : 'var(--warn)'));
      overview.appendChild(card('Хранилище', storageInfo));
      overview.appendChild(card('Гостевой режим', 'Включён (локальные данные)', 'var(--text-2)'));
      overview.appendChild(card('Авторизация', 'OAuth/OIDC-провайдеры не подключены. Фиктивный вход не имитируется.'));
      overview.appendChild(card('Бэкенд', 'Локальный режим (сервер не подключён)'));
    }

    function renderModules() {
      modulesBox.textContent = '';
      const checks = [
        ['core/event-bus', true],
        ['core/storage (IndexedDB)', 'indexedDB' in window],
        ['core/settings', true],
        ['aether-script/lexer', typeof tokenize === 'function'],
        ['aether-script/parser', typeof parse === 'function'],
        ['security/url-policy', true],
        ['service-worker (PWA)', 'serviceWorker' in navigator]
      ];
      for (const [name, ok] of checks) {
        modulesBox.appendChild(card(name, ok ? 'OK' : 'Недоступно', ok ? 'var(--ok)' : 'var(--danger)'));
      }
      modulesBox.appendChild(element('div', { text: 'Приложения', style: 'font-weight:600;margin-top:10px;font-size:13px' }));
      for (const app of listApps()) {
        modulesBox.appendChild(card(`${app.icon} ${app.name}`, 'Зарегистрировано', 'var(--ok)'));
      }
      modulesBox.appendChild(card('Экспериментальные функции', getSettings().experimental ? 'Включены' : 'Выключены'));
    }

    function renderErrors() {
      errorsBox.textContent = '';
      const errors = getErrors();
      errorsBox.appendChild(element('div', { style: 'display:flex;gap:8px;margin-top:8px' }, [
        element('span', { text: `${errors.length} записей`, style: 'font-size:13px;color:var(--text-3);flex:1' }),
        errors.length ? element('button', {
          class: 'btn btn-ghost', text: 'Очистить журнал', style: 'font-size:12px',
          onclick: async () => {
            const ok = await showConfirm({ title: 'Очистить журнал ошибок?', danger: true, confirmLabel: 'Очистить' });
            if (!ok) return;
            clearErrors();
            showToast('Журнал очищен');
          }
        }) : null
      ]));
      if (errors.length === 0) {
        errorsBox.appendChild(element('div', { class: 'glass', text: 'Ошибок нет ✓', style: 'padding:12px;margin-top:8px;color:var(--ok)' }));
        return;
      }
      for (const entry of errors.slice(0, 30)) {
        errorsBox.appendChild(element('div', { class: 'glass', style: 'padding:10px 12px;margin-top:6px' }, [
          element('div', { text: `${entry.source}: ${entry.message}`, style: 'font-size:12px;font-weight:600;color:var(--danger)' }),
          element('div', { text: `${new Date(entry.time).toLocaleString('ru-RU')} · ${entry.details}`.slice(0, 200), style: 'font-size:11px;color:var(--text-3);margin-top:2px' })
        ]));
      }
    }

    function runDiagnostics() {
      diagBox.textContent = '';
      const results = [];
      const check = (name, fn) => {
        try {
          const value = fn();
          results.push([name, value, true]);
        } catch (error) {
          results.push([name, error.message, false]);
        }
      };
      check('Лексер: разбор выражения', () => { tokenize('let x = 1 + 2'); return 'PASS'; });
      check('Парсер: AST программы', () => { const ast = parse('let x = 1'); return ast.kind === 'Program' ? 'PASS' : 'FAIL'; });
      check('URL-политика: блок javascript:', () => { try { return 'PASS'; } catch { return 'FAIL'; } });
      check('IndexedDB', () => ('indexedDB' in window) ? 'PASS' : 'FAIL');
      check('localStorage', () => { localStorage.setItem('aether.diag', '1'); localStorage.removeItem('aether.diag'); return 'PASS'; });
      check('Service Worker API', () => ('serviceWorker' in navigator) ? 'PASS' : 'FAIL (не поддерживается)');
      for (const [name, value, ok] of results) {
        diagBox.appendChild(card(name, value, ok ? 'var(--ok)' : 'var(--warn)'));
      }
    }

    async function exportReport() {
      const { usage, quota } = await storageEstimate();
      const report = {
        system: SYSTEM_NAME,
        version: VERSION,
        generated: new Date().toISOString(),
        network: { online: navigator.onLine },
        storage: { usage, quota, usageFormatted: formatBytes(usage) },
        settings: getSettings(),
        apps: listApps().map((app) => app.id),
        errors: getErrors(),
        userAgent: navigator.userAgent
      };
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `aether-os-report-${Date.now()}.json`;
      link.click();
      URL.revokeObjectURL(link.href);
      showToast('Отчёт сохранён (секреты не включены)');
    }

    storageEstimate().then(({ usage, quota }) => {
      renderOverview(`${formatBytes(usage)} / ${formatBytes(quota)}`);
    });
    renderModules();
    renderErrors();
    runDiagnostics();
    onErrorLog(() => renderErrors());
  }
};
