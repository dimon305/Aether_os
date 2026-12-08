import { parse } from './parser.js';

export class AetherRuntimeError extends Error {
  constructor(message, line = null) {
    super(line != null ? `${message} (строка ${line})` : message);
    this.name = 'AetherRuntimeError';
  }
}

class BreakSignal { }
class ContinueSignal { }
class ReturnSignal {
  constructor(value) { this.value = value; }
}

export const LIMITS = {
  maxOps: 200000,
  maxCallDepth: 100,
  maxDurationMs: 2000,
  maxArrayLength: 10000,
  maxStringLength: 200000
};

class Environment {
  constructor(parent = null) {
    this.vars = new Map();
    this.constants = new Set();
    this.parent = parent;
  }
  declare(name, value, constant = false) {
    if (this.vars.has(name)) throw new AetherRuntimeError(`Переменная "${name}" уже объявлена`);
    this.vars.set(name, value);
    if (constant) this.constants.add(name);
  }
  get(name) {
    let scope = this;
    while (scope) {
      if (scope.vars.has(name)) return scope.vars.get(name);
      scope = scope.parent;
    }
    throw new AetherRuntimeError(`Неизвестное имя "${name}"`);
  }
  has(name) {
    let scope = this;
    while (scope) {
      if (scope.vars.has(name)) return true;
      scope = scope.parent;
    }
    return false;
  }
  assign(name, value) {
    let scope = this;
    while (scope) {
      if (scope.vars.has(name)) {
        if (scope.constants.has(name)) throw new AetherRuntimeError(`Константу "${name}" нельзя изменить`);
        scope.vars.set(name, value);
        return;
      }
      scope = scope.parent;
    }
    throw new AetherRuntimeError(`Неизвестное имя "${name}"`);
  }
}

export function typeOf(value) {
  if (value === null) return 'null';
  if (typeof value === 'number') return 'number';
  if (typeof value === 'string') return 'string';
  if (typeof value === 'boolean') return 'boolean';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'function') return 'function';
  if (typeof value === 'object') return 'map';
  return 'unknown';
}

export function stringify(value) {
  if (value === null) return 'null';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(10)));
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (Array.isArray(value)) return '[' + value.map((item) => (typeof item === 'string' ? `"${item}"` : stringify(item))).join(', ') + ']';
  if (typeof value === 'object') return '{' + Object.entries(value).map(([key, item]) => `${key}: ${stringify(item)}`).join(', ') + '}';
  if (typeof value === 'function') return '<функция>';
  return String(value);
}

export function createInterpreter({ print = () => { }, modules = {}, limits = {}, asyncHooks = [] } = {}) {
  const config = { ...LIMITS, ...limits };
  let ops = 0;
  let deadline = 0;
  let cancelled = false;

  const tick = (line) => {
    ops++;
    if (ops > config.maxOps) throw new AetherRuntimeError('Превышен лимит операций', line);
    if ((ops & 255) === 0 && Date.now() > deadline) throw new AetherRuntimeError('Превышено время выполнения', line);
    if (cancelled) throw new AetherRuntimeError('Выполнение остановлено', line);
  };

  function callFunction(fn, args, line) {
    if (typeof fn === 'function') {
      tick(line);
      return fn(...args);
    }
    if (!fn || fn.__kind !== 'aether-fn') {
      throw new AetherRuntimeError('Значение не является функцией', line);
    }
    if (fn.depth > config.maxCallDepth) throw new AetherRuntimeError('Слишком глубокая рекурсия', line);
    const scope = new Environment(fn.closure);
    fn.params.forEach((param, index) => scope.declare(param, args[index] ?? null));
    fn.closureDepth = fn.depth + 1;
    try {
      executeBlock(fn.body, scope, fn.depth + 1);
    } catch (error) {
      if (error instanceof ReturnSignal) return error.value;
      throw error;
    }
    return null;
  }

  function callValue(fn, args, line) {
    return callFunction(fn, args, line);
  }

  function executeBlock(block, scope, depth) {
    for (const statement of block.body) executeStatement(statement, scope, depth);
  }

  function executeStatement(node, scope, depth) {
    tick(node.line);
    switch (node.kind) {
      case 'LetDecl': {
        const value = evaluate(node.init, scope, depth);
        scope.declare(node.name, value, node.constant);
        return;
      }
      case 'FnDecl': {
        scope.declare(node.name, {
          __kind: 'aether-fn',
          params: node.params,
          body: node.body,
          closure: scope,
          depth
        });
        return;
      }
      case 'IfStmt': {
        if (isTruthy(evaluate(node.cond, scope, depth))) executeBlock(node.then, new Environment(scope), depth);
        else if (node.else) executeBlock(node.else, new Environment(scope), depth);
        return;
      }
      case 'WhileStmt': {
        let iterations = 0;
        while (isTruthy(evaluate(node.cond, scope, depth))) {
          tick(node.line);
          iterations++;
          if (iterations > config.maxOps) throw new AetherRuntimeError('Слишком много итераций цикла', node.line);
          try {
            executeBlock(node.body, new Environment(scope), depth);
          } catch (error) {
            if (error instanceof BreakSignal) break;
            if (!(error instanceof ContinueSignal)) throw error;
          }
        }
        return;
      }
      case 'RepeatStmt': {
        const count = evaluate(node.count, scope, depth);
        if (typeof count !== 'number' || count < 0 || !Number.isFinite(count)) {
          throw new AetherRuntimeError('repeat ожидает неотрицательное число', node.line);
        }
        const total = Math.min(Math.floor(count), config.maxOps);
        for (let index = 0; index < total; index++) {
          tick(node.line);
          try {
            executeBlock(node.body, new Environment(scope), depth);
          } catch (error) {
            if (error instanceof BreakSignal) break;
            if (!(error instanceof ContinueSignal)) throw error;
          }
        }
        return;
      }
      case 'ForStmt': {
        const iterable = evaluate(node.iterable, scope, depth);
        if (!Array.isArray(iterable)) {
          throw new AetherRuntimeError('for...in ожидает массив', node.line);
        }
        for (const item of iterable) {
          tick(node.line);
          const loopScope = new Environment(scope);
          loopScope.declare(node.name, item);
          try {
            executeBlock(node.body, loopScope, depth);
          } catch (error) {
            if (error instanceof BreakSignal) break;
            if (!(error instanceof ContinueSignal)) throw error;
          }
        }
        return;
      }
      case 'ReturnStmt':
        throw new ReturnSignal(node.value ? evaluate(node.value, scope, depth) : null);
      case 'BreakStmt':
        throw new BreakSignal();
      case 'ContinueStmt':
        throw new ContinueSignal();
      case 'ExprStmt':
        evaluate(node.expr, scope, depth);
        return;
      default:
        throw new AetherRuntimeError(`Неизвестный узел: ${node.kind}`, node.line);
    }
  }

  function isTruthy(value) {
    return !(value === null || value === undefined || value === false || value === 0 || value === '' || (Array.isArray(value) && value.length === 0));
  }

  function binaryOp(op, left, right, line) {
    switch (op) {
      case '+':
        if (typeof left === 'string' || typeof right === 'string') {
          const result = stringify(left) + stringify(right);
          if (result.length > config.maxStringLength) throw new AetherRuntimeError('Слишком длинная строка', line);
          return result;
        }
        if (Array.isArray(left) && Array.isArray(right)) {
          const merged = left.concat(right);
          if (merged.length > config.maxArrayLength) throw new AetherRuntimeError('Массив слишком велик', line);
          return merged;
        }
        if (typeof left === 'number' && typeof right === 'number') return left + right;
        throw new AetherRuntimeError(`Нельзя сложить ${typeOf(left)} и ${typeOf(right)}`, line);
      case '-':
      case '*':
      case '/':
      case '%': {
        if (typeof left !== 'number' || typeof right !== 'number') {
          throw new AetherRuntimeError(`Операция "${op}" ожидает числа`, line);
        }
        if ((op === '/' || op === '%') && right === 0) throw new AetherRuntimeError('Деление на ноль', line);
        if (op === '-') return left - right;
        if (op === '*') return left * right;
        if (op === '/') return left / right;
        return left % right;
      }
      case '==': return deepEquals(left, right);
      case '!=': return !deepEquals(left, right);
      case '<': case '>': case '<=': case '>=': {
        if (typeof left === 'string' && typeof right === 'string') {
          if (op === '<') return left < right;
          if (op === '>') return left > right;
          if (op === '<=') return left <= right;
          return left >= right;
        }
        if (typeof left !== 'number' || typeof right !== 'number') {
          throw new AetherRuntimeError(`Сравнение "${op}" ожидает числа или строки`, line);
        }
        if (op === '<') return left < right;
        if (op === '>') return left > right;
        if (op === '<=') return left <= right;
        return left >= right;
      }
      default:
        throw new AetherRuntimeError(`Неизвестный оператор "${op}"`, line);
    }
  }

  function deepEquals(a, b) {
    if (Array.isArray(a) && Array.isArray(b)) {
      return a.length === b.length && a.every((item, index) => deepEquals(item, b[index]));
    }
    return a === b;
  }

  function getMember(object, property, line) {
    if (object === null || object === undefined) {
      throw new AetherRuntimeError('Нельзя обратиться к свойству значения null', line);
    }
    if (Array.isArray(object)) {
      if (property === 'length') return object.length;
      if (object.__methods && property in object.__methods) return object.__methods[property];
      throw new AetherRuntimeError(`У массива нет свойства "${property}"`, line);
    }
    if (typeof object === 'string') {
      if (property === 'length') return object.length;
      throw new AetherRuntimeError(`У строки нет свойства "${property}"`, line);
    }
    if (typeof object === 'object' || typeof object === 'function') {
      if (property in object) return object[property];
      throw new AetherRuntimeError(`Свойство "${property}" не найдено`, line);
    }
    throw new AetherRuntimeError(`Нельзя обратиться к свойству значения типа ${typeOf(object)}`, line);
  }

  function evaluate(node, scope, depth) {
    tick(node.line);
    switch (node.kind) {
      case 'Literal': return node.value;
      case 'Ident': return scope.get(node.name);
      case 'FnExpr':
        return {
          __kind: 'aether-fn',
          params: node.params,
          body: node.body,
          closure: scope,
          depth
        };
      case 'ArrayLit': {
        const items = node.items.map((item) => evaluate(item, scope, depth));
        if (items.length > config.maxArrayLength) throw new AetherRuntimeError('Массив слишком велик', node.line);
        return items;
      }
      case 'MapLit': {
        const result = {};
        for (const entry of node.entries) result[entry.key] = evaluate(entry.value, scope, depth);
        return result;
      }
      case 'Binary': return binaryOp(node.op, evaluate(node.left, scope, depth), evaluate(node.right, scope, depth), node.line);
      case 'Unary': {
        const value = evaluate(node.operand, scope, depth);
        if (node.op === '-') {
          if (typeof value !== 'number') throw new AetherRuntimeError('Унарный минус ожидает число', node.line);
          return -value;
        }
        return !isTruthy(value);
      }
      case 'Assign': {
        const value = evaluate(node.value, scope, depth);
        scope.assign(node.name, value);
        return value;
      }
      case 'IndexAssign': {
        const object = evaluate(node.object, scope, depth);
        const index = evaluate(node.index, scope, depth);
        const value = evaluate(node.value, scope, depth);
        if (Array.isArray(object)) {
          if (typeof index !== 'number' || !Number.isInteger(index) || index < 0) {
            throw new AetherRuntimeError('Индекс массива должен быть неотрицательным целым числом', node.line);
          }
          if (index >= config.maxArrayLength) throw new AetherRuntimeError('Массив слишком велик', node.line);
          object[index] = value;
          return value;
        }
        if (object !== null && typeof object === 'object' && !Array.isArray(object)) {
          object[index] = value;
          return value;
        }
        throw new AetherRuntimeError('Присваивание по индексу поддерживается для массивов и карт', node.line);
      }
      case 'Index': {
        const object = evaluate(node.object, scope, depth);
        let index = evaluate(node.index, scope, depth);
        if (typeof object === 'string' || Array.isArray(object)) {
          if (typeof index !== 'number' || !Number.isInteger(index)) {
            throw new AetherRuntimeError('Индекс должен быть целым числом', node.line);
          }
          if (index < 0) index += object.length;
          return object[index] ?? null;
        }
        if (object !== null && typeof object === 'object') return object[index] ?? null;
        throw new AetherRuntimeError('Индексация поддерживается для строк, массивов и карт', node.line);
      }
      case 'Member': {
        const object = evaluate(node.object, scope, depth);
        return getMember(object, node.property, node.line);
      }
      case 'Call': {
        const args = node.args.map((arg) => evaluate(arg, scope, depth));
        if (node.callee.kind === 'Member') {
          const object = evaluate(node.callee.object, scope, depth);
          if (Array.isArray(object)) {
          const callbacks = ['map', 'filter', 'forEach'];
          if (callbacks.includes(node.callee.property)) {
            const cb = args[0];
            if (!cb || cb.__kind !== 'aether-fn') {
              throw new AetherRuntimeError(` ожидает функцию`, node.line);
            }
            if (object.length > config.maxArrayLength) {
              throw new AetherRuntimeError('Массив слишком велик', node.line);
            }
            if (node.callee.property === 'map') return object.map((item) => callFunction(cb, [item], node.line));
            if (node.callee.property === 'filter') return object.filter((item) => isTruthy(callFunction(cb, [item], node.line)));
            for (const item of object) { tick(node.line); callFunction(cb, [item], node.line); }
            return null;
          }
          }
          const method = getMember(object, node.callee.property, node.line);
          return callValue(method, args, node.line);
        }
        const callee = evaluate(node.callee, scope, depth);
        return callValue(callee, args, node.line);
      }
      default:
        throw new AetherRuntimeError(`Неизвестное выражение: ${node.kind}`, node.line);
    }
  }

  return {
    run(source) {
      ops = 0;
      deadline = Date.now() + config.maxDurationMs;
      cancelled = false;
      try {
        const program = parse(source);
        const globalScope = new Environment();
        globalScope.declare('print', (...args) => {
          const line = args.map(stringify).join(' ');
          print(line);
          return null;
        });
        for (const [moduleName, moduleValue] of Object.entries(modules)) {
          globalScope.declare(moduleName, moduleValue);
        }
        executeBlock(program, globalScope, 0);
        return { ok: true, error: null };
      } catch (error) {
        if (error instanceof ReturnSignal) return { ok: true, error: null };
        if (error instanceof BreakSignal || error instanceof ContinueSignal) {
          return { ok: false, error: new AetherRuntimeError('break/continue вне цикла') };
        }
        return { ok: false, error };
      }
    },
    cancel() {
      cancelled = true;
    }
  };
}
