import { appFrame } from '../../core/app-frame.js';
import { element } from '../../security/sanitizer.js';
import { LANGUAGE_DOC, STDLIB_DOC } from '../../aether-script/docs.js';

export default {
  id: 'help',
  name: 'Справка',
  icon: '❓',
  tint: '#bdb2ff',
  mount(body, { close }) {
    const { content } = appFrame(body, { title: 'Справка', icon: '❓', onClose: close });

    const sections = [
      {
        title: 'О системе',
        render: () => [
          element('p', { text: 'Aether OS — модульная веб-оболочка для Android-смартфонов: домашний экран, приложения, собственный язык Aether Script, терминал и административная панель. Работает как PWA и внутри Android WebView.', style: 'font-size:14px;line-height:1.6;color:var(--text-2)' })
        ]
      },
      {
        title: 'Навигация',
        render: () => [
          element('p', { text: '• Свайп вверх или кнопка «▲» — домашний экран\n• Кнопка «□» — недавние приложения\n• Приложения открываются на весь экран\n• Данные хранятся локально: IndexedDB и localStorage', style: 'font-size:14px;line-height:1.7;white-space:pre-wrap;color:var(--text-2)' })
        ]
      },
      {
        title: 'Aether Script — язык',
        render: () => [element('pre', { text: LANGUAGE_DOC, style: 'font-size:12px;white-space:pre-wrap;background:rgba(255,255,255,0.5);padding:14px;border-radius:12px;line-height:1.5' })]
      },
      {
        title: 'Стандартная библиотека',
        render: () => STDLIB_DOC.map((item) => element('div', { class: 'glass', style: 'padding:12px;margin-top:10px' }, [
          element('div', { text: item.signature, style: 'font-family:monospace;font-size:13px;font-weight:600' }),
          element('div', { text: item.description + '  ·  пример: ' + item.example, style: 'font-size:12px;color:var(--text-2);margin-top:4px' })
        ]))
      }
    ];

    let current = 0;
    const tabs = element('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px' });
    const view = element('div', {});
    content.appendChild(tabs);
    content.appendChild(view);

    function renderSection() {
      tabs.textContent = '';
      sections.forEach((section, index) => {
        tabs.appendChild(element('button', {
          class: `btn ${index === current ? 'btn-primary' : 'btn-ghost'}`,
          text: section.title,
          style: 'font-size:13px;padding:8px 12px',
          onclick: () => { current = index; renderSection(); }
        }));
      });
      view.textContent = '';
      for (const node of sections[current].render()) view.appendChild(node);
    }

    renderSection();
  }
};
