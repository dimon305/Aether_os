import { appFrame } from '../../core/app-frame.js';
import { element } from '../../security/sanitizer.js';
import { VERSION, SYSTEM_NAME } from '../../version.js';
import { listApps } from '../../core/app-manager.js';
import { getSettings } from '../../core/settings.js';
import { storageEstimate, formatBytes } from '../../core/storage.js';
import { createAetherRuntime } from '../../aether-script/runtime.js';
import { showConfirm, showToast } from '../../core/ui.js';

export function processCommand(input, context) {
  const trimmed = String(input).trim();
  if (!trimmed) return { kind: 'silent' };
  const [command, ...args] = trimmed.split(/\s+/);
  switch (command) {
    case 'help':
      return {
        kind: 'text',
        lines: [
          `${SYSTEM_NAME} ${VERSION} — команды:`,
          'help            — список команд',
          'version         — версия системы',
          'apps            — список приложений',
          'settings        — текущие настройки',
          'clear           — очистить экран',
          'date            — дата и время',
          'echo <текст>    — вывести текст',
          'script run      — запуск кода Aether Script (после строки)',
          'storage info    — использование хранилища',
          'system info     — сведения о системе',
          'egg             — ???',
          '',
          'Это собственная система команд Aether OS, а не Linux.'
        ]
      };
    case 'version':
      return { kind: 'text', lines: [`${SYSTEM_NAME} ${VERSION} · Aether Script 1.0.0`] };
    case 'apps':
      return { kind: 'text', lines: listApps().map((app) => `${app.icon} ${app.name} (${app.id})`) };
    case 'settings': {
      const settings = getSettings();
      return {
        kind: 'text',
        lines: Object.entries(settings).map(([key, value]) => `${key}: ${String(value)}`)
      };
    }
    case 'clear':
      return { kind: 'clear' };
    case 'date':
      return { kind: 'text', lines: [new Date().toLocaleString('ru-RU')] };
    case 'echo':
      return { kind: 'text', lines: [args.join(' ')] };
    case 'storage': {
      if (args[0] !== 'info') return { kind: 'text', lines: ['Использование: storage info'] };
      return { kind: 'async', run: async () => {
        const { usage, quota } = await storageEstimate();
        return [`Занято: ${formatBytes(usage)}`, `Квота: ${formatBytes(quota)}`, `Использовано: ${quota ? ((usage / quota) * 100).toFixed(2) : 0}%`];
      } };
    }
    case 'system': {
      if (args[0] !== 'info') return { kind: 'text', lines: ['Использование: system info'] };
      return {
        kind: 'text',
        lines: [
          `Система: ${SYSTEM_NAME} ${VERSION}`,
          `Платформа: ${navigator.platform || 'неизвестно'}`,
          `Язык: ${navigator.language}`,
          `Онлайн: ${navigator.onLine ? 'да' : 'нет'}`,
          `Экран: ${window.innerWidth}×${window.innerHeight}`,
          `Потоков CPU: ${navigator.hardwareConcurrency || '—'}`
        ]
      };
    }
    case 'script': {
      if (args[0] !== 'run') return { kind: 'text', lines: ['Использование: script run — далее введите код (завершите строкой ".")'] };
      return { kind: 'script' };
    }
    case 'egg':
      return { kind: 'text', lines: ['🥚 Aether Egg найден!', 'Секретный код: AETHER-2024-AETHER', 'Попробуйте: введите 4 раза "egg" на главном экране…'] };
    default:
      return { kind: 'text', lines: [`Неизвестная команда: ${command}. Введите help.`] };
  }
}

export default {
  id: 'terminal',
  name: 'Терминал Aether',
  icon: '🖥️',
  tint: '#b8c0ff',
  mount(body, { close }) {
    const { content } = appFrame(body, { title: 'Терминал Aether', icon: '🖥️', onClose: close });

    const screen = element('div', {
      class: 'scroll',
      style: 'background:rgba(28,35,51,0.94);color:#d8e4ff;font-family:monospace;font-size:13px;line-height:1.55;min-height:320px;max-height:60vh;overflow:auto;padding:14px;border-radius:12px;margin-top:10px;white-space:pre-wrap'
    });
    const input = element('input', {
      class: 'input',
      placeholder: 'Введите команду (help — справка)',
      style: 'margin-top:10px;font-family:monospace',
      autocomplete: 'off',
      spellcheck: 'false'
    });
    content.appendChild(screen);
    content.appendChild(input);

    const print = (text, color = '#d8e4ff') => {
      screen.appendChild(element('div', { text, style: `color:${color}` }));
      screen.scrollTop = screen.scrollHeight;
    };

    print(`${SYSTEM_NAME} Terminal ${VERSION}`, '#8ecae6');
    print('Введите help для списка команд.', '#7c89a3');

    let scriptMode = false;
    let scriptBuffer = [];

    function runScript(source) {
      const runtime = createAetherRuntime({
        print: (line) => print(line),
        clear: () => { screen.textContent = ''; },
        toast: showToast,
        storageNamespace: 'terminal'
      });
      const result = runtime.run(source);
      if (!result.ok) print(`✗ ${result.error.message}`, '#ff9aa2');
      else print('✓ Выполнено', '#7ee8a2');
    }

    async function handleCommand() {
      const value = input.value;
      input.value = '';

      if (scriptMode) {
        if (value.trim() === '.') {
          scriptMode = false;
          runScript(scriptBuffer.join('\n'));
          scriptBuffer = [];
        } else {
          scriptBuffer.push(value);
          print('  ' + value);
        }
        return;
      }

      print(`aether> ${value}`, '#b8c0ff');
      const result = processCommand(value, {});
      if (result.kind === 'clear') { screen.textContent = ''; return; }
      if (result.kind === 'script') {
        scriptMode = true;
        scriptBuffer = [];
        print('Режим Aether Script. Введите код, завершите строкой "."', '#8ecae6');
        return;
      }
      if (result.kind === 'async') {
        const lines = await result.run();
        for (const line of lines) print(line);
        return;
      }
      if (result.kind === 'text') {
        for (const line of result.lines) print(line);
      }
    }

    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') handleCommand();
    });

    setTimeout(() => input.focus(), 100);
  }
};
