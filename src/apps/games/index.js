import { appFrame } from '../../core/app-frame.js';
import { element } from '../../security/sanitizer.js';
import { createSnakeGame } from './snake/game.js';
import { createGame2048Api } from './g2048/game.js';
import { idbPut, idbGetAll } from '../../core/storage.js';
import { showToast } from '../../core/ui.js';
import { bus } from '../../core/event-bus.js';

function scoreStore(game) {
  return {
    async save(score) {
      const records = await idbGetAll('scores');
      const best = records.filter((r) => r.game === game).reduce((max, r) => Math.max(max, r.score), 0);
      if (score > best) {
        await idbPut('scores', { id: `${game}-${score}-${Date.now()}`, game, score, time: Date.now() });
        showToast(`Новый рекорд: ${score}!`);
      }
      return Math.max(best, score);
    },
    async best() {
      const records = await idbGetAll('scores');
      return records.filter((r) => r.game === game).reduce((max, r) => Math.max(max, r.score), 0);
    }
  };
}

function buildSnake(container) {
  const store = scoreStore('snake');
  const scoreLabel = element('span', { text: 'Счёт: 0', style: 'font-weight:600' });
  const bestLabel = element('span', { text: 'Рекорд: …', style: 'font-size:13px;color:var(--text-3)' });
  const canvas = element('canvas', { width: '340', height: '340', style: 'width:100%;max-width:340px;border-radius:16px;display:block;margin:10px auto;border:1px solid var(--border)' });
  const game = createSnakeGame({
    canvas,
    onScore: (score) => { scoreLabel.textContent = `Счёт: ${score}`; },
    onGameOver: async (score) => {
      const best = await store.save(score);
      bestLabel.textContent = `Рекорд: ${best}`;
    }
  });
  const dpad = element('div', { style: 'display:grid;grid-template-columns:repeat(3,56px);gap:8px;justify-content:center;margin-top:10px' });
  const dirButtons = [
    ['', '▲', ''], ['◀', '▼', '▶']
  ];
  for (const row of dirButtons) {
    for (const dir of row) {
      if (!dir) { dpad.appendChild(element('div', {})); continue; }
      const vectors = { '▲': { x: 0, y: -1 }, '▼': { x: 0, y: 1 }, '◀': { x: -1, y: 0 }, '▶': { x: 1, y: 0 } };
      dpad.appendChild(element('button', {
        class: 'btn', text: dir, style: 'min-height:56px;font-size:18px;border-radius:14px',
        onclick: () => game.setDirection(vectors[dir])
      }));
    }
  }
  container.appendChild(element('div', { style: 'display:flex;gap:12px;align-items:center;margin-top:10px' }, [
    element('div', { style: 'flex:1' }, [scoreLabel, bestLabel]),
    element('button', {
      class: 'btn', text: '⏸ Пауза',
      onclick: (event) => {
        const paused = game.pause();
        event.target.textContent = paused ? '▶ Продолжить' : '⏸ Пауза';
      }
    }),
    element('button', { class: 'btn btn-primary', text: '↻ Заново', onclick: () => game.reset() })
  ]));
  container.appendChild(canvas);
  container.appendChild(dpad);
  store.best().then((best) => { bestLabel.textContent = `Рекорд: ${best}`; });
  game.reset();
}

function build2048(container) {
  const api = createGame2048Api();
  const store = scoreStore('2048');
  let board = api.emptyBoard();
  let score = 0;

  const scoreLabel = element('span', { text: 'Счёт: 0', style: 'font-weight:600' });
  const bestLabel = element('span', { text: 'Рекорд: …', style: 'font-size:13px;color:var(--text-3)' });
  const grid = element('div', { style: 'display:grid;grid-template-columns:repeat(4,1fr);gap:8px;max-width:340px;margin:10px auto' });
  const colors = { 0: 'rgba(28,35,51,0.06)', 2: '#efe6db', 4: '#ece0c8', 8: '#f2b179', 16: '#f59563', 32: '#f67c5f', 64: '#f65e3b', 128: '#edcf72', 256: '#edcc61', 512: '#edc850', 1024: '#edc53f', 2048: '#edc22e' };

  function draw() {
    grid.textContent = '';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const value = board[r][c];
        grid.appendChild(element('div', {
          text: value ? String(value) : '',
          style: `aspect-ratio:1;border-radius:12px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:${value >= 1024 ? '18px' : '22px'};background:${colors[value] || '#3c3a32'};color:${value >= 8 ? '#fff' : 'var(--text-1)'}`
        }));
      }
    }
    scoreLabel.textContent = `Счёт: ${score}`;
  }

  async function move(direction) {
    const result = api.move(board, direction);
    if (!result.moved) return;
    board = result.board;
    score += result.gained;
    api.addRandom(board);
    draw();
    if (!api.hasMoves(board)) {
      const best = await store.save(score);
      bestLabel.textContent = `Рекорд: ${best}`;
      showToast(`Игра окончена! Максимальная плитка: ${api.bestScore(board)}`);
    }
  }

  function reset() {
    board = api.emptyBoard();
    api.addRandom(board);
    api.addRandom(board);
    score = 0;
    draw();
  }

  const controls = element('div', { style: 'display:grid;grid-template-columns:repeat(3,56px);gap:8px;justify-content:center;margin-top:10px' });
  const map = { '▲': 'up', '◀': 'left', '▶': 'right', '▼': 'down' };
  for (const row of [['', '▲', ''], ['◀', '▼', '▶']]) {
    for (const dir of row) {
      if (!dir) { controls.appendChild(element('div', {})); continue; }
      controls.appendChild(element('button', {
        class: 'btn', text: dir, style: 'min-height:56px;font-size:18px;border-radius:14px',
        onclick: () => move(map[dir])
      }));
    }
  }

  const gestures = element('div', {
    text: 'Свайпы на поле тоже работают',
    style: 'text-align:center;font-size:11px;color:var(--text-3);margin-top:6px'
  });

  container.appendChild(element('div', { style: 'display:flex;gap:12px;align-items:center;margin-top:10px' }, [
    element('div', { style: 'flex:1' }, [scoreLabel, bestLabel]),
    element('button', { class: 'btn btn-primary', text: '↻ Заново', onclick: reset })
  ]));

  const boardWrap = element('div', { style: 'touch-action:none' }, [grid]);
  let startX = 0, startY = 0;
  boardWrap.addEventListener('touchstart', (event) => {
    startX = event.touches[0].clientX;
    startY = event.touches[0].clientY;
  }, { passive: true });
  boardWrap.addEventListener('touchend', (event) => {
    const dx = event.changedTouches[0].clientX - startX;
    const dy = event.changedTouches[0].clientY - startY;
    if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
    else move(dy > 0 ? 'down' : 'up');
  }, { passive: true });

  container.appendChild(boardWrap);
  container.appendChild(controls);
  container.appendChild(gestures);
  store.best().then((best) => { bestLabel.textContent = `Рекорд: ${best}`; });
  reset();
}

export default {
  id: 'games',
  name: 'Мини-игры',
  icon: '🎮',
  tint: '#ffadad',
  mount(body, { close }) {
    const { content } = appFrame(body, { title: 'Мини-игры', icon: '🎮', onClose: close });

    let current = 'snake';
    const tabs = element('div', { style: 'display:flex;gap:8px;margin-top:10px' });
    const arena = element('div', {});
    content.appendChild(tabs);
    content.appendChild(arena);

    function show(which) {
      current = which;
      tabs.textContent = '';
      for (const [id, label] of [['snake', '🐍 Змейка'], ['g2048', '🔢 2048']]) {
        tabs.appendChild(element('button', {
          class: `btn ${current === id ? 'btn-primary' : 'btn-ghost'}`,
          text: label, style: 'flex:1',
          onclick: () => show(id)
        }));
      }
      arena.textContent = '';
      if (which === 'snake') buildSnake(arena);
      else build2048(arena);
    }

    show('snake');
  }
};
