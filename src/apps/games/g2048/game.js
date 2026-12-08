export function createGame2048Api() {
  function emptyBoard() {
    return Array.from({ length: 4 }, () => Array(4).fill(0));
  }

  function addRandom(board) {
    const free = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (board[r][c] === 0) free.push([r, c]);
    if (free.length === 0) return false;
    const [r, c] = free[Math.floor(Math.random() * free.length)];
    board[r][c] = Math.random() < 0.9 ? 2 : 4;
    return true;
  }

  function slideRowLeft(row) {
    const values = row.filter((v) => v !== 0);
    const result = [];
    let gained = 0;
    for (let i = 0; i < values.length; i++) {
      if (values[i] === values[i + 1]) {
        result.push(values[i] * 2);
        gained += values[i] * 2;
        i++;
      } else result.push(values[i]);
    }
    while (result.length < 4) result.push(0);
    return { row: result, gained };
  }

  function move(board, direction) {
    const rotated = rotateForDirection(board, direction);
    let gained = 0;
    let moved = false;
    const processed = rotated.map((row) => {
      const { row: newRow, gained: g } = slideRowLeft(row);
      gained += g;
      return newRow;
    });
    const result = unrotate(processed, direction);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (result[r][c] !== board[r][c]) moved = true;
    return { board: result, gained, moved };
  }

  function rotateForDirection(board, direction) {
    if (direction === 'left') return board.map((row) => row.slice());
    if (direction === 'right') return board.map((row) => row.slice().reverse());
    if (direction === 'up') return transpose(board);
    return transpose(board).map((row) => row.slice().reverse());
  }

  function unrotate(board, direction) {
    if (direction === 'left') return board;
    if (direction === 'right') return board.map((row) => row.slice().reverse());
    if (direction === 'up') return transpose(board);
    return transpose(board).map((row) => row.slice().reverse());
  }

  function transpose(board) {
    return board[0].map((_, c) => board.map((row) => row[c]));
  }

  function hasMoves(board) {
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      if (board[r][c] === 0) return true;
      if (c < 3 && board[r][c] === board[r][c + 1]) return true;
      if (r < 3 && board[r][c] === board[r + 1][c]) return true;
    }
    return false;
  }

  function bestScore(board) {
    return Math.max(...board.flat());
  }

  return { emptyBoard, addRandom, move, hasMoves, bestScore };
}
