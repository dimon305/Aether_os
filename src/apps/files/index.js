import { appFrame } from '../../core/app-frame.js';
import { idbPut, idbGetAll, idbDelete, idbGet, formatBytes } from '../../core/storage.js';
import { element } from '../../security/sanitizer.js';
import { showConfirm, showPrompt, showToast, emptyState } from '../../core/ui.js';

const MAX_FILE_SIZE = 5 * 1024 * 1024;

function fileIcon(kind) {
  return { folder: '📁', text: '📄', image: '🖼️', other: '📦' }[kind] || '📦';
}

export default {
  id: 'files',
  name: 'Файлы',
  icon: '📂',
  tint: '#90e0ef',
  mount(body, { close }) {
    const { content } = appFrame(body, {
      title: 'Файлы', icon: '📂', onClose: close,
      actions: [
        element('button', { class: 'btn', text: 'Импорт', onclick: () => importFile() }),
        element('button', { class: 'btn btn-primary', text: '+', onclick: () => createItem() })
      ]
    });

    let items = [];
    let path = '/';
    let sortMode = 'name';
    let query = '';

    const toolbar = element('div', { style: 'display:flex;gap:8px;align-items:center;margin-top:10px' }, [
      element('span', { id: 'files-path', text: '/', style: 'font-size:13px;color:var(--text-2);flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }),
      element('select', { class: 'select', style: 'width:auto;font-size:13px' }, [
        element('option', { value: 'name', text: 'По имени' }),
        element('option', { value: 'size', text: 'По размеру' }),
        element('option', { value: 'date', text: 'По дате' })
      ])
    ]);
    const select = toolbar.querySelector('select');
    select.addEventListener('change', () => { sortMode = select.value; render(); });
    const searchInput = element('input', { class: 'input', placeholder: 'Поиск файлов…', style: 'margin-top:8px' });
    searchInput.addEventListener('input', () => { query = searchInput.value.toLowerCase(); render(); });
    const list = element('div', { class: 'files-list' });
    content.appendChild(toolbar);
    content.appendChild(searchInput);
    content.appendChild(list);

    async function load() {
      items = await idbGetAll('files');
      render();
    }

    function currentDir() {
      return items.filter((item) => item.parent === path);
    }

    function render() {
      content.querySelector('#files-path').textContent = path;
      list.textContent = '';
      let visible = currentDir().filter((item) => item.name.toLowerCase().includes(query));
      visible.sort((a, b) => {
        if (a.kind === 'folder' && b.kind !== 'folder') return -1;
        if (b.kind === 'folder' && a.kind !== 'folder') return 1;
        if (sortMode === 'size') return (b.size || 0) - (a.size || 0);
        if (sortMode === 'date') return b.updated - a.updated;
        return a.name.localeCompare(b.name, 'ru');
      });
      if (path !== '/') {
        list.appendChild(element('div', {
          class: 'glass', text: '↩  ..',
          style: 'padding:14px;margin-top:10px;cursor:pointer',
          onclick: () => { path = path.replace(/\/[^/]+\/$/, '/') || '/'; render(); }
        }));
      }
      if (visible.length === 0 && path === '/') {
        list.appendChild(emptyState('Файлов нет. Создайте файл или импортируйте.'));
        return;
      }
      for (const item of visible) {
        const meta = item.kind === 'folder'
          ? `${item.updated ? new Date(item.updated).toLocaleDateString('ru-RU') : ''}`
          : `${formatBytes(item.size)} · ${new Date(item.updated).toLocaleDateString('ru-RU')}`;
        const row = element('div', { class: 'glass', style: 'padding:14px;margin-top:10px;display:flex;align-items:center;gap:12px' }, [
          element('span', { text: fileIcon(item.kind), style: 'font-size:22px' }),
          element('div', { style: 'flex:1;min-width:0;cursor:pointer', onclick: () => openItem(item) }, [
            element('div', { text: item.name, style: 'font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }),
            element('div', { text: meta, style: 'font-size:11px;color:var(--text-3)' })
          ]),
          element('button', { class: 'btn btn-icon btn-ghost', text: '⋯', title: 'Действия', onclick: () => itemMenu(item) })
        ]);
        list.appendChild(row);
      }
    }

    async function openItem(item) {
      if (item.kind === 'folder') {
        path = path + item.name + '/';
        query = '';
        searchInput.value = '';
        render();
        return;
      }
      if (item.kind === 'text') {
        const record = await idbGet('files', item.id);
        editFile(record);
        return;
      }
      if (item.kind === 'image') {
        viewImage(item);
        return;
      }
      downloadFile(item);
    }

    async function itemMenu(item) {
      const action = await new Promise((resolve) => {
        const backdrop = element('div', { class: 'modal-backdrop', onclick: (e) => { if (e.target === backdrop) { backdrop.remove(); resolve(null); } } }, [
          element('div', { class: 'modal glass-strong' }, [
            element('h3', { text: item.name }),
            element('div', { style: 'display:flex;flex-direction:column;gap:8px' }, [
              item.kind === 'text' ? element('button', { class: 'btn', text: 'Редактировать', onclick: () => { backdrop.remove(); resolve('edit'); } }) : null,
              item.kind === 'text' ? element('button', { class: 'btn', text: 'Переименовать', onclick: () => { backdrop.remove(); resolve('rename'); } }) : null,
              element('button', { class: 'btn', text: 'Скачать / экспорт', onclick: () => { backdrop.remove(); resolve('download'); } }),
              element('button', { class: 'btn btn-danger', text: 'Удалить', onclick: () => { backdrop.remove(); resolve('delete'); } })
            ])
          ])
        ]);
        content.appendChild(backdrop);
      });
      if (action === 'edit') editFile(await idbGet('files', item.id));
      if (action === 'rename') {
        const name = await showPrompt({ title: 'Переименовать', value: item.name });
        if (name && name.trim()) {
          item.name = name.trim().slice(0, 100);
          item.updated = Date.now();
          await idbPut('files', item);
          render();
        }
      }
      if (action === 'download') downloadFile(item);
      if (action === 'delete') {
        const ok = await showConfirm({ title: 'Удалить?', text: item.name, confirmLabel: 'Удалить', danger: true });
        if (!ok) return;
        await idbDelete('files', item.id);
        const children = items.filter((child) => child.parent === item.parent + item.name + '/');
        for (const child of children) await idbDelete('files', child.id);
        showToast('Удалено');
        await load();
      }
    }

    async function createItem() {
      const choice = await new Promise((resolve) => {
        const backdrop = element('div', { class: 'modal-backdrop' }, [
          element('div', { class: 'modal glass-strong' }, [
            element('h3', { text: 'Создать' }),
            element('div', { style: 'display:flex;flex-direction:column;gap:8px' }, [
              element('button', { class: 'btn', text: '📄 Текстовый файл', onclick: () => { backdrop.remove(); resolve('text'); } }),
              element('button', { class: 'btn', text: '📁 Папку', onclick: () => { backdrop.remove(); resolve('folder'); } })
            ])
          ])
        ]);
        content.appendChild(backdrop);
      });
      if (!choice) return;
      const name = await showPrompt({ title: choice === 'text' ? 'Имя файла' : 'Имя папки', placeholder: choice === 'text' ? 'заметка.txt' : 'Документы' });
      if (!name || !name.trim()) return;
      const clean = name.trim().replace(/[\\/]/g, '_').slice(0, 100);
      const record = {
        id: 'f' + Date.now(),
        parent: path,
        name: clean,
        kind: choice === 'text' ? 'text' : 'folder',
        content: '',
        size: 0,
        updated: Date.now()
      };
      await idbPut('files', record);
      await load();
      if (choice === 'text') editFile(record);
    }

    function editFile(record) {
      content.textContent = '';
      const area = element('textarea', { class: 'textarea', style: 'min-height:340px;font-family:monospace' });
      area.value = record.content || '';
      const status = element('div', { text: '', style: 'font-size:12px;color:var(--text-3);margin:8px 0' });
      const save = async () => {
        record.content = area.value;
        record.size = new Blob([area.value]).size;
        record.updated = Date.now();
        await idbPut('files', record);
        status.textContent = 'Сохранено ✓';
      };
      content.appendChild(element('div', { style: 'display:flex;gap:8px;margin-top:10px' }, [
        element('button', { class: 'btn btn-primary', text: 'Сохранить', onclick: save }),
        element('button', { class: 'btn', text: '← Назад', onclick: () => remount() })
      ]));
      content.appendChild(area);
      content.appendChild(status);
    }

    function viewImage(item) {
      const backdrop = element('div', { class: 'modal-backdrop' }, [
        element('img', { src: item.content, alt: item.name, style: 'max-width:94vw;max-height:80vh;border-radius:16px' })
      ]);
      backdrop.addEventListener('click', () => backdrop.remove());
      content.appendChild(backdrop);
    }

    function downloadFile(item) {
      const isImage = item.kind === 'image';
      const link = document.createElement('a');
      if (isImage) {
        const parts = item.content.split(',');
        const mime = parts[0].match(/data:(.*?);/)[1] || 'image/png';
        const binary = atob(parts[1]);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        link.href = URL.createObjectURL(new Blob([bytes], { type: mime }));
      } else {
        link.href = URL.createObjectURL(new Blob([item.content || ''], { type: 'text/plain;charset=utf-8' }));
      }
      link.download = item.name;
      link.click();
      URL.revokeObjectURL(link.href);
      showToast('Экспортировано');
    }

    function importFile() {
      const input = element('input', { type: 'file', multiple: 'multiple', style: 'display:none' });
      input.addEventListener('change', async () => {
        for (const file of input.files) {
          if (file.size > MAX_FILE_SIZE) {
            showToast(`«${file.name}» больше 5 МБ — пропущен`);
            continue;
          }
          const isImage = file.type.startsWith('image/');
          const content = isImage ? await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.readAsDataURL(file);
          }) : await file.text();
          await idbPut('files', {
            id: 'f' + Date.now() + Math.random().toString(36).slice(2, 6),
            parent: path,
            name: file.name.slice(0, 100),
            kind: isImage ? 'image' : 'text',
            content,
            size: file.size,
            updated: Date.now()
          });
        }
        showToast('Импорт завершён');
        await load();
      });
      input.click();
    }

    function remount() {
      content.textContent = '';
      content.appendChild(toolbar);
      content.appendChild(searchInput);
      content.appendChild(list);
      load();
    }

    load();
  }
};
