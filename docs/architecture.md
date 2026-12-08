# Архитектура Aether OS

## Обзор

Aether OS — одностраничное приложение (SPA) с hash-роутингом. Сервер не требуется:
вся логика выполняется в браузере, данные хранятся локально. Модули общаются через
шину событий и явно передаваемые контексты.

```
main.js
  ├── core/app-manager.js   — реестр, открытие/закрытие окон приложений, недавние
  ├── core/router.js        — hash-роутинг (#/home, #/app/<id>)
  ├── core/storage.js       — IndexedDB (files, notes, events, gallery, scripts,
  │                           scores, kv, browser) + localStorage-хелперы
  ├── core/settings.js      — системные настройки, события settings:changed
  ├── core/event-bus.js     — pub/sub
  ├── core/error-log.js     — глобальные обработчики ошибок, журнал (200 записей)
  ├── core/ui.js            — тосты, подтверждения, prompt-диалоги, empty-state
  ├── core/auth.js          — гостевой режим, архитектура OAuth/OIDC (не подключено)
  ├── core/app-frame.js     — каркас окна приложения (титул, действия)
  ├── apps/*                — 12 приложений + home
  ├── aether-script/*       — язык программирования
  └── security/*            — sanitizer, url-policy
```

## Приложения

Каждое приложение — модуль с экспортом `{ id, name, icon, tint, mount(body, ctx) }`.
`mount` получает DOM-контейнер и возвращает функцию очистки или объект с API
(например, `{ lock, toggleRecents, updateClock }` у home). Реестр — `src/apps/registry.js`.

## Aether Script

Конвейер: `lexer.js` → `parser.js` (AST с позициями строк) → `interpreter.js`.

- Значения: number, string, boolean, null, array, map, function.
- Области видимости — цепочка `Environment`; `const` защищён от переприсваивания.
- Сигналы управления потоком — классы BreakSignal/ContinueSignal/ReturnSignal.
- Ограничения (`LIMITS`): 200 000 операций, 2 секунды, глубина вызовов 100,
  массив до 10 000 элементов, строка до 200 000 символов.
- Модули стандартной библиотеки делятся на чистые (math/text/list/time — работают
  в Node без DOM) и host-модули (ui/storage/system — создаются через
  `createHostModules`). Точка сборки — `runtime.js` (`createAetherRuntime`).
- Песочница: программы не имеют доступа к DOM, fetch, секретам; `storage`
  изолирован префиксом `aether.scriptkv.<namespace>.` и проверкой ключей.

## Безопасность

- CSP в `index.html`; инлайн-скрипты запрещены.
- `security/sanitizer.js`: `element()` отказывается принимать `html`,
  `on*`-атрибуты транслируются в `addEventListener`, текст — только `textContent`.
- `security/url-policy.js`: разрешены только http/https; `javascript:`, `data:`,
  `vbscript:`, `file:`, `blob:`, `about:` блокируются.
- Внешние сайты открываются через `window.open(url, '_blank', 'noopener,noreferrer')`,
  а не в iframe (X-Frame-Options внешних сайтов мы обойти не пытаемся).

## Android-оболочка

`android/` — WebView-активность (`MainActivity.kt`): загрузка из assets
(если фронтенд скопирован при сборке) или из `DEFAULT_URL`, экран загрузки,
экран ошибки с повтором, кнопка «Назад» как история WebView, белый список узлов
(внешние — в системный браузер). Разрешения: `INTERNET`, `ACCESS_NETWORK_STATE`.

CI (`.github/workflows/android-apk.yml`): Node 22 → `npm ci` → `npm run build` →
копирование `dist/` в assets → JDK 17 → Gradle 8.7 → `assembleDebug` → Artifact.

## Хранилище

| Данные | Механизм | Store / ключ |
|---|---|---|
| Файлы, папки | IndexedDB | `files` |
| Заметки | IndexedDB | `notes` |
| События календаря | IndexedDB | `events` |
| Фото галереи | IndexedDB | `gallery` (dataURL) |
| Программы Aether Script | IndexedDB | `scripts` |
| Рекорды игр | IndexedDB | `scores` |
| История и закладки браузера | IndexedDB | `browser` |
| Настройки, журнал ошибок | localStorage | `aether.*` |
| Данные Aether Script | localStorage | `aether.scriptkv.*` |
