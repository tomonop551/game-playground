export const STATS_KEY = "tic-tac-toe:stats";

export const RESULTS = ["win", "loss", "draw"];

export function emptyStats() {
  return { win: 0, loss: 0, draw: 0 };
}

function toCount(value) {
  return Number.isInteger(value) && value >= 0 ? value : 0;
}

// 保存値(JSON文字列)を成績に変換する。壊れていても 0 件で復帰する
export function parseStats(raw) {
  if (!raw) return emptyStats();
  let parsed;
  try {
    parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    return emptyStats();
  }
  if (!parsed || typeof parsed !== "object") return emptyStats();
  return {
    win: toCount(parsed.win),
    loss: toCount(parsed.loss),
    draw: toCount(parsed.draw),
  };
}

export function loadStats(storage) {
  try {
    return parseStats(storage.getItem(STATS_KEY));
  } catch {
    return emptyStats();
  }
}

export function saveStats(storage, stats) {
  try {
    storage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ストレージ不可(プライベートモード等)でもゲームは続行する
  }
}

export function recordResult(stats, result) {
  if (!RESULTS.includes(result)) return { ...stats };
  return { ...stats, [result]: toCount(stats[result]) + 1 };
}

export function resetStats(storage) {
  try {
    storage.removeItem(STATS_KEY);
  } catch {
    // 何も残せない環境ではメモリ上の成績だけ 0 に戻す
  }
  return emptyStats();
}
