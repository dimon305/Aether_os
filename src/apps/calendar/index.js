import { appFrame } from '../../core/app-frame.js';
import { idbPut, idbGetAll, idbDelete } from '../../core/storage.js';
import { element } from '../../security/sanitizer.js';
import { showConfirm, showPrompt, showToast } from '../../core/ui.js';

const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export default {
  id: 'calendar',
  name: 'Календарь',
  icon: '📅',
  tint: '#ffb4a2',
  mount(body, { close }) {
    const { content } = appFrame(body, {
      title: 'Календарь', icon: '📅', onClose: close,
      actions: [element('button', { class: 'btn btn-primary', text: '+ Событие', onclick: () => addEvent() })]
    });

    const today = new Date();
    let viewYear = today.getFullYear();
    let viewMonth = today.getMonth();
    let events = [];

    const header = element('div', { style: 'display:flex;align-items:center;gap:10px;margin-top:10px' }, [
      element('button', { class: 'btn btn-icon btn-ghost', text: '‹', onclick: () => shift(-1) }),
      element('div', { id: 'cal-title', style: 'flex:1;text-align:center;font-weight:600' }),
      element('button', { class: 'btn btn-icon btn-ghost', text: '›', onclick: () => shift(1) })
    ]);
    const grid = element('div', { id: 'cal-grid', style: 'display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin-top:12px' });
    const dayList = element('div', { id: 'cal-day', style: 'margin-top:16px' });
    let selectedDay = null;

    content.appendChild(header);
    content.appendChild(grid);
    content.appendChild(dayList);

    function shift(delta) {
      viewMonth += delta;
      if (viewMonth < 0) { viewMonth = 11; viewYear--; }
      if (viewMonth > 11) { viewMonth = 0; viewYear++; }
      render();
    }

    function keyFor(year, month, day) {
      return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }

    function render() {
      header.querySelector('#cal-title').textContent = `${MONTHS[viewMonth]} ${viewYear}`;
      grid.textContent = '';
      for (const day of WEEKDAYS) {
        grid.appendChild(element('div', { text: day, style: 'text-align:center;font-size:12px;color:var(--text-3);padding:4px 0' }));
      }
      const first = new Date(viewYear, viewMonth, 1);
      const offset = (first.getDay() + 6) % 7;
      const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
      for (let i = 0; i < offset; i++) grid.appendChild(element('div', {}));
      for (let day = 1; day <= daysInMonth; day++) {
        const key = keyFor(viewYear, viewMonth, day);
        const dayEvents = events.filter((event) => event.date === key);
        const isToday = today.getFullYear() === viewYear && today.getMonth() === viewMonth && today.getDate() === day;
        const isSelected = selectedDay === key;
        grid.appendChild(element('div', {
          class: 'glass' + (isSelected ? ' glass-strong' : ''),
          text: String(day),
          style: `text-align:center;padding:10px 0;border-radius:12px;cursor:pointer;font-weight:${isToday || isSelected ? '700' : '400'};` +
            (isToday ? 'background:rgba(58,123,255,0.18);' : '') +
            (dayEvents.length ? 'box-shadow:inset 0 -3px 0 var(--accent);' : ''),
          onclick: () => { selectedDay = key; render(); }
        }));
      }
      renderDay();
    }

    function renderDay() {
      dayList.textContent = '';
      const key = selectedDay || keyFor(today.getFullYear(), today.getMonth(), today.getDate());
      dayList.appendChild(element('div', { text: 'События ' + key.split('-').reverse().join('.'), style: 'font-weight:600;margin-bottom:8px' }));
      const dayEvents = events.filter((event) => event.date === key).sort((a, b) => a.time.localeCompare(b.time));
      if (dayEvents.length === 0) {
        dayList.appendChild(element('div', { text: 'Событий нет', style: 'font-size:13px;color:var(--text-3)' }));
        return;
      }
      for (const event of dayEvents) {
        dayList.appendChild(element('div', { class: 'glass', style: 'padding:12px;margin-top:8px;display:flex;align-items:center;gap:10px' }, [
          element('div', { style: 'flex:1' }, [
            element('div', { text: `${event.time || '—'}  ${event.title}`, style: 'font-weight:600' }),
            event.note ? element('div', { text: event.note, style: 'font-size:12px;color:var(--text-2)' }) : null
          ]),
          element('button', {
            class: 'btn btn-icon btn-ghost', text: '🗑', title: 'Удалить',
            onclick: async () => {
              const ok = await showConfirm({ title: 'Удалить событие?', text: event.title, danger: true, confirmLabel: 'Удалить' });
              if (!ok) return;
              await idbDelete('events', event.id);
              await load();
              showToast('Событие удалено');
            }
          })
        ]));
      }
    }

    async function addEvent() {
      const title = await showPrompt({ title: 'Новое событие', placeholder: 'Название' });
      if (!title || !title.trim()) return;
      const time = await showPrompt({ title: 'Время', placeholder: '10:00', value: '10:00' });
      const key = selectedDay || keyFor(today.getFullYear(), today.getMonth(), today.getDate());
      await idbPut('events', {
        id: 'e' + Date.now(),
        date: key,
        title: title.trim().slice(0, 100),
        time: (time || '').trim().slice(0, 5) || '—',
        note: ''
      });
      await load();
      selectedDay = key;
      render();
      showToast('Событие добавлено');
    }

    async function load() {
      events = await idbGetAll('events');
      render();
    }

    load();
  }
};
