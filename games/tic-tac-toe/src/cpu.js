import { judge } from "./game.js";

export const DIFFICULTIES = ["easy", "normal", "hard"];

// 同点のときに選ぶ順番(中央 → 四隅 → 辺)。手の揺れをなくし、見た目も自然にする
const PREFERRED_ORDER = [4, 0, 2, 6, 8, 1, 3, 5, 7];

// normal が最善手を選ぶ確率。残りは easy と同じランダム
export const NORMAL_ACCURACY = 0.6;

export function opponent(mark) {
  return mark === "◯" ? "×" : "◯";
}

export function emptyCells(board) {
  const cells = [];
  board.forEach((mark, index) => {
    if (!mark) cells.push(index);
  });
  return cells;
}

function place(board, index, mark) {
  const next = board.slice();
  next[index] = mark;
  return next;
}

function pickRandom(cells, random) {
  const index = Math.min(cells.length - 1, Math.floor(random() * cells.length));
  return cells[Math.max(0, index)];
}

// 決着していれば mark 視点のスコア、未決着なら null。早く勝つ手・遅く負ける手を高く評価する
function scoreOf(board, mark, depth) {
  if (judge(board, mark)) return 10 - depth;
  if (judge(board, opponent(mark))) return depth - 10;
  if (emptyCells(board).length === 0) return 0;
  return null;
}

function minimax(board, turn, mark, depth) {
  const fixed = scoreOf(board, mark, depth);
  if (fixed !== null) return fixed;
  const scores = emptyCells(board).map((index) =>
    minimax(place(board, index, turn), opponent(turn), mark, depth + 1),
  );
  return turn === mark ? Math.max(...scores) : Math.min(...scores);
}

// board 上で mark が打つ手を1つ返す。空きマスが無ければ null
// difficulty: easy = ランダム / normal = 60% で最善手 / hard = 常に最善手(ミニマックス)
export function bestMove(board, mark, difficulty = "hard", random = Math.random) {
  const cells = emptyCells(board);
  if (cells.length === 0) return null;
  if (difficulty === "easy") return pickRandom(cells, random);
  if (difficulty === "normal" && random() >= NORMAL_ACCURACY) return pickRandom(cells, random);

  let best = null;
  let bestScore = -Infinity;
  for (const index of PREFERRED_ORDER) {
    if (board[index]) continue;
    const score = minimax(place(board, index, mark), opponent(mark), mark, 1);
    if (score > bestScore) {
      bestScore = score;
      best = index;
    }
  }
  return best;
}
