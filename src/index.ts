import { Hono } from 'hono';
import { html } from 'hono/html';
import { createInitialBoard, getValidMoves, makeMove, getScore, Player, Board } from './logic';
import { getCPUMove } from './ai';

const app = new Hono();

app.get('/', (c) => {
  return c.html(
    html`<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Othello - Cloudflare Workers</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            display: flex;
            flex-direction: column;
            align-items: center;
            background-color: #2c3e50;
            color: white;
            margin: 0;
            padding: 20px;
        }
        h1 { margin-bottom: 10px; }
        #status {
            font-size: 1.2rem;
            margin-bottom: 20px;
            height: 1.5rem;
            color: #ecf0f1;
        }
        #board {
            display: grid;
            grid-template-columns: repeat(8, 50px);
            grid-template-rows: repeat(8, 50px);
            gap: 2px;
            background-color: #34495e;
            padding: 5px;
            border-radius: 4px;
            box-shadow: 0 4px 15px rgba(0,0,0,0.3);
        }
        .cell {
            width: 50px;
            height: 50px;
            background-color: #27ae60;
            display: flex;
            justify-content: center;
            align-items: center;
            cursor: pointer;
            position: relative;
        }
        .cell:hover { background-color: #2ecc71; }
        .cell.valid::after {
            content: "";
            width: 10px;
            height: 10px;
            background-color: rgba(255,255,255,0.3);
            border-radius: 50%;
        }
        .stone {
            width: 40px;
            height: 40px;
            border-radius: 50%;
            transition: transform 0.3s ease;
        }
        .black { background-color: #000; box-shadow: 0 2px 5px rgba(0,0,0,0.5); }
        .white { background-color: #fff; box-shadow: 0 2px 5px rgba(0,0,0,0.3); }
        #score {
            margin-top: 20px;
            display: flex;
            gap: 20px;
            font-size: 1.2rem;
        }
        .score-box {
            display: flex;
            align-items: center;
            gap: 10px;
        }
        .mini-stone {
            width: 20px;
            height: 20px;
            border-radius: 50%;
        }
        button {
            margin-top: 20px;
            padding: 10px 20px;
            font-size: 1rem;
            cursor: pointer;
            background-color: #3498db;
            color: white;
            border: none;
            border-radius: 4px;
        }
        button:hover { background-color: #2980b9; }
    </style>
</head>
<body>
    <h1>Othello</h1>
    <div id="status">Your Turn (Black)</div>
    <div id="board"></div>
    <div id="score">
        <div class="score-box"><div class="mini-stone black"></div> <span id="black-score">2</span></div>
        <div class="score-box"><div class="mini-stone white"></div> <span id="white-score">2</span></div>
    </div>
    <button onclick="resetGame()">New Game</button>

    <script>
        let board = [];
        let turn = 1; // 1: Player (Black), -1: CPU (White)
        let gameOver = false;

        async function init() {
            const res = await fetch('/api/init');
            const data = await res.json();
            board = data.board;
            turn = 1;
            gameOver = false;
            updateUI();
        }

        function updateUI(validMoves = []) {
            const boardEl = document.getElementById('board');
            boardEl.innerHTML = '';
            
            let blackCount = 0;
            let whiteCount = 0;

            for (let y = 0; y < 8; y++) {
                for (let x = 0; x < 8; x++) {
                    const cell = document.createElement('div');
                    cell.className = 'cell';
                    
                    const val = board[y][x];
                    if (val !== 0) {
                        const stone = document.createElement('div');
                        stone.className = 'stone ' + (val === 1 ? 'black' : 'white');
                        cell.appendChild(stone);
                        if (val === 1) blackCount++; else whiteCount++;
                    } else {
                        const isValid = validMoves.some(m => m[0] === x && m[1] === y);
                        if (isValid && turn === 1 && !gameOver) {
                            cell.classList.add('valid');
                            cell.onclick = () => handleMove(x, y);
                        }
                    }
                    boardEl.appendChild(cell);
                }
            }

            document.getElementById('black-score').innerText = blackCount;
            document.getElementById('white-score').innerText = whiteCount;

            const statusEl = document.getElementById('status');
            if (gameOver) {
                if (blackCount > whiteCount) statusEl.innerText = "Game Over - You Win!";
                else if (whiteCount > blackCount) statusEl.innerText = "Game Over - CPU Wins!";
                else statusEl.innerText = "Game Over - Draw!";
            } else {
                statusEl.innerText = turn === 1 ? "Your Turn (Black)" : "CPU Thinking (White)...";
            }
        }

        async function handleMove(x, y) {
            if (turn !== 1 || gameOver) return;

            const res = await fetch('/api/move', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ board, x, y, player: 1 })
            });
            const data = await res.json();
            
            board = data.board;
            turn = -1;
            updateUI();

            if (data.gameOver) {
                gameOver = true;
                updateUI();
                return;
            }

            // CPU Turn
            setTimeout(async () => {
                const cpuRes = await fetch('/api/cpu-move', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ board })
                });
                const cpuData = await cpuRes.json();
                
                board = cpuData.board;
                turn = 1;
                gameOver = cpuData.gameOver;
                
                // If player has no moves, CPU continues or game ends
                const validMovesRes = await fetch('/api/valid-moves', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ board, player: 1 })
                });
                const validMovesData = await validMovesRes.json();
                
                updateUI(validMovesData.moves);
                
                if (validMovesData.moves.length === 0 && !gameOver) {
                    document.getElementById('status').innerText = "No moves! CPU continues...";
                    setTimeout(handleCPUNext, 1000);
                }
            }, 800);
        }

        async function handleCPUNext() {
             const cpuRes = await fetch('/api/cpu-move', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ board })
            });
            const cpuData = await cpuRes.json();
            board = cpuData.board;
            turn = 1;
            gameOver = cpuData.gameOver;
            
            const validMovesRes = await fetch('/api/valid-moves', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ board, player: 1 })
            });
            const validMovesData = await validMovesRes.json();
            updateUI(validMovesData.moves);
            
            if (validMovesData.moves.length === 0 && !gameOver) {
                setTimeout(handleCPUNext, 1000);
            }
        }

        function resetGame() {
            init();
        }

        init();
        // Periodically fetch valid moves for initial load
        setTimeout(async () => {
             const validMovesRes = await fetch('/api/valid-moves', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ board, player: 1 })
            });
            const validMovesData = await validMovesRes.json();
            updateUI(validMovesData.moves);
        }, 500);
    </script>
</body>
</html>`
  );
});

app.get('/api/init', (c) => {
  return c.json({ board: createInitialBoard() });
});

app.post('/api/valid-moves', async (c) => {
  const { board, player } = await c.req.json();
  const moves = getValidMoves(board, player);
  return c.json({ moves });
});

app.post('/api/move', async (c) => {
  const { board, x, y, player } = await c.req.json();
  let newBoard = makeMove(board, x, y, player);
  
  const nextPlayer = -player as Player;
  const nextMoves = getValidMoves(newBoard, nextPlayer);
  const playerMoves = getValidMoves(newBoard, player);
  
  const gameOver = nextMoves.length === 0 && playerMoves.length === 0;
  
  return c.json({ board: newBoard, gameOver });
});

app.post('/api/cpu-move', async (c) => {
  const { board } = await c.req.json();
  const cpuPlayer = -1 as Player;
  const move = getCPUMove(board, cpuPlayer);
  
  let newBoard = board;
  if (move) {
    newBoard = makeMove(board, move[0], move[1], cpuPlayer);
  }

  const nextMoves = getValidMoves(newBoard, 1);
  const cpuMoves = getValidMoves(newBoard, cpuPlayer);
  const gameOver = nextMoves.length === 0 && cpuMoves.length === 0;

  return c.json({ board: newBoard, gameOver });
});

export default app;
