import { appFrame } from '../../core/app-frame.js';
import { element } from '../../security/sanitizer.js';
import { createAetherRuntime } from '../../aether-script/runtime.js';
import { LANGUAGE_DOC, STDLIB_DOC, EXAMPLES } from '../../aether-script/docs.js';
import { idbPut, idbGetAll, idbDelete } from '../../core/storage.js';
import { showConfirm, showPrompt, showToast } from '../../core/ui.js';

const KEYWORDS = ['let', 'const', 'fn', 'if', 'else', 'while', 'repeat', 'for', 'in', 'return', 'break', 'continue', 'true', 'false', 'null', 'print'];

function escapeHtmlText(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function highlightAether(source) {
  const lines = String(source).split('\n');
  return lines.map((line) => {
    let result = escapeHtmlText(line);
    result = result.replace(/(&quot;|")(?:[^"\\]|\\.)*\1|"[^"\n]*|'[^'\n]*/g, (match) => `<span class="tok-str">${match}</span>`);
    result = result.replace(/(^|\s)(\d+(?:\.\d+)?)(?=\s|$)/g, '$1<span class="tok-num">$2</span>');
    for (const keyword of KEYWORDS) {
      result = result.replace(new RegExp(`(^|[^A-Za-zА-Яа-яЁё_.])(${keyword})(?=[^A-Za-zА-Яа-яЁё_]|$)`, 'g'), `$1<span class="tok-kw">$2</span>`);
    }
    result = result.replace(/(^|\s)(\/\/.*$)/g, '$1<span class="tok-com">$2</span>');
    return result;
  }).join('\n');
}

export default {
  id: 'script-editor',
  name: 'Aether Script IDE',
  icon: '✨',
  tint: '#cdb4db',
  mount(body, { close }) {
    const { content } = appFrame(body, {
      title: 'Aether Script IDE', icon: '✨', onClose: close,
      actions: [
        element('button', { class: 'btn', text: 'Примеры', onclick: () => showExamples() }),
        element('button', { class: 'btn', text: 'Справка', onclick: () => showDoc() }),
        element('button', { class: 'btn btn-primary', text: '▶ Запуск', onclick: () => runProgram() })
      ]
    });

    let stopRequested = false;
    let activeRuntime = null;
    let currentId = null;

    const editorWrap = element('div', { class: 'glass', style: 'padding:0;overflow:hidden;position:relative' });
    const gutter = element('div', {
      style: 'position:absolute;left:0;top:0;bottom:0;width:44px;padding:14px 6px;text-align:right;font-family:monospace;font-size:14px;line-height:1.5;color:var(--text-3);background:rgba(28,35,51,0.04);user-select:none;pointer-events:none'
    });
    const editor = element('textarea', {
      class: 'scroll',
      spellcheck: 'false',
      placeholder: '// Напишите программу на Aether Script\nprint("Привет, Aether!")',
      style: 'width:100%;min-height:220px;border:none;outline:none;resize:vertical;background:transparent;font-family:monospace;font-size:14px;line-height:1.5;padding:14px 14px 14px 50px;color:var(--text-1);white-space:pre;overflow:auto'
    });
    editorWrap.appendChild(gutter);
    editorWrap.appendChild(editor);

    const highlightLayer = element('pre', {
      class: 'scroll',
      style: 'display:none;min-height:220px;font-family:monospace;font-size:14px;line-height:1.5;padding:14px 14px 14px 50px;margin:0;white-space:pre-wrap;word-break:break-word'
    });
    editorWrap.appendChild(highlightLayer);

    function updateGutter() {
      const count = editor.value.split('\n').length;
      gutter.textContent = Array.from({ length: count }, (_, i) => i + 1).join('\n');
    }
    editor.addEventListener('input', () => { updateGutter(); });
    editor.addEventListener('scroll', () => {
      gutter.style.top = (-editor.scrollTop) + 'px';
      highlightLayer.scrollTop = editor.scrollTop;
    });
    editor.addEventListener('keydown', (event) => {
      if (event.key === 'Tab') {
        event.preventDefault();
        const start = editor.selectionStart;
        editor.value = editor.value.slice(0, start) + '  ' + editor.value.slice(editor.selectionEnd);
        editor.selectionStart = editor.selectionEnd = start + 2;
      }
    });

    const consoleBox = element('div', {
      class: 'scroll',
      style: 'background:rgba(28,35,51,0.92);color:#e8f0ff;font-family:monospace;font-size:13px;line-height:1.5;min-height:140px;max-height:240px;overflow:auto;padding:12px;border-radius:12px;margin-top:12px;white-space:pre-wrap'
    });

    const buttonRow = element('div', { style: 'display:flex;gap:8px;margin-top:12px;flex-wrap:wrap' }, [
      element('button', {
        class: 'btn btn-danger', text: '■ Стоп',
        onclick: () => {
          stopRequested = true;
          activeRuntime?.cancel();
          log('⚠ Выполнение остановлено', '#ffd166');
        }
      }),
      element('button', { class: 'btn', text: 'Очистить вывод', onclick: () => { consoleBox.textContent = ''; } }),
      element('button', { class: 'btn', text: 'Сохранить', onclick: () => saveProgram() }),
      element('button', { class: 'btn', text: 'Мои скрипты', onclick: () => listPrograms() })
    ]);

    content.appendChild(editorWrap);
    content.appendChild(buttonRow);
    content.appendChild(consoleBox);
    updateGutter();

    function log(text, color = '#e8f0ff') {
      const line = element('div', { text, style: `color:${color}` });
      consoleBox.appendChild(line);
      consoleBox.scrollTop = consoleBox.scrollHeight;
    }

    function runProgram() {
      const source = editor.value;
      consoleBox.textContent = '';
      log('▶ Запуск…', '#8ecae6');
      const started = performance.now();
      activeRuntime = createAetherRuntime({
        print: (line) => log(line),
        clear: () => { consoleBox.textContent = ''; },
        toast: (message) => showToast(message),
        storageNamespace: currentId || 'scratch'
      });
      const result = activeRuntime.run(source);
      const elapsed = Math.round(performance.now() - started);
      if (result.ok) {
        log(`✓ Готово за ${elapsed} мс`, '#7ee8a2');
      } else {
        log(`✗ Ошибка: ${result.error.message}`, '#ff9aa2');
      }
    }

    async function saveProgram() {
      const name = await showPrompt({ title: 'Сохранить скрипт', placeholder: 'Название программы', value: currentId ? (savedName || '') : '' });
      if (!name || !name.trim()) return;
      const id = currentId || 's' + Date.now();
      currentId = id;
      savedName = name.trim();
      await idbPut('scripts', { id, name: savedName, code: editor.value, updated: Date.now() });
      showToast('Скрипт сохранён');
    }

    let savedName = '';

    async function listPrograms() {
      const scripts = (await idbGetAll('scripts')).sort((a, b) => b.updated - a.updated);
      const backdrop = element('div', { class: 'modal-backdrop', onclick: (event) => { if (event.target === backdrop) backdrop.remove(); } }, [
        element('div', { class: 'modal glass-strong', style: 'max-height:70vh;overflow:auto' }, [
          element('h3', { text: 'Мои скрипты' }),
          scripts.length === 0
            ? element('p', { text: 'Сохранённых скриптов нет' })
            : scripts.map((script) => element('div', { class: 'glass', style: 'padding:12px;margin-top:8px;display:flex;gap:10px;align-items:center' }, [
              element('div', {
                text: script.name, style: 'flex:1;cursor:pointer;font-weight:600',
                onclick: () => {
                  editor.value = script.code;
                  currentId = script.id;
                  savedName = script.name;
                  updateGutter();
                  backdrop.remove();
                }
              }),
              element('button', {
                class: 'btn btn-icon btn-ghost', text: '🗑',
                onclick: async () => {
                  const ok = await showConfirm({ title: 'Удалить скрипт?', text: script.name, danger: true, confirmLabel: 'Удалить' });
                  if (!ok) return;
                  await idbDelete('scripts', script.id);
                  backdrop.remove();
                  listPrograms();
                }
              })
            ])),
          element('button', { class: 'btn btn-ghost', text: 'Закрыть', style: 'width:100%;margin-top:12px', onclick: () => backdrop.remove() })
        ])
      ]);
      content.appendChild(backdrop);
    }

    function showExamples() {
      const backdrop = element('div', { class: 'modal-backdrop' }, [
        element('div', { class: 'modal glass-strong', style: 'max-height:70vh;overflow:auto' }, [
          element('h3', { text: 'Примеры программ' }),
          EXAMPLES.map((example) => element('button', {
            class: 'btn', text: example.name, style: 'width:100%;margin-top:8px;justify-content:flex-start',
            onclick: () => {
              editor.value = example.code;
              currentId = null;
              updateGutter();
              backdrop.remove();
            }
          })),
          element('button', { class: 'btn btn-ghost', text: 'Закрыть', style: 'width:100%;margin-top:12px', onclick: () => backdrop.remove() })
        ])
      ]);
      content.appendChild(backdrop);
    }

    function showDoc() {
      const backdrop = element('div', { class: 'modal-backdrop' }, [
        element('div', { class: 'modal glass-strong', style: 'max-height:75vh;overflow:auto' }, [
          element('h3', { text: 'Справка по языку' }),
          element('pre', { text: LANGUAGE_DOC, style: 'font-size:12px;white-space:pre-wrap;background:rgba(28,35,51,0.05);padding:12px;border-radius:10px' }),
          element('h3', { text: 'Стандартная библиотека', style: 'margin-top:12px' }),
          STDLIB_DOC.map((item) => element('div', { style: 'margin-top:8px;font-size:13px' }, [
            element('div', { text: item.signature, style: 'font-family:monospace;font-weight:600' }),
            element('div', { text: item.description, style: 'color:var(--text-2);font-size:12px' })
          ])),
          element('button', { class: 'btn btn-ghost', text: 'Закрыть', style: 'width:100%;margin-top:12px', onclick: () => backdrop.remove() })
        ])
      ]);
      content.appendChild(backdrop);
    }

    editor.value = EXAMPLES[0].code;
    updateGutter();
  }
};
