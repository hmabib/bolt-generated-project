import { Game } from "./game.js";

const board = document.getElementById("board");
const next = document.getElementById("next");
const scoreEl = document.getElementById("score");
const restartBtn = document.getElementById("restart");

board.width = 300; // 10 * 30
board.height = 600; // 20 * 30

// updateUI now receives the game instance to avoid accessing `game` before it's initialized
function updateUI(g) {
  if (!g) return;
  scoreEl.textContent = g.score;
  if (g.gameOver) {
    scoreEl.textContent = g.score + " — GAME OVER";
  }
}

const game = new Game(board, next, updateUI);

let last = 0;
function frame(t) {
  const delta = t - last;
  last = t;
  game.update(delta);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener("keydown", (e) => {
  if (game.gameOver) return;
  if (e.key === "ArrowLeft") {
    game.move(-1);
  } else if (e.key === "ArrowRight") {
    game.move(1);
  } else if (e.key === "ArrowUp") {
    game.rotate();
  } else if (e.key === "ArrowDown") {
    game.softDrop();
  } else if (e.code === "Space") {
    game.hardDrop();
  }
});

restartBtn.addEventListener("click", () => {
  game.restart();
});
