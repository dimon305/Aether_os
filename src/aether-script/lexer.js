export class AetherSyntaxError extends Error {
  constructor(message, line, column) {
    super(`${message} (строка ${line}, столбец ${column})`);
    this.name = 'AetherSyntaxError';
    this.line = line;
    this.column = column;
  }
}

const KEYWORDS = new Set([
  'let', 'const', 'fn', 'if', 'else', 'while', 'repeat', 'for', 'in',
  'return', 'break', 'continue', 'true', 'false', 'null'
]);

const TWO_CHAR = ['==', '!=', '<=', '>=', '&&', '||'];
const ONE_CHAR = ['+', '-', '*', '/', '%', '<', '>', '=', '!', '(', ')', '{', '}', '[', ']', ',', '.', ':'];

export function tokenize(source) {
  const tokens = [];
  let line = 1;
  let column = 1;
  let i = 0;
  const input = String(source ?? '');
  const error = (message) => { throw new AetherSyntaxError(message, line, column); };

  const push = (type, value) => tokens.push({ type, value, line, column });

  while (i < input.length) {
    const char = input[i];

    if (char === '\n') { line++; column = 1; i++; continue; }
    if (char === ' ' || char === '\t' || char === '\r') { i++; column++; continue; }

    if (char === '/' && input[i + 1] === '/') {
      while (i < input.length && input[i] !== '\n') { i++; column++; }
      continue;
    }
    if (char === '/' && input[i + 1] === '*') {
      i += 2; column += 2;
      while (i < input.length && !(input[i] === '*' && input[i + 1] === '/')) {
        if (input[i] === '\n') { line++; column = 1; } else { column++; }
        i++;
      }
      if (i >= input.length) error('Незакрытый блочный комментарий');
      i += 2; column += 2;
      continue;
    }

    if (/[0-9]/.test(char)) {
      let start = i;
      while (i < input.length && /[0-9]/.test(input[i])) { i++; column++; }
      if (input[i] === '.' && /[0-9]/.test(input[i + 1] || '')) {
        i++; column++;
        while (i < input.length && /[0-9]/.test(input[i])) { i++; column++; }
      }
      push('NUMBER', Number(input.slice(start, i)));
      continue;
    }

    if (/[A-Za-zА-Яа-яЁё_]/.test(char)) {
      const startColumn = column;
      let start = i;
      while (i < input.length && /[A-Za-z0-9А-Яа-яЁё_]/.test(input[i])) { i++; column++; }
      const word = input.slice(start, i);
      push(KEYWORDS.has(word) ? word.toUpperCase() : 'IDENT', word);
      continue;
    }

    if (char === '"' || char === "'") {
      const quote = char;
      i++; column++;
      let value = '';
      while (i < input.length && input[i] !== quote) {
        if (input[i] === '\n') error('Незакрытая строка');
        if (input[i] === '\\') {
          const next = input[i + 1];
          if (next === 'n') value += '\n';
          else if (next === 't') value += '\t';
          else if (next === '\\') value += '\\';
          else if (next === quote) value += quote;
          else error(`Неизвестная escape-последовательность "\\${next ?? ''}"`);
          i += 2; column += 2;
          continue;
        }
        value += input[i];
        i++; column++;
      }
      if (i >= input.length) error('Незакрытая строка');
      i++; column++;
      push('STRING', value);
      continue;
    }

    const two = input.slice(i, i + 2);
    if (TWO_CHAR.includes(two)) { push('OP', two); i += 2; column += 2; continue; }

    if (ONE_CHAR.includes(char)) { push('OP', char); i++; column++; continue; }

    error(`Неизвестный символ "${char}"`);
  }

  push('EOF', null);
  return tokens;
}
