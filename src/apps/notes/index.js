import { appFrame } from '../../core/app-frame.js';
import { idbPut, idbGetAll, idbDelete, idbGet } from '../../core/storage.js';
import { element } from '../../security/sanitizer.js';
import { showConfirm, showPrompt, showToast, emptyState } from '../../core/ui.js';

export default {
  id: 'notes',
  name: 'Заметки',
  icon: '📝',
  tint: '#ffd166',
  mount(body, { close }) {
    const { content } = appFrame(body, {
      title: 'Заметки', icon: '📝', onClose: close,
      actions: [element('button', { class: 'btn btn-primary', text: '+ Новая', onclick: () => createNote() })]
    });

    let notes = [];
    let query = '';

    const list = element('div', { class: 'notes-list' });
    const search = element('input', { class: 'input', placeholder: 'Поиск заметок…' });
    search.addEventListener('input', () => { query = search.value.toLowerCase(); render(); });
    content.appendChild(search);
    content.appendChild(list);

    async function load() {
      notes = (await idbGetAll('notes')).sort((a, b) => b.updated - a.updated);
      render();
    }

    function render() {
      list.textContent = '';
      const filtered = notes.filter((n) => n.title.toLowerCase().includes(query) || n.text.toLowerCase().includes(query));
      if (filtered.length === 0) {
        list.appendChild(emptyState('Заметок нет. Нажмите «+ Новая»'));
        return;
      }
      for (const note of filtered) {
        const card = element('div', {
          class: 'glass note-card',
          style: 'padding:14px;margin-top:10px;cursor:pointer',
          onclick: () => editNote(note.id)
        }, [
          element('div', { text: note.title, style: 'font-weight:600;margin-bottom:4px' }),
          element('div', { text: note.text.slice(0, 120) || 'Пустая заметка', style: 'font-size:13px;color:var(--text-2);white-space:pre-wrap' }),
          element('div', { text: new Date(note.updated).toLocaleString('ru-RU'), style: 'font-size:11px;color:var(--text-3);margin-top:8px' })
        ]);
        list.appendChild(card);
      }
    }

    async function createNote() {
      const title = await showPrompt({ title: 'Новая заметка', placeholder: 'Заголовок' });
      if (title === null || title.trim() === '') return;
      const note = { id: 'n' + Date.now(), title: title.trim().slice(0, 100), text: '', updated: Date.now() };
      await idbPut('notes', note);
      await load();
      editNote(note.id);
    }

    async function editNote(id) {
      const note = await idbGet('notes', id);
      if (!note) return;
      openEditor(note);
    }

    function openEditor(note) {
      content.textContent = '';
      const titleInput = element('input', { class: 'input', value: note.title, placeholder: 'Заголовок', style: 'margin-top:10px;font-weight:600' });
      const textArea = element('textarea', { class: 'textarea', placeholder: 'Текст заметки', style: 'min-height:300px' });
      textArea.value = note.text;
      const status = element('div', { text: '', style: 'font-size:12px;color:var(--text-3);margin:8px 0' });

      const save = async () => {
        note.title = titleInput.value.trim() || 'Без названия';
        note.text = textArea.value;
        note.updated = Date.now();
        await idbPut('notes', note);
        status.textContent = 'Сохранено ✓ ' + new Date().toLocaleTimeString('ru-RU');
        showToast('Заметка сохранена');
      };

      content.appendChild(element('div', { class: 'row', style: 'display:flex;gap:8px;margin-top:10px' }, [
        element('button', { class: 'btn btn-primary', text: 'Сохранить', onclick: save }),
        element('button', { class: 'btn', text: '← К списку', onclick: () => remount() }),
        element('span', { class: 'spacer', style: 'flex:1' }),
        element('button', {
          class: 'btn btn-danger', text: 'Удалить',
          onclick: async () => {
            const ok = await showConfirm({ title: 'Удалить заметку?', text: note.title, confirmLabel: 'Удалить', danger: true });
            if (!ok) return;
            await idbDelete('notes', note.id);
            showToast('Заметка удалена');
            remount();
          }
        })
      ]));
      content.appendChild(titleInput);
      content.appendChild(textArea);
      content.appendChild(status);
      titleInput.addEventListener('input', save);
      textArea.addEventListener('input', save);
    }

    function remount() {
      content.textContent = '';
      content.appendChild(search);
      content.appendChild(list);
      load();
    }

    load();
  }
};
