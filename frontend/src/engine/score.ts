import { stepReward, type Risk } from "../config";

/** Points due after this step, matching CipherMines.openCell. */
export function expectedScoreAfterStep(prevScore: number, risk: Risk, stepsAfter: number, hit: boolean): number {
  return hit ? 0 : prevScore + stepReward(risk, stepsAfter);
}

export type DecryptAttempt = {
  scoreHandle: string;
  lastHitHandle: string;
  hit: boolean;
  alive: boolean;
  score: number;
};

export type OpenScoreInput = {
  prevScoreHandle: string;
  prevLastHitHandle: string;
  prevScore: number;
  risk: Risk;
  stepsAfter: number;
};

export type OpenScoreEval =
  | { ready: false; reason: "stale-handle" | "stale-score" }
  | { ready: true; hit: boolean; alive: boolean; score: number };

/**
 * A user-decrypt can succeed on Sepolia before the coprocessor has the new score
 * ciphertext, or getHandles can still point at the previous handles. Either way the
 * number we get back may be the *previous* running score. Never treat that as ready.
 */
export function evaluateOpenDecrypt(input: OpenScoreInput, got: DecryptAttempt): OpenScoreEval {
  if (got.scoreHandle === input.prevScoreHandle || got.lastHitHandle === input.prevLastHitHandle) {
    return { ready: false, reason: "stale-handle" };
  }
  if (got.alive !== !got.hit) {
    return { ready: false, reason: "stale-score" };
  }
  const expected = expectedScoreAfterStep(input.prevScore, input.risk, input.stepsAfter, got.hit);
  if (got.score !== expected) {
    return { ready: false, reason: "stale-score" };
  }
  return { ready: true, hit: got.hit, alive: got.alive, score: got.score };
}

export type OpenScoreResolution = {
  hit: boolean;
  alive: boolean;
  score: number;
  usedCumulative: boolean;
  attempts: number;
};

export async function waitForConsistentOpen(opts: {
  input: OpenScoreInput;
  read: () => Promise<DecryptAttempt>;
  sleep: (ms: number) => Promise<void>;
  attempts?: number;
}): Promise<OpenScoreResolution> {
  const max = opts.attempts ?? 8;
  let last: DecryptAttempt | undefined;
  for (let i = 1; i <= max; i++) {
    last = await opts.read();
    const ev = evaluateOpenDecrypt(opts.input, last);
    if (ev.ready) {
      return { hit: ev.hit, alive: ev.alive, score: ev.score, usedCumulative: false, attempts: i };
    }
    if (i < max) await opts.sleep(Math.min(8000, 400 * i));
  }
  if (!last) throw new Error("decrypt produced no result");
  const handlesFresh =
    last.scoreHandle !== opts.input.prevScoreHandle && last.lastHitHandle !== opts.input.prevLastHitHandle;
  // lastHit is the private bit we actually need. Once it is on a new handle and
  // consistent with alive, the running score is a public function of the path.
  if (handlesFresh && last.alive === !last.hit) {
    return {
      hit: last.hit,
      alive: last.alive,
      score: expectedScoreAfterStep(opts.input.prevScore, opts.input.risk, opts.input.stepsAfter, last.hit),
      usedCumulative: true,
      attempts: max,
    };
  }
  throw new Error("Could not decrypt a consistent step outcome. Try again in a moment.");
}

export type ScorePhase = "idle" | "playing" | "dead" | "settling" | "settled";

/** What the running-score tile should show. Never a lagged previous total. */
export function formatRunningScore(phase: ScorePhase, score: number, decrypting: boolean): string {
  if (phase === "idle") return "—";
  if (phase === "dead" || phase === "settling") return "sealed";
  if (decrypting) return "decrypting…";
  return String(score);
}

export function formatCashOutLabel(score: number, decrypting: boolean, steps: number): string {
  if (decrypting) return "Decrypting…";
  if (steps === 0) return "Cash out";
  return `Cash out ${score}`;
}
