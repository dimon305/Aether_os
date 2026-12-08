import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runSync } from '../aether-script/runtime.js';
import { tokenize } from '../aether-script/lexer.js';
import { parse } from '../aether-script/parser.js';
import { createAetherRuntime } from '../aether-script/runtime.js';

function run(src, options) {
  return runSync(src, options);
}

test('лексер: числа, строки, ключевые слова', () => {
  const tokens = tokenize('let x = 12.5 "строка"');
  assert.equal(tokens[0].type, 'LET');
  assert.equal(tokens[2].type, 'OP');
  assert.equal(tokens[3].type, 'NUMBER');
  assert.equal(tokens[3].value, 12.5);
  assert.equal(tokens[4].type, 'STRING');
  assert.equal(tokens[4].value, 'строка');
});

test('лексер: ошибка неизвестного символа', () => {
  assert.throws(() => tokenize('let x = @'), /Неизвестный символ/);
});

test('парсер: программа создаёт AST', () => {
  const ast = parse('let x = 1');
  assert.equal(ast.kind, 'Program');
  assert.equal(ast.body[0].kind, 'LetDecl');
  assert.equal(ast.body[0].line, 1);
});

test('арифметика', () => {
  assert.equal(run('print(2 + 3 * 4)').output[0], '14');
  assert.equal(run('print((2 + 3) * 4)').output[0], '20');
  assert.equal(run('print(10 / 4)').output[0], '2.5');
  assert.equal(run('print(10 % 3)').output[0], '1');
  assert.equal(run('print(-5 + 2)').output[0], '-3');
});

test('деление на ноль — ошибка', () => {
  const result = run('print(1 / 0)');
  assert.equal(result.ok, false);
  assert.match(result.error.message, /Деление на ноль/);
});

test('условия if/else', () => {
  const result = run(`
    if 5 > 3 { print("больше") } else { print("меньше") }
    if 1 > 2 { print("нет") } else { print("да") }
  `);
  assert.deepEqual(result.output, ['больше', 'да']);
});

test('цикл repeat', () => {
  const result = run('let s = 0\nrepeat 5 { s = s + 1 }\nprint(s)');
  assert.deepEqual(result.output, ['5']);
});

test('цикл while и break', () => {
  const result = run('let i = 0\nwhile true { i = i + 1\nif i >= 4 { break } }\nprint(i)');
  assert.deepEqual(result.output, ['4']);
});

test('цикл for по массиву', () => {
  const result = run('for x in [1, 2, 3] { print(x) }');
  assert.deepEqual(result.output, ['1', '2', '3']);
});

test('функции и рекурсия', () => {
  const result = run(`
    fn fact(n) { if n <= 1 { return 1 } return n * fact(n - 1) }
    print(fact(5))
    let double = fn(x) { return x * 2 }
    print(double(21))
  `);
  assert.deepEqual(result.output, ['120', '42']);
});

test('константу нельзя изменить', () => {
  const result = run('const K = 1\nK = 2');
  assert.equal(result.ok, false);
  assert.match(result.error.message, /нельзя изменить/);
});

test('неизвестное имя — ошибка', () => {
  const result = run('print(nope)');
  assert.equal(result.ok, false);
  assert.match(result.error.message, /Неизвестное имя/);
});

test('синтаксическая ошибка сообщается', () => {
  const result = run('let = 5');
  assert.equal(result.ok, false);
  assert.ok(result.error.message.includes('строка'));
});

test('методы массивов map/filter', () => {
  const result = run(`
    let nums = [1, 2, 3, 4]
    print(nums.map(fn(x) { return x * 10 }))
    print(nums.filter(fn(x) { return x > 2 }))
  `);
  assert.deepEqual(result.output, ['[10, 20, 30, 40]', '[3, 4]']);
});

test('стандартная библиотека math/text/list', () => {
  const result = run(`
    print(math.sqrt(81))
    print(math.round(3.7))
    print(text.upper("привет"))
    print(text.len("abcd"))
    print(list.sum([1, 2, 3]))
    print(list.range(1, 4))
  `);
  assert.deepEqual(result.output, ['9', '4', 'ПРИВЕТ', '4', '6', '[1, 2, 3]']);
});

test('лимит операций: бесконечный цикл останавливается', () => {
  const runtime = createAetherRuntime({ print: () => {}, limits: { maxOps: 5000, maxDurationMs: 1000 } });
  const result = runtime.run('while true { let x = 1 }');
  assert.equal(result.ok, false);
  assert.match(result.error.message, /лимит|останов|итераций|время/);
});

test('глубокая рекурсия ограничена', () => {
  const result = run('fn f(n) { return f(n + 1) }\nf(0)');
  assert.equal(result.ok, false);
});

test('строки не могут выполняться как код (нет eval)', () => {
  const result = run('let code = "print(1)"\ncode()');
  assert.equal(result.ok, false);
  assert.match(result.error.message, /не является функцией/);
});

test('хранение в песочнице storage', () => {
  const result = run('storage.set("k", 42)\nprint(storage.get("k"))', { storageNamespace: 'test-sandbox' });
  assert.deepEqual(result.output, ['42']);
});

test('пример из спецификации', () => {
  const result = run(`
let name = "Aether"
let count = 3

fn greet(user) {
  print("Привет, " + user)
}

repeat count {
  greet(name)
}

if count > 0 {
  print("Система готова")
}
  `);
  assert.equal(result.ok, true);
  assert.deepEqual(result.output, ['Привет, Aether', 'Привет, Aether', 'Привет, Aether', 'Система готова']);
});
