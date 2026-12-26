// @ts-check
// Thin async wrapper over canonical `uni-dice.js` for Statgen.
import {evaluateDice} from "./uni-dice.js?v=b2006b253e6b";

/** @typedef {import("../types/uni.js").StatgenRollEntry} StatgenRollEntry */

/**
 * @param {string} formula
 * @param {number} count
 * @param {AbortSignal | null | undefined} [signal]
 * @returns {Promise<StatgenRollEntry[]>}
 */
export async function roll(formula, count, signal) {
  if (signal?.aborted) throw signal.reason || new Error("Aborted");
  const n = Math.max(1, Math.min(1000, Number(count) || 1));
  /** @type {StatgenRollEntry[]} */
  const rolls = Array.from({length: n}, () => {
    const r = evaluateDice(formula);
    return {total: r.total, txt: r.txt};
  });
  return rolls.sort((a, b) => b.total - a.total);
}
