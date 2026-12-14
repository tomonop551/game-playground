import { judge } from "./game.js";
import { bestMove, opponent } from "./cpu.js";
import { emptyStats, loadStats, recordResult, resetStats, saveStats } from "./stats.js";

const CPU_DELAY_MS = 350;

const storage = typeof localStorage === "undefined" ? null : localStorage;

const state = {
  board: Array(9).fill(null),
  current: "◯",
  finished: false,
  mode: "cpu", // "cpu" | "local"
  difficulty: "normal", // "easy" | "normal" | "hard"
  human: "◯", // CPU 対戦で人間が持つマーク(= 先手なら ◯)
  stats: emptyStats(),
  locked: false, // CPU の手番中は人間の入力を止める
  message: "",
};

const els = {
  board: document.getElementById("board"),
  status: document.getElementById("status"),
  reset: document.getElementById("reset"),
  mode: document.getElementById("mode"),
  difficulty: document.getElementById("difficulty"),
  first: document.getElementById("first"),
  stats: document.getElementById("stats"),
  win: document.getElementById("stat-win"),
  loss: document.getElementById("stat-loss"),
  draw: document.getElementById("stat-draw"),
  resetStats: document.getElementById("reset-stats"),
};

let cpuTimer = null;

const cpuMark = () => opponent(state.human);
const isCpu = () => state.mode === "cpu";
const isCpuTurn = () => isCpu() && state.current === cpuMark();

function createBoard() {
  for (let i = 0; i < 9; i++) {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "cell";
    cell.setAttribute("aria-label", `${i + 1} 番のマス`);
    cell.addEventListener("click", () => play(i));
    els.board.appendChild(cell);
  }
}

function statusText() {
  if (state.finished) return state.message;
  if (state.locked || isCpuTurn()) return `CPU(${cpuMark()}) の番です…`;
  if (isCpu()) return `あなた(${state.human}) の番です`;
  return `${state.current} の番です`;
}

function renderBoard() {
  state.board.forEach((mark, i) => {
    const cell = els.board.children[i];
    cell.textContent = mark ?? "";
    cell.disabled = Boolean(mark) || state.finished;
  });
}

function render() {
  renderBoard();
  els.status.textContent = statusText();
}

function renderStats() {
  els.win.textContent = String(state.stats.win);
  els.loss.textContent = String(state.stats.loss);
  els.draw.textContent = String(state.stats.draw);
}

function updateStats(result) {
  state.stats = recordResult(state.stats, result);
  saveStats(storage, state.stats);
  renderStats();
}

function clearCpuTimer() {
  if (cpuTimer) {
    clearTimeout(cpuTimer);
    cpuTimer = null;
  }
}

function finish(winner, line) {
  state.finished = true;
  state.locked = false;
  if (line) line.forEach((i) => els.board.children[i].classList.add("win"));
  if (winner === null) state.message = "引き分け";
  else if (!isCpu()) state.message = `${winner} の勝ち!`;
  else state.message = winner === state.human ? "あなたの勝ち!" : "CPU の勝ち";
  render();
  if (isCpu()) {
    updateStats(winner === null ? "draw" : winner === state.human ? "win" : "loss");
  }
}

function applyMove(index) {
  const mark = state.current;
  state.board[index] = mark;
  const line = judge(state.board, mark);
  if (line) return finish(mark, line);
  if (state.board.every(Boolean)) return finish(null, null);
  state.current = opponent(mark);
  render();
  if (isCpuTurn()) scheduleCpu();
}

function scheduleCpu() {
  state.locked = true;
  clearCpuTimer();
  els.status.textContent = statusText();
  cpuTimer = setTimeout(() => {
    cpuTimer = null;
    state.locked = false;
    if (state.finished || !isCpuTurn()) return;
    const move = bestMove(state.board, cpuMark(), state.difficulty);
    if (move === null) return;
    applyMove(move);
  }, CPU_DELAY_MS);
}

function play(index) {
  if (state.finished || state.locked || state.board[index]) return;
  if (isCpuTurn()) return;
  applyMove(index);
}

function syncControls() {
  els.mode.value = state.mode;
  els.difficulty.value = state.difficulty;
  els.first.value = state.human;
  els.difficulty.disabled = !isCpu();
  els.first.disabled = !isCpu();
}

function newGame() {
  clearCpuTimer();
  state.board = Array(9).fill(null);
  state.current = "◯";
  state.finished = false;
  state.locked = false;
  state.message = "";
  els.board.querySelectorAll(".cell").forEach((cell) => cell.classList.remove("win"));
  render();
  if (isCpuTurn()) scheduleCpu();
}

function resetScore() {
  state.stats = resetStats(storage);
  renderStats();
}

state.stats = loadStats(storage);
createBoard();
renderStats();
syncControls();
newGame();

els.reset.addEventListener("click", newGame);
els.resetStats.addEventListener("click", resetScore);
els.mode.addEventListener("change", () => {
  state.mode = els.mode.value;
  syncControls();
  newGame();
});
els.difficulty.addEventListener("change", () => {
  state.difficulty = els.difficulty.value;
  newGame();
});
els.first.addEventListener("change", () => {
  state.human = els.first.value;
  newGame();
});
