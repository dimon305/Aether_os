import { element } from '../security/sanitizer.js';

export function appFrame(body, { title, icon = '', actions = [], onClose = null }) {
  const titlebar = element('div', { class: 'app-titlebar glass-strong' }, [
    element('span', { text: `${icon} ${title}` }),
    element('span', { class: 'spacer' }),
    ...actions,
    onClose ? element('button', { class: 'btn btn-icon btn-ghost', text: '✕', title: 'Закрыть', onclick: onClose }) : null
  ]);
  const content = element('div', { class: 'app-body' });
  body.appendChild(titlebar);
  body.appendChild(content);
  return { titlebar, content };
}
