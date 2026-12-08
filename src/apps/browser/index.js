import { appFrame } from '../../core/app-frame.js';
import { element } from '../../security/sanitizer.js';
import { normalizeUrl, isProbablyUrl, buildSearchUrl, SEARCH_ENGINES, isSafeUrl } from '../../security/url-policy.js';
import { idbPut, idbGetAll, idbDelete } from '../../core/storage.js';
import { getSettings } from '../../core/settings.js';
import { showConfirm, showToast, emptyState } from '../../core/ui.js';

export default {
  id: 'browser',
  name: 'Aether Browser',
  icon: '🌐',
  tint: '#a8dadc',
  mount(body, { close }) {
    const { content } = appFrame(body, {
      title: 'Aether Browser', icon: '🌐', onClose: close,
      actions: [element('button', { class: 'btn', text: 'Закладки', onclick: () => showBookmarks() })]
    });

    let tabs = [];
    let activeTab = null;
    let historyPanel = null;

    const tabBar = element('div', { id: 'browser-tabs', style: 'display:flex;gap:8px;overflow-x:auto;margin-top:10px;padding-bottom:4px' });
    const urlRow = element('div', { style: 'display:flex;gap:8px;margin-top:8px' });
    const viewport = element('div', { id: 'browser-view', style: 'margin-top:12px' });
    const urlInput = element('input', { class: 'input', placeholder: 'Поиск в интернете или адрес сайта', style: 'flex:1' });

    const backBtn = element('button', { class: 'btn btn-icon btn-ghost', text: '←', title: 'Назад', onclick: () => goBack() });
    const fwdBtn = element('button', { class: 'btn btn-icon btn-ghost', text: '→', title: 'Вперёд', onclick: () => goForward() });
    const reloadBtn = element('button', { class: 'btn btn-icon btn-ghost', text: '⟳', title: 'Обновить', onclick: () => reload() });
    const homeBtn = element('button', { class: 'btn btn-icon btn-ghost', text: '⌂', title: 'Домой', onclick: () => goHome() });
    const starBtn = element('button', { class: 'btn btn-icon btn-ghost', text: '☆', title: 'В закладки', onclick: () => bookmarkCurrent() });

    urlRow.append(backBtn, fwdBtn, reloadBtn, homeBtn, urlInput, starBtn);
    content.appendChild(tabBar);
    content.appendChild(urlRow);
    content.appendChild(viewport);

    urlInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') navigate(urlInput.value);
    });

    function newTab(url = null) {
      const tab = { id: 't' + Date.now(), url, history: [], index: -1 };
      tabs.push(tab);
      activeTab = tab;
      if (url) visit(url);
      else goHome();
      renderTabs();
    }

    function renderTabs() {
      tabBar.textContent = '';
      for (const tab of tabs) {
        const label = tab.url ? new URL(tab.url).hostname.replace(/^www\./, '') : 'Новая вкладка';
        tabBar.appendChild(element('div', {
          class: 'glass' + (tab === activeTab ? ' glass-strong' : ''),
          style: `padding:8px 12px;border-radius:999px;font-size:13px;cursor:pointer;white-space:nowrap;${tab === activeTab ? 'font-weight:600;' : ''}`,
          text: label,
          onclick: () => { activeTab = tab; syncUrlInput(); renderTabs(); }
        }));
      }
      tabBar.appendChild(element('button', {
        class: 'btn btn-icon btn-ghost', text: '+', title: 'Новая вкладка',
        onclick: () => { newTab(); renderTabs(); }
      }));
    }

    function syncUrlInput() {
      urlInput.value = activeTab && activeTab.url ? activeTab.url : '';
      starBtn.textContent = '☆';
    }

    function visit(url) {
      activeTab.url = url;
      activeTab.history = activeTab.history.slice(0, activeTab.index + 1);
      activeTab.history.push(url);
      activeTab.index = activeTab.history.length - 1;
      idbPut('browser', { id: 'h' + Date.now(), url, time: Date.now() });
      syncUrlInput();
      renderTabs();
      renderExternal(url);
    }

    function renderExternal(url) {
      viewport.textContent = '';
      let host = '';
      try { host = new URL(url).hostname; } catch { host = url; }
      viewport.appendChild(element('div', { class: 'glass', style: 'padding:20px;margin-top:4px' }, [
        element('div', { text: '🔒 Открытие внешнего сайта', style: 'font-weight:600;font-size:16px' }),
        element('p', { text: `Адрес: ${host}. Из-за политик CORS, CSP и X-Frame-Options внешние сайты нельзя показать внутри оболочки — они открываются в системном браузере/WebView без обхода защиты.`, style: 'font-size:13px;color:var(--text-2);line-height:1.5;margin:10px 0' }),
        element('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' }, [
          element('button', { class: 'btn btn-primary', text: 'Открыть сайт', onclick: () => openExternal(url) }),
          element('button', { class: 'btn', text: 'Домашняя страница', onclick: () => goHome() })
        ])
      ]));
    }

    function openExternal(url) {
      if (!isSafeUrl(url)) {
        showToast('Адрес заблокирован политикой безопасности');
        return;
      }
      const win = window.open(url, '_blank', 'noopener,noreferrer');
      if (!win) showToast('Разрешите всплывающие окна для открытия сайтов');
    }

    function navigate(text) {
      const value = String(text || '').trim();
      if (!value) return;
      let url;
      if (isProbablyUrl(value)) {
        url = normalizeUrl(value);
        if (!url) {
          showToast('Недопустимый адрес');
          return;
        }
      } else {
        url = buildSearchUrl(value, getSettings().searchEngine);
      }
      visit(url);
      renderExternal(url);
      openExternal(url);
    }

    function goBack() {
      if (!activeTab || activeTab.index <= 0) return;
      activeTab.index--;
      activeTab.url = activeTab.history[activeTab.index];
      syncUrlInput();
      renderTabs();
      renderExternal(activeTab.url);
    }

    function goForward() {
      if (!activeTab || activeTab.index >= activeTab.history.length - 1) return;
      activeTab.index++;
      activeTab.url = activeTab.history[activeTab.index];
      syncUrlInput();
      renderTabs();
      renderExternal(activeTab.url);
    }

    function reload() {
      if (activeTab && activeTab.url) {
        renderExternal(activeTab.url);
        openExternal(activeTab.url);
      }
    }

    function goHome() {
      if (!activeTab) { newTab(); return; }
      activeTab.url = null;
      syncUrlInput();
      renderTabs();
      renderHome();
    }

    function renderHome() {
      viewport.textContent = '';
      viewport.appendChild(element('div', { style: 'text-align:center;padding-top:30px' }, [
        element('div', { text: '✦', style: 'font-size:42px;color:var(--accent)' }),
        element('div', { text: 'Aether Browser', style: 'font-size:20px;font-weight:700;margin-top:6px' }),
        element('p', { text: 'Поиск открывает настоящие страницы Google или Яндекса. Сайты — в системном браузере, без обхода защиты.', style: 'font-size:13px;color:var(--text-2);margin:8px 0 16px' })
      ]));
      const engine = getSettings().searchEngine;
      viewport.appendChild(element('div', { style: 'display:flex;gap:8px;justify-content:center;margin-bottom:20px' }, [
        element('span', { class: 'glass', text: `Поиск: ${SEARCH_ENGINES[engine].name}`, style: 'padding:8px 16px;border-radius:999px;font-size:13px' })
      ]));
      const quick = ['wikipedia.org', 'github.com', 'google.com', 'yandex.ru'];
      const row = element('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;justify-content:center' });
      for (const site of quick) {
        row.appendChild(element('button', {
          class: 'btn', text: site, style: 'font-size:13px',
          onclick: () => navigate(site)
        }));
      }
      viewport.appendChild(row);
      viewport.appendChild(element('div', { style: 'text-align:center;margin-top:24px' }, [
        element('button', { class: 'btn btn-ghost', text: '🕘 История', onclick: () => showHistory() })
      ]));
    }

    function bookmarkCurrent() {
      if (!activeTab || !activeTab.url) {
        showToast('Откройте сайт, чтобы добавить в закладки');
        return;
      }
      idbPut('browser', { id: 'b' + Date.now(), kind: 'bookmark', url: activeTab.url, title: new URL(activeTab.url).hostname, time: Date.now() });
      starBtn.textContent = '★';
      showToast('Добавлено в закладки');
    }

    async function showBookmarks() {
      const records = (await idbGetAll('browser')).filter((record) => record.kind === 'bookmark').sort((a, b) => b.time - a.time);
      openPanel('Закладки', records.length === 0
        ? [emptyState('Закладок пока нет')]
        : records.map((record) => element('div', { class: 'glass', style: 'padding:12px;margin-top:8px;display:flex;gap:10px;align-items:center' }, [
          element('div', {
            text: record.title || record.url, style: 'flex:1;cursor:pointer;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap',
            onclick: () => { historyPanel.remove(); navigate(record.url); }
          }),
          element('button', {
            class: 'btn btn-icon btn-ghost', text: '🗑',
            onclick: async () => { await idbDelete('browser', record.id); historyPanel.remove(); showBookmarks(); }
          })
        ]))
      );
    }

    async function showHistory() {
      const records = (await idbGetAll('browser')).filter((record) => !record.kind).sort((a, b) => b.time - a.time).slice(0, 50);
      openPanel('История', records.length === 0
        ? [emptyState('История пуста')]
        : records.map((record) => element('div', { class: 'glass', style: 'padding:10px 12px;margin-top:6px;display:flex;gap:10px;align-items:center' }, [
          element('div', {
            text: `${record.url}`, style: 'flex:1;cursor:pointer;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap',
            onclick: () => { historyPanel.remove(); navigate(record.url); }
          }),
          element('span', { text: new Date(record.time).toLocaleTimeString('ru-RU'), style: 'font-size:11px;color:var(--text-3)' })
        ]))
      );
    }

    function openPanel(title, children) {
      if (historyPanel) historyPanel.remove();
      historyPanel = element('div', { class: 'modal-backdrop', onclick: (event) => { if (event.target === historyPanel) historyPanel.remove(); } }, [
        element('div', { class: 'modal glass-strong', style: 'max-height:70vh;overflow:auto' }, [
          element('h3', { text: title }),
          ...children,
          element('button', { class: 'btn btn-ghost', text: 'Закрыть', style: 'width:100%;margin-top:12px', onclick: () => historyPanel.remove() })
        ])
      ]);
      content.appendChild(historyPanel);
    }

    newTab();
  }
};
