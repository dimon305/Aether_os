import { element } from '../security/sanitizer.js';

export function showToast(text, duration = 2200) {
  let wrap = document.querySelector('.toast-wrap');
  if (!wrap) {
    wrap = element('div', { class: 'toast-wrap' });
    document.getElementById('app').appendChild(wrap);
  }
  const toast = element('div', { class: 'toast glass-strong', text });
  wrap.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('hide');
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

export function showConfirm({ title, text, confirmLabel = 'Подтвердить', danger = false }) {
  return new Promise((resolve) => {
    const close = (result) => {
      backdrop.remove();
      resolve(result);
    };
    const backdrop = element('div', { class: 'modal-backdrop' }, [
      element('div', { class: 'modal glass-strong', role: 'dialog' }, [
        element('h3', { text: title }),
        element('p', { text }),
        element('div', { class: 'row' }, [
          element('button', { class: 'btn btn-ghost', text: 'Отмена', onclick: () => close(false) }),
          element('button', {
            class: `btn ${danger ? 'btn-danger' : 'btn-primary'}`,
            text: confirmLabel,
            onclick: () => close(true)
          })
        ])
      ])
    ]);
    document.getElementById('app').appendChild(backdrop);
  });
}

export function showPrompt({ title, text = '', placeholder = '', value = '' }) {
  return new Promise((resolve) => {
    const close = (result) => {
      backdrop.remove();
      resolve(result);
    };
    const input = element('input', { class: 'input', placeholder, value });
    const backdrop = element('div', { class: 'modal-backdrop' }, [
      element('div', { class: 'modal glass-strong', role: 'dialog' }, [
        element('h3', { text: title }),
        text ? element('p', { text }) : null,
        input,
        element('div', { class: 'row', style: 'margin-top:16px' }, [
          element('button', { class: 'btn btn-ghost', text: 'Отмена', onclick: () => close(null) }),
          element('button', { class: 'btn btn-primary', text: 'ОК', onclick: () => close(input.value) })
        ])
      ])
    ]);
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') close(input.value);
      if (event.key === 'Escape') close(null);
    });
    document.getElementById('app').appendChild(backdrop);
    setTimeout(() => input.focus(), 50);
  });
}

export function emptyState(message) {
  return element('div', {
    class: 'empty-state',
    text: message,
    style: 'padding:40px 16px;text-align:center;color:var(--text-3);font-size:14px'
  });
}
