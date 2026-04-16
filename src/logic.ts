export type Player = 1 | -1; // 1: Black, -1: White
export type Cell = Player | 0;
export type Board = Cell[][];

export const BOARD_SIZE = 8;

export function createInitialBoard(): Board {
  const board: Board = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(0));
  board[3][3] = -1;
  board[3][4] = 1;
  board[4][3] = 1;
  board[4][4] = -1;
  return board;
}

const DIRECTIONS = [
  [0, 1], [0, -1], [1, 0], [-1, 0],
  [1, 1], [1, -1], [-1, 1], [-1, -1]
];

export function getValidMoves(board: Board, player: Player): [number, number][] {
  const moves: [number, number][] = [];
  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      if (canMove(board, x, y, player)) {
        moves.push([x, y]);
      }
    }
  }
  return moves;
}

export function canMove(board: Board, x: number, y: number, player: Player): boolean {
  if (board[y][x] !== 0) return false;

  for (const [dx, dy] of DIRECTIONS) {
    if (countFlipsInDirection(board, x, y, dx, dy, player) > 0) {
      return true;
    }
  }
  return false;
}

function countFlipsInDirection(board: Board, x: number, y: number, dx: number, dy: number, player: Player): number {
  let nx = x + dx;
  let ny = y + dy;
  let count = 0;

  while (nx >= 0 && nx < BOARD_SIZE && ny >= 0 && ny < BOARD_SIZE) {
    if (board[ny][nx] === 0) return 0;
    if (board[ny][nx] === player) return count;
    count++;
    nx += dx;
    ny += dy;
  }
  return 0;
}

export function makeMove(board: Board, x: number, y: number, player: Player): Board {
  const newBoard = board.map(row => [...row]);
  newBoard[y][x] = player;

  for (const [dx, dy] of DIRECTIONS) {
    let flips = countFlipsInDirection(board, x, y, dx, dy, player);
    for (let i = 1; i <= flips; i++) {
      newBoard[y + dy * i][x + dx * i] = player;
    }
  }
  return newBoard;
}

export function getScore(board: Board) {
  let black = 0;
  let white = 0;
  for (const row of board) {
    for (const cell of row) {
      if (cell === 1) black++;
      if (cell === -1) white++;
    }
  }
  return { black, white };
}
