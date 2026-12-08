import { appFrame } from '../../core/app-frame.js';
import { element } from '../../security/sanitizer.js';

export function evaluateExpression(input) {
  const tokens = input.match(/(\d+\.?\d*|[+\-*/%()])/g);
  if (!tokens || tokens.join('') !== input.replace(/\s/g, '')) throw new Error('Некорректное выражение');
  let pos = 0;
  const peek = () => tokens[pos];
  function parseNumber() {
    const token = tokens[pos];
    if (token === '(') { pos++; const value = parseAdd(); if (tokens[pos] !== ')') throw new Error('Ожидалась )'); pos++; return value; }
    if (token === '-') { pos++; return -parseNumber(); }
    if (!/^\d/.test(token)) throw new Error('Ожидалось число');
    pos++;
    return Number(token);
  }
  function parseMul() {
    let value = parseNumber();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = tokens[pos++];
      const right = parseNumber();
      if ((op === '/' || op === '%') && right === 0) throw new Error('Деление на ноль');
      value = op === '*' ? value * right : op === '/' ? value / right : value % right;
    }
    return value;
  }
  function parseAdd() {
    let value = parseMul();
    while (peek() === '+' || peek() === '-') {
      const op = tokens[pos++];
      const right = parseMul();
      value = op === '+' ? value + right : value - right;
    }
    return value;
  }
  const result = parseAdd();
  if (pos !== tokens.length) throw new Error('Лишние символы');
  if (!Number.isFinite(result)) throw new Error('Результат не число');
  return result;
}

export default {
  id: 'calculator',
  name: 'Калькулятор',
  icon: '🧮',
  tint: '#8ecae6',
  mount(body, { close }) {
    const { content } = appFrame(body, { title: 'Калькулятор', icon: '🧮', onClose: close });

    let display = '0';
    const screen = element('div', {
      text: display,
      style: 'font-size:34px;font-weight:600;text-align:right;padding:20px 16px;min-height:80px;word-break:break-all'
    });
    content.appendChild(element('div', { class: 'glass', style: 'padding:6px;margin-bottom:12px' }, [screen]));

    const grid = element('div', { style: 'display:grid;grid-template-columns:repeat(4,1fr);gap:10px' });
    const keys = ['C', '( )', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '⌫', '0', '.', '='];

    const update = (value) => { display = value; screen.textContent = display; };

    function press(key) {
      if (key === 'C') return update('0');
      if (key === '⌫') return update(display.length > 1 ? display.slice(0, -1) : '0');
      if (key === '=') {
        try {
          const expression = display.replace(/÷/g, '/').replace(/×/g, '*').replace(/−/g, '-');
          const result = evaluateExpression(expression);
          update(String(Number(result.toFixed(10))));
        } catch (error) {
          update('Ошибка');
        }
        return;
      }
      if (key === '( )') {
        const open = (display.match(/\(/g) || []).length;
        const closeCount = (display.match(/\)/g) || []).length;
        const last = display[display.length - 1];
        const token = open > closeCount && /[0-9)]/.test(last) ? ')' : '(';
        return update(display === '0' && token === '(' ? '(' : display + token);
      }
      if (display === '0' && /[0-9]/.test(key)) return update(key);
      if (display === 'Ошибка' || display === '0') return update(key);
      update(display + key);
    }

    for (const key of keys) {
      const isOp = ['÷', '×', '−', '+', '%'].includes(key);
      const isEq = key === '=';
      grid.appendChild(element('button', {
        class: `btn ${isEq ? 'btn-primary' : isOp ? 'btn-ghost' : ''}`,
        text: key,
        style: `min-height:56px;font-size:20px;border-radius:16px;${key === 'C' || key === '⌫' ? 'color:var(--danger)' : ''}`,
        onclick: () => press(key)
      }));
    }
    content.appendChild(grid);
  }
};
