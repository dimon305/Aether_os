export const VERSION = '1.0.0';

function expectNumber(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${name} ожидает конечное число`);
  }
  return value;
}

export function createPureModules() {
  const math = {
    pi: Math.PI,
    e: Math.E,
    abs: (x) => Math.abs(expectNumber(x, 'math.abs')),
    floor: (x) => Math.floor(expectNumber(x, 'math.floor')),
    ceil: (x) => Math.ceil(expectNumber(x, 'math.ceil')),
    round: (x) => Math.round(expectNumber(x, 'math.round')),
    sqrt: (x) => {
      const value = expectNumber(x, 'math.sqrt');
      if (value < 0) throw new Error('math.sqrt ожидает неотрицательное число');
      return Math.sqrt(value);
    },
    pow: (x, y) => Math.pow(expectNumber(x, 'math.pow'), expectNumber(y, 'math.pow')),
    min: (...args) => Math.min(...args.map((v) => expectNumber(v, 'math.min'))),
    max: (...args) => Math.max(...args.map((v) => expectNumber(v, 'math.max'))),
    random: () => Math.random(),
    sin: (x) => Math.sin(expectNumber(x, 'math.sin')),
    cos: (x) => Math.cos(expectNumber(x, 'math.cos')),
    tan: (x) => Math.tan(expectNumber(x, 'math.tan')),
    log: (x) => Math.log(expectNumber(x, 'math.log')),
    exp: (x) => Math.exp(expectNumber(x, 'math.exp'))
  };

  const text = {
    len: (s) => String(s ?? '').length,
    upper: (s) => String(s ?? '').toUpperCase(),
    lower: (s) => String(s ?? '').toLowerCase(),
    trim: (s) => String(s ?? '').trim(),
    split: (s, sep = ' ') => String(s ?? '').split(String(sep)),
    join: (arr, sep = ', ') => Array.isArray(arr) ? arr.map(String).join(String(sep)) : '',
    sub: (s, start, end = undefined) => String(s ?? '').slice(start, end),
    find: (s, needle) => String(s ?? '').indexOf(String(needle ?? '')),
    replace: (s, from, to) => String(s ?? '').split(String(from ?? '')).join(String(to ?? '')),
    repeat: (s, n) => {
      const count = Math.min(Math.max(0, Math.floor(expectNumber(n, 'text.repeat'))), 1000);
      return String(s ?? '').repeat(count);
    },
    starts: (s, prefix) => String(s ?? '').startsWith(String(prefix ?? '')),
    ends: (s, suffix) => String(s ?? '').endsWith(String(suffix ?? '')),
    number: (s) => {
      const value = Number(s);
      if (Number.isNaN(value)) throw new Error('text.number: не число');
      return value;
    },
    fromNumber: (n) => String(expectNumber(n, 'text.fromNumber'))
  };

  const list = {
    range: (a, b) => {
      const start = Math.floor(expectNumber(a, 'list.range'));
      const end = Math.floor(expectNumber(b, 'list.range'));
      if (end - start > 10000) throw new Error('list.range: слишком большой диапазон');
      const result = [];
      for (let i = start; i < end; i++) result.push(i);
      return result;
    },
    push: (arr, value) => {
      if (!Array.isArray(arr)) throw new Error('list.push ожидает массив');
      if (arr.length >= 10000) throw new Error('Массив слишком велик');
      arr.push(value);
      return arr;
    },
    pop: (arr) => Array.isArray(arr) ? (arr.pop() ?? null) : null,
    get: (arr, i) => Array.isArray(arr) ? (arr[i] ?? null) : null,
    set: (arr, i, value) => {
      if (!Array.isArray(arr)) throw new Error('list.set ожидает массив');
      arr[i] = value;
      return arr;
    },
    length: (arr) => Array.isArray(arr) ? arr.length : 0,
    contains: (arr, value) => Array.isArray(arr) && arr.some((item) => item === value),
    indexOf: (arr, value) => {
      if (!Array.isArray(arr)) return -1;
      const index = arr.findIndex((item) => item === value);
      return index === -1 ? -1 : index;
    },
    reverse: (arr) => Array.isArray(arr) ? arr.slice().reverse() : [],
    sort: (arr) => {
      if (!Array.isArray(arr)) return [];
      return arr.slice().sort((a, b) => {
        if (typeof a === 'number' && typeof b === 'number') return a - b;
        return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
      });
    },
    slice: (arr, start, end = undefined) => Array.isArray(arr) ? arr.slice(start, end) : [],
    concat: (a, b) => {
      if (!Array.isArray(a) || !Array.isArray(b)) throw new Error('list.concat ожидает массивы');
      if (a.length + b.length > 10000) throw new Error('Массив слишком велик');
      return a.concat(b);
    },
    sum: (arr) => Array.isArray(arr) ? arr.reduce((acc, v) => typeof v === 'number' ? acc + v : acc, 0) : 0
  };

  const time = {
    now: () => Date.now(),
    year: (ts = Date.now()) => new Date(ts).getFullYear(),
    month: (ts = Date.now()) => new Date(ts).getMonth() + 1,
    day: (ts = Date.now()) => new Date(ts).getDate(),
    hour: (ts = Date.now()) => new Date(ts).getHours(),
    minute: (ts = Date.now()) => new Date(ts).getMinutes(),
    second: (ts = Date.now()) => new Date(ts).getSeconds(),
    weekday: (ts = Date.now()) => new Date(ts).getDay(),
    date: (ts = Date.now()) => {
      const d = new Date(ts);
      return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(), hour: d.getHours(), minute: d.getMinutes(), second: d.getSeconds() };
    }
  };

  return { math, text, list, time };
}

export function createHostModules({ storageNamespace = 'script', uiApi = {} } = {}) {
  const PREFIX = `aether.scriptkv.${storageNamespace}.`;
  const KEY_RE = /^[A-Za-z0-9_.-]{1,64}$/;

  const ls = typeof globalThis.localStorage === 'undefined'
    ? (() => {
        const mem = new Map();
        return {
          getItem: (k) => (mem.has(k) ? mem.get(k) : null),
          setItem: (k, v) => mem.set(k, String(v)),
          removeItem: (k) => mem.delete(k),
          key: (i) => Array.from(mem.keys())[i] ?? null,
          get length() { return mem.size; }
        };
      })()
    : globalThis.localStorage;

  const storage = {
    get: (key) => {
      if (typeof key !== 'string' || !KEY_RE.test(key)) throw new Error('storage.get: недопустимый ключ');
      const raw = ls.getItem(PREFIX + key);
      return raw === null ? null : JSON.parse(raw);
    },
    set: (key, value) => {
      if (typeof key !== 'string' || !KEY_RE.test(key)) throw new Error('storage.set: недопустимый ключ');
      const json = JSON.stringify(value ?? null);
      if (json.length > 100000) throw new Error('storage.set: значение слишком большое');
      ls.setItem(PREFIX + key, json);
      return null;
    },
    delete: (key) => {
      if (typeof key !== 'string' || !KEY_RE.test(key)) throw new Error('storage.delete: недопустимый ключ');
      ls.removeItem(PREFIX + key);
      return null;
    },
    keys: () => {
      const result = [];
      for (let i = 0; i < ls.length; i++) {
        const key = ls.key(i);
        if (key && key.startsWith(PREFIX)) result.push(key.slice(PREFIX.length));
      }
      return result;
    },
    clear: () => {
      const keys = [];
      for (let i = 0; i < ls.length; i++) {
        const key = ls.key(i);
        if (key && key.startsWith(PREFIX)) keys.push(key);
      }
      for (const key of keys) ls.removeItem(key);
      return null;
    }
  };

  const ui = {
    print: (message) => { uiApi.print?.(String(message ?? '')); return null; },
    clear: () => { uiApi.clear?.(); return null; },
    toast: (message) => { uiApi.toast?.(String(message ?? '')); return null; }
  };

  const system = {
    version: () => VERSION,
    info: () => ({
      version: VERSION,
      language: (typeof navigator !== 'undefined' ? navigator.language : 'ru'),
      online: typeof navigator !== 'undefined' ? Boolean(navigator.onLine) : false,
      platform: typeof navigator !== 'undefined' ? String(navigator.platform || 'unknown') : 'node',
      screen: typeof window !== 'undefined'
        ? { width: window.innerWidth, height: window.innerHeight }
        : { width: 0, height: 0 },
      uptimeMs: typeof performance !== 'undefined' ? Math.round(performance.now()) : 0
    })
  };

  return { storage, ui, system };
}
