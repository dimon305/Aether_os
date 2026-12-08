import { appFrame } from '../../core/app-frame.js';
import { idbPut, idbGetAll, idbDelete, formatBytes } from '../../core/storage.js';
import { element } from '../../security/sanitizer.js';
import { showConfirm, showToast, emptyState } from '../../core/ui.js';

const MAX_SIZE = 8 * 1024 * 1024;

export default {
  id: 'gallery',
  name: 'Галерея',
  icon: '🖼️',
  tint: '#ffc8dd',
  mount(body, { close }) {
    const { content } = appFrame(body, {
      title: 'Галерея', icon: '🖼️', onClose: close,
      actions: [element('button', { class: 'btn btn-primary', text: 'Импорт', onclick: importImages })]
    });

    let photos = [];
    const grid = element('div', { style: 'display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px' });
    const info = element('div', { text: '', style: 'font-size:12px;color:var(--text-3);margin-top:10px' });
    content.appendChild(grid);
    content.appendChild(info);

    async function load() {
      photos = (await idbGetAll('gallery')).sort((a, b) => b.added - a.added);
      render();
    }

    function render() {
      grid.textContent = '';
      const total = photos.reduce((acc, photo) => acc + photo.size, 0);
      info.textContent = `${photos.length} изображений · ${formatBytes(total)} · хранятся локально (IndexedDB)`;
      if (photos.length === 0) {
        grid.appendChild(emptyState('Пусто. Импортируйте изображения с устройства.'));
        return;
      }
      for (const photo of photos) {
        grid.appendChild(element('div', {
          class: 'glass',
          style: 'aspect-ratio:1;overflow:hidden;cursor:pointer;border-radius:12px',
          onclick: () => view(photo)
        }, [
          element('img', { src: photo.data, alt: photo.name, style: 'width:100%;height:100%;object-fit:cover' })
        ]));
      }
    }

    function view(photo) {
      const backdrop = element('div', { class: 'modal-backdrop', style: 'flex-direction:column;gap:12px' }, [
        element('img', { src: photo.data, alt: photo.name, style: 'max-width:94vw;max-height:70vh;border-radius:16px' }),
        element('div', { text: `${photo.name} · ${formatBytes(photo.size)}`, style: 'color:#fff;font-size:13px' }),
        element('div', { style: 'display:flex;gap:10px' }, [
          element('button', {
            class: 'btn', text: 'Скачать',
            onclick: () => {
              const link = document.createElement('a');
              link.href = photo.data;
              link.download = photo.name;
              link.click();
            }
          }),
          element('button', {
            class: 'btn btn-danger', text: 'Удалить',
            onclick: async () => {
              const ok = await showConfirm({ title: 'Удалить фото?', text: photo.name, danger: true, confirmLabel: 'Удалить' });
              if (!ok) return;
              await idbDelete('gallery', photo.id);
              backdrop.remove();
              await load();
              showToast('Фото удалено');
            }
          }),
          element('button', { class: 'btn btn-ghost', text: 'Закрыть', onclick: () => backdrop.remove() })
        ])
      ]);
      content.appendChild(backdrop);
    }

    function importImages() {
      const input = element('input', { type: 'file', accept: 'image/*', multiple: 'multiple', style: 'display:none' });
      input.addEventListener('change', async () => {
        for (const file of input.files) {
          if (file.size > MAX_SIZE) {
            showToast(`«${file.name}» больше 8 МБ — пропущен`);
            continue;
          }
          const data = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.readAsDataURL(file);
          });
          await idbPut('gallery', {
            id: 'g' + Date.now() + Math.random().toString(36).slice(2, 6),
            name: file.name.slice(0, 100),
            data,
            size: file.size,
            added: Date.now()
          });
        }
        showToast('Импорт завершён');
        await load();
      });
      input.click();
    }

    load();
  }
};
