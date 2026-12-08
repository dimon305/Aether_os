export function createSnakeGame({ canvas, onScore, onGameOver }) {
  const ctx = canvas.getContext('2d');
  const GRID = 17;
  const CELL = () => canvas.width / GRID;
  let snake, dir, nextDir, food, score, alive, paused, timer, speed;

  function reset() {
    snake = [{ x: 8, y: 8 }, { x: 7, y: 8 }, { x: 6, y: 8 }];
    dir = { x: 1, y: 0 };
    nextDir = dir;
    score = 0;
    speed = 160;
    alive = true;
    paused = false;
    placeFood();
    onScore(0);
    schedule();
    draw();
  }

  function placeFood() {
    do {
      food = { x: Math.floor(Math.random() * GRID), y: Math.floor(Math.random() * GRID) };
    } while (snake.some((part) => part.x === food.x && part.y === food.y));
  }

  function schedule() {
    clearTimeout(timer);
    if (alive && !paused) timer = setTimeout(step, speed);
  }

  function step() {
    dir = nextDir;
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    if (head.x < 0 || head.y < 0 || head.x >= GRID || head.y >= GRID ||
        snake.some((part) => part.x === head.x && part.y === head.y)) {
      alive = false;
      draw();
      onGameOver(score);
      return;
    }
    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) {
      score++;
      onScore(score);
      if (speed > 70) speed -= 4;
      placeFood();
    } else {
      snake.pop();
    }
    draw();
    schedule();
  }

  function setDirection(d) {
    if (d.x === -dir.x && d.y === -dir.y) return;
    nextDir = d;
  }

  function pause() {
    paused = !paused;
    if (!paused) schedule();
    draw();
    return paused;
  }

  function draw() {
    const cell = CELL();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#3a7bff';
    for (const part of snake) {
      roundRect(ctx, part.x * cell + 1, part.y * cell + 1, cell - 2, cell - 2, 4);
      ctx.fill();
    }
    ctx.fillStyle = '#e5484d';
    roundRect(ctx, food.x * cell + 2, food.y * cell + 2, cell - 4, cell - 4, 5);
    ctx.fill();
    if (paused) {
      ctx.fillStyle = 'rgba(28,35,51,0.55)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Пауза', canvas.width / 2, canvas.height / 2);
    }
    if (!alive) {
      ctx.fillStyle = 'rgba(28,35,51,0.55)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Игра окончена', canvas.width / 2, canvas.height / 2);
    }
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function isPaused() { return paused; }

  return { reset, setDirection, pause, isPaused, isAlive: () => alive };
}
