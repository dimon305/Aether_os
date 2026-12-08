export const LANGUAGE_DOC = `# Aether Script — справочник

Aether Script — интерпретируемый язык Aether OS.
Программы выполняются в песочнице: без eval(), без доступа
к DOM, сети, файлам Android и секретам.

## Переменные
let x = 10      — переменная
const PI = 3.14 — константа (изменить нельзя)

## Типы
Числа (42, 3.14), строки ("привет"), булевы (true/false),
null, массивы [1, 2, 3], карты {a: 1}, функции.

## Ветвление
if x > 0 { ... } else { ... }

## Циклы
repeat 5 { ... }             — повторить 5 раз
while x > 0 { x = x - 1 }    — пока условие истинно
for item in [1, 2, 3] { ... } — перебор массива
break / continue             — прервать / следующая итерация

## Функции
fn add(a, b) { return a + b }
let double = fn(x) { return x * 2 }

## Комментарии
// однострочный
/* блочный */

## Методы массивов
nums.map(fn(x) { return x * 2 })
nums.filter(fn(x) { return x > 1 })
nums.forEach(fn(x) { print(x) })
nums.length

## Ограничения
- лимит операций: 200 000
- лимит времени: 2 секунды
- глубина рекурсии: 100
- размер массива: 10 000 элементов`;

export const STDLIB_DOC = [
  { module: 'print', signature: 'print(...значения)', description: 'Вывести значения в консоль', example: 'print("Привет", 42)' },
  { module: 'math', signature: 'math.abs(x)', description: 'Модуль числа', example: 'math.abs(-5)' },
  { module: 'math', signature: 'math.sqrt(x)', description: 'Квадратный корень', example: 'math.sqrt(16)' },
  { module: 'math', signature: 'math.pow(x, y)', description: 'Возведение в степень', example: 'math.pow(2, 10)' },
  { module: 'math', signature: 'math.round(x)', description: 'Округление', example: 'math.round(3.6)' },
  { module: 'math', signature: 'math.random()', description: 'Случайное число 0..1', example: 'math.random()' },
  { module: 'math', signature: 'math.min(a, b) / math.max(a, b)', description: 'Минимум и максимум', example: 'math.max(3, 7)' },
  { module: 'text', signature: 'text.len(s)', description: 'Длина строки', example: 'text.len("привет")' },
  { module: 'text', signature: 'text.upper(s) / text.lower(s)', description: 'Регистр строки', example: 'text.upper("ок")' },
  { module: 'text', signature: 'text.split(s, sep)', description: 'Разделить строку', example: 'text.split("a,b", ",")' },
  { module: 'text', signature: 'text.join(arr, sep)', description: 'Склеить массив строк', example: 'text.join(["a","b"], "-")' },
  { module: 'text', signature: 'text.sub(s, start, end)', description: 'Подстрока', example: 'text.sub("Aether", 0, 3)' },
  { module: 'text', signature: 'text.replace(s, from, to)', description: 'Замена подстроки', example: 'text.replace("2024", "4", "5")' },
  { module: 'text', signature: 'text.number(s)', description: 'Строку в число', example: 'text.number("42")' },
  { module: 'list', signature: 'list.range(a, b)', description: 'Массив чисел a..b-1', example: 'list.range(0, 5)' },
  { module: 'list', signature: 'list.push(arr, v) / list.pop(arr)', description: 'Добавить / снять элемент', example: 'list.push(arr, 7)' },
  { module: 'list', signature: 'list.length(arr)', description: 'Длина массива', example: 'list.length(arr)' },
  { module: 'list', signature: 'list.contains(arr, v)', description: 'Содержит ли массив значение', example: 'list.contains(arr, 3)' },
  { module: 'list', signature: 'list.reverse(arr) / list.sort(arr)', description: 'Реверс / сортировка', example: 'list.sort(arr)' },
  { module: 'list', signature: 'list.sum(arr)', description: 'Сумма чисел массива', example: 'list.sum([1,2,3])' },
  { module: 'time', signature: 'time.now()', description: 'Текущее время (мс)', example: 'time.now()' },
  { module: 'time', signature: 'time.year() / month() / day() / hour() / minute()', description: 'Компоненты даты', example: 'time.year()' },
  { module: 'time', signature: 'time.date(ts)', description: 'Карта с датой', example: 'time.date(time.now())' },
  { module: 'storage', signature: 'storage.get(key)', description: 'Получить значение из хранилища программы', example: 'storage.get("score")' },
  { module: 'storage', signature: 'storage.set(key, value)', description: 'Сохранить значение', example: 'storage.set("score", 10)' },
  { module: 'storage', signature: 'storage.keys() / storage.delete(key) / storage.clear()', description: 'Ключи, удаление, очистка', example: 'storage.keys()' },
  { module: 'system', signature: 'system.info()', description: 'Информация о системе (без секретов)', example: 'system.info().language' },
  { module: 'system', signature: 'system.version()', description: 'Версия Aether Script', example: 'system.version()' },
  { module: 'ui', signature: 'ui.clear()', description: 'Очистить вывод', example: 'ui.clear()' },
  { module: 'ui', signature: 'ui.toast(s)', description: 'Всплывающее уведомление', example: 'ui.toast("Готово")' }
];

export const EXAMPLES = [
  {
    name: 'Привет, Aether',
    code: `let name = "Aether"
let count = 3

fn greet(user) {
  print("Привет, " + user)
}

repeat count {
  greet(name)
}

if count > 0 {
  print("Система готова")
}`
  },
  {
    name: 'Фибоначчи',
    code: `fn fib(n) {
  if n <= 1 { return n }
  return fib(n - 1) + fib(n - 2)
}

for i in list.range(0, 12) {
  print(i, "->", fib(i))
}`
  },
  {
    name: 'Массивы и map',
    code: `let nums = [4, 8, 15, 16, 23, 42]

let squared = nums.map(fn(x) {
  return x * x
})

print("Квадраты:", squared)
print("Сумма:", list.sum(squared))
print("Максимум:", math.max(1, squared[5]))`
  },
  {
    name: 'Хранилище',
    code: `let visits = storage.get("visits")
if visits == null { visits = 0 }
visits = visits + 1
storage.set("visits", visits)
print("Запусков программы:", visits)`
  },
  {
    name: 'Таблица умножения',
    code: `for a in list.range(1, 10) {
  let row = ""
  for b in list.range(1, 10) {
    row = row + (a * b) + "\\t"
  }
  print(row)
}`
  }
];
