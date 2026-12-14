import { describe, expect, it } from "vitest";
import { bestMove, emptyCells, NORMAL_ACCURACY, opponent } from "./cpu.js";
import { judge } from "./game.js";

const empty = () => Array(9).fill(null);

// 決まった値を順に返す乱数(乱数に依存する難易度を固定するため)
function seq(...values) {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

// ◯ のリーチ(0,3)を放置すると 6 で勝たれる。止める手は 6 だけ
const mustBlock = () => ["◯", null, null, "◯", "×", null, null, null, null];

describe("opponent", () => {
  it("◯ と × を入れ替える", () => {
    expect(opponent("◯")).toBe("×");
    expect(opponent("×")).toBe("◯");
  });
});

describe("emptyCells", () => {
  it("空きマスの添字を昇順で返す", () => {
    expect(emptyCells(["◯", null, "×", null, null, "◯", null, null, null])).toEqual([1, 3, 4, 6, 7, 8]);
  });

  it("空盤面は 9 マス、満杯は空", () => {
    expect(emptyCells(empty())).toHaveLength(9);
    expect(emptyCells(Array(9).fill("◯"))).toEqual([]);
  });
});

describe("bestMove (hard)", () => {
  it("空盤面では中央を取る", () => {
    expect(bestMove(empty(), "◯", "hard")).toBe(4);
    expect(bestMove(empty(), "×", "hard")).toBe(4);
  });

  it("勝てる手があればリーチを止めるより勝ちを選ぶ", () => {
    // × は 0,1 でリーチ、◯ も 3,4 でリーチ。× は 2 を打てば勝ち
    const board = ["×", "×", null, "◯", "◯", null, null, null, null];
    expect(bestMove(board, "×", "hard")).toBe(2);
  });

  it("相手のリーチを必ず止める", () => {
    const board = mustBlock();
    expect(bestMove(board, "×", "hard")).toBe(6);
  });

  it("相手のリーチを止めない手は負ける(テスト前提の確認)", () => {
    const board = mustBlock();
    for (const index of emptyCells(board)) {
      if (index === 6) continue;
      const after = board.slice();
      after[index] = "×";
      const reply = after.slice();
      reply[6] = "◯";
      expect(judge(reply, "◯")).not.toBeNull();
    }
  });

  it("空きマスが無ければ null", () => {
    expect(bestMove(Array(9).fill("◯"), "×", "hard")).toBeNull();
  });

  it("一手で勝てる盤面では必ずその手を打つ(全ライン)", () => {
    const lines = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8],
      [0, 3, 6], [1, 4, 7], [2, 5, 8],
      [0, 4, 8], [2, 4, 6],
    ];
    for (const line of lines) {
      const board = empty();
      board[line[0]] = "×";
      board[line[1]] = "×";
      // 相手のじゃまが無い状態で、残る1マスを埋められる
      expect(bestMove(board, "×", "hard")).toBe(line[2]);
    }
  });
});

describe("bestMove (easy / normal)", () => {
  it("easy は空きマスからランダムに選ぶ", () => {
    const board = ["◯", null, null, "×", null, null, null, null, null];
    expect(bestMove(board, "×", "easy", () => 0)).toBe(1);
    expect(bestMove(board, "×", "easy", () => 0.99)).toBe(8);
  });

  it("easy はリーチを止めない(弱さの担保)", () => {
    const board = mustBlock();
    expect(bestMove(board, "×", "easy", () => 0)).not.toBe(6);
  });

  it("normal は乱数が閾値未満なら最善手を打つ", () => {
    expect(NORMAL_ACCURACY).toBeGreaterThan(0);
    expect(bestMove(mustBlock(), "×", "normal", () => 0)).toBe(6);
  });

  it("normal は乱数が閾値以上ならランダムに打つ", () => {
    expect(bestMove(mustBlock(), "×", "normal", seq(0.99, 0))).toBe(1);
  });

  it("難易度未指定は最善手(hard と同じ)", () => {
    expect(bestMove(mustBlock(), "×")).toBe(6);
  });
});

describe("bestMove (hard) は負けない", () => {
  // 人間の全ての手順を試し、hard の CPU が負ける系列が1つも無いことを確認する
  function humanCanWinAs(humanMark) {
    const cpuMark = opponent(humanMark);
    const wins = [];

    const walk = (board, path) => {
      for (const index of emptyCells(board)) {
        const afterHuman = board.slice();
        afterHuman[index] = humanMark;
        const nextPath = [...path, index];
        if (judge(afterHuman, humanMark)) {
          wins.push(nextPath.join(","));
          continue;
        }
        if (afterHuman.every(Boolean)) continue; // 引き分け
        const reply = afterHuman.slice();
        const move = bestMove(afterHuman, cpuMark, "hard");
        reply[move] = cpuMark;
        if (judge(reply, cpuMark)) continue; // CPU の勝ちは構わない
        if (reply.every(Boolean)) continue; // 引き分け
        walk(reply, [...nextPath, move]);
      }
    };

    // 先手が CPU の場合は CPU の初手から、人間が先手なら空盤面から始める
    if (humanMark === "◯") {
      walk(empty(), []);
    } else {
      const opening = empty();
      opening[bestMove(opening, cpuMark, "hard")] = cpuMark;
      walk(opening, []);
    }
    return wins;
  }

  it("人間が先手(◯)でも hard には勝てない", () => {
    expect(humanCanWinAs("◯")).toEqual([]);
  });

  it("CPU が先手(◯)でも人間(×)は hard に勝てない", () => {
    expect(humanCanWinAs("×")).toEqual([]);
  });

  it("中央を取る初手でも hard には勝てない", () => {
    const board = empty();
    board[4] = "◯"; // 人間が先手で中央
    const reply = board.slice();
    const move = bestMove(board, "×", "hard");
    reply[move] = "×";
    expect(judge(reply, "◯")).toBeNull();
    // 以降の手を全て試しても人間は勝てない
    const wins = [];
    const walk = (current, path) => {
      for (const index of emptyCells(current)) {
        const after = current.slice();
        after[index] = "◯";
        if (judge(after, "◯")) {
          wins.push([...path, index].join(","));
          continue;
        }
        if (after.every(Boolean)) continue;
        const next = after.slice();
        next[bestMove(after, "×", "hard")] = "×";
        if (judge(next, "×") || next.every(Boolean)) continue;
        walk(next, [...path, index]);
      }
    };
    walk(reply, [move]);
    expect(wins).toEqual([]);
  });
});
