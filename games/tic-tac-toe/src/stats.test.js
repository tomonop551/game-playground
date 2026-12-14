import { describe, expect, it } from "vitest";
import {
  emptyStats,
  loadStats,
  parseStats,
  recordResult,
  resetStats,
  saveStats,
  STATS_KEY,
} from "./stats.js";

// localStorage の代わりに使う Map ベースの偽ストレージ
function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    size: () => map.size,
  };
}

describe("recordResult", () => {
  it("勝敗・引き分けを数え上げる", () => {
    let stats = emptyStats();
    stats = recordResult(stats, "win");
    stats = recordResult(stats, "win");
    stats = recordResult(stats, "loss");
    stats = recordResult(stats, "draw");
    expect(stats).toEqual({ win: 2, loss: 1, draw: 1 });
  });

  it("元のオブジェクトを書き換えない", () => {
    const stats = emptyStats();
    const next = recordResult(stats, "win");
    expect(stats).toEqual({ win: 0, loss: 0, draw: 0 });
    expect(next).not.toBe(stats);
  });

  it("未知の結果は数えない", () => {
    expect(recordResult(emptyStats(), "unknown")).toEqual({ win: 0, loss: 0, draw: 0 });
  });
});

describe("成績の保存と復元", () => {
  it("保存した成績をリロード後(新しい読み込み)に復元できる", () => {
    const storage = fakeStorage();
    expect(loadStats(storage)).toEqual({ win: 0, loss: 0, draw: 0 });

    saveStats(storage, recordResult(recordResult(emptyStats(), "win"), "loss"));

    // 同じストレージから読み直す = リロード後の起動
    expect(loadStats(storage)).toEqual({ win: 1, loss: 1, draw: 0 });
  });

  it("リセットすると保存値が消え、次回も 0 件", () => {
    const storage = fakeStorage();
    saveStats(storage, { win: 3, loss: 2, draw: 1 });
    expect(loadStats(storage).win).toBe(3);

    expect(resetStats(storage)).toEqual({ win: 0, loss: 0, draw: 0 });
    expect(storage.getItem(STATS_KEY)).toBeNull();
    expect(loadStats(storage)).toEqual({ win: 0, loss: 0, draw: 0 });
  });

  it("壊れた保存値でもクラッシュせず 0 件に戻る", () => {
    expect(loadStats(fakeStorage({ [STATS_KEY]: "{" }))).toEqual(emptyStats());
    expect(loadStats(fakeStorage({ [STATS_KEY]: "null" }))).toEqual(emptyStats());
    expect(loadStats(fakeStorage({ [STATS_KEY]: '[1,2,3]' }))).toEqual(emptyStats());
    expect(parseStats(undefined)).toEqual(emptyStats());
  });

  it("負の値や小数は 0 として扱う", () => {
    expect(parseStats('{"win":-1,"loss":1.5,"draw":"x"}')).toEqual({ win: 0, loss: 0, draw: 0 });
  });

  it("storage が例外を投げてもゲームは続行できる", () => {
    const broken = {
      getItem() {
        throw new Error("denied");
      },
      setItem() {
        throw new Error("quota");
      },
      removeItem() {
        throw new Error("denied");
      },
    };
    expect(loadStats(broken)).toEqual(emptyStats());
    expect(() => saveStats(broken, emptyStats())).not.toThrow();
    expect(resetStats(broken)).toEqual(emptyStats());
  });
});
