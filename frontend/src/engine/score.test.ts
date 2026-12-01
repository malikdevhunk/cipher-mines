import assert from "node:assert/strict";
import { test } from "node:test";
import {
  evaluateOpenDecrypt,
  expectedScoreAfterStep,
  formatCashOutLabel,
  formatRunningScore,
  waitForConsistentOpen,
  type DecryptAttempt,
  type OpenScoreInput,
} from "./score.js";

const medium: OpenScoreInput = {
  prevScoreHandle: "0xscore-after-two",
  prevLastHitHandle: "0xhit-two",
  prevScore: 9,
  risk: 1,
  stepsAfter: 3,
};

test("Medium path is 3 + 6 + 9 = 18", () => {
  let score = 0;
  score = expectedScoreAfterStep(score, 1, 1, false);
  assert.equal(score, 3);
  score = expectedScoreAfterStep(score, 1, 2, false);
  assert.equal(score, 9);
  score = expectedScoreAfterStep(score, 1, 3, false);
  assert.equal(score, 18);
});

test("a mine wipes the running score to zero", () => {
  assert.equal(expectedScoreAfterStep(9, 1, 3, true), 0);
});

test("rejects a decrypt that still points at the previous handles", () => {
  const ev = evaluateOpenDecrypt(medium, {
    scoreHandle: "0xscore-after-two",
    lastHitHandle: "0xhit-three",
    hit: false,
    alive: true,
    score: 18,
  });
  assert.deepEqual(ev, { ready: false, reason: "stale-handle" });
});

test("rejects a successful decrypt that returns the previous total (the 9-after-third-cell glitch)", () => {
  const ev = evaluateOpenDecrypt(medium, {
    scoreHandle: "0xscore-after-three",
    lastHitHandle: "0xhit-three",
    hit: false,
    alive: true,
    score: 9,
  });
  assert.deepEqual(ev, { ready: false, reason: "stale-score" });
});

test("accepts the matching cumulative once handles and score are fresh", () => {
  const ev = evaluateOpenDecrypt(medium, {
    scoreHandle: "0xscore-after-three",
    lastHitHandle: "0xhit-three",
    hit: false,
    alive: true,
    score: 18,
  });
  assert.deepEqual(ev, { ready: true, hit: false, alive: true, score: 18 });
});

test("waitForConsistentOpen retries a stale 9 then returns 18", async () => {
  const reads: DecryptAttempt[] = [
    { scoreHandle: "0xscore-after-two", lastHitHandle: "0xhit-two", hit: false, alive: true, score: 9 },
    { scoreHandle: "0xscore-after-three", lastHitHandle: "0xhit-three", hit: false, alive: true, score: 9 },
    { scoreHandle: "0xscore-after-three", lastHitHandle: "0xhit-three", hit: false, alive: true, score: 18 },
  ];
  const resolved = await waitForConsistentOpen({
    input: medium,
    read: async () => {
      const next = reads.shift();
      if (!next) throw new Error("no more reads");
      return next;
    },
    sleep: async () => {},
    attempts: 8,
  });
  assert.equal(resolved.score, 18);
  assert.equal(resolved.usedCumulative, false);
  assert.equal(resolved.attempts, 3);
  assert.equal(reads.length, 0);
});

test("waitForConsistentOpen falls back to the cumulative, never the stale 9", async () => {
  const resolved = await waitForConsistentOpen({
    input: medium,
    read: async () => ({
      scoreHandle: "0xscore-after-three",
      lastHitHandle: "0xhit-three",
      hit: false,
      alive: true,
      score: 9,
    }),
    sleep: async () => {},
    attempts: 3,
  });
  assert.equal(resolved.score, 18);
  assert.equal(resolved.usedCumulative, true);
  assert.equal(resolved.hit, false);
});

test("running score tile shows decrypting… instead of a lagged number", () => {
  assert.equal(formatRunningScore("playing", 9, true), "decrypting…");
  assert.equal(formatRunningScore("playing", 18, false), "18");
  assert.equal(formatRunningScore("settling", 9, false), "sealed");
  assert.equal(formatRunningScore("idle", 0, false), "—");
  assert.equal(formatCashOutLabel(9, true, 3), "Decrypting…");
  assert.equal(formatCashOutLabel(18, false, 3), "Cash out 18");
});
