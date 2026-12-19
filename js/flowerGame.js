/**
 * 「色覚え（花覚え）」モードの純粋ロジック
 */

export const FLOWER_COLORS = [
  { id: 'blue', key: '1', label: '青', hex: '#1D6FE8' },
  { id: 'red', key: '2', label: '赤', hex: '#D91E2A' },
  { id: 'pink', key: '3', label: 'ピンク', hex: '#F48FB1' },
  { id: 'yellow', key: '4', label: '黄', hex: '#F5C400' },
  { id: 'white', key: '5', label: '白', hex: '#FFFFFF' },
];

export const FLOWER_COLOR_MAP = Object.fromEntries(
  FLOWER_COLORS.map((color) => [color.id, color])
);

export const FLOWER_MIN_COUNT = 3;
export const FLOWER_MAX_COUNT = 10;
export const FLOWER_NO_REPEAT_MAX = 5;
export const FLOWER_SEQUENCE_QUESTIONS = 2;

export const FLOWER_SINGLE_STEP_MS = 900;
export const FLOWER_SINGLE_GAP_MS = 180;
export const FLOWER_BLOOM_STEP_MS = 650;
export const FLOWER_HOLD_BEFORE_WIND_MS = 750;
export const FLOWER_WIND_DURATION_MS = 1250;

/**
 * 配列を Fisher-Yates 法でシャッフルした新配列を返す
 * @template T
 * @param {readonly T[]} list
 * @returns {T[]}
 */
function shuffled(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * 本数を 3〜10 の範囲に正規化する
 * @param {unknown} value
 * @param {string} duplicateMode
 * @returns {number}
 */
export function resolveFlowerCount(value, duplicateMode) {
  const parsed = Number(value);
  const safe = Number.isInteger(parsed) ? parsed : 4;
  const maxAllowed = duplicateMode === 'no_repeat' ? FLOWER_NO_REPEAT_MAX : FLOWER_MAX_COUNT;
  return Math.min(maxAllowed, Math.max(FLOWER_MIN_COUNT, safe));
}

/**
 * 重複ルールに従って花の色ID配列を生成する
 * @param {number} count
 * @param {'no_repeat' | 'repeat_after_cycle' | 'random'} duplicateMode
 * @returns {string[]}
 */
export function generateFlowerSequence(count, duplicateMode) {
  const ids = FLOWER_COLORS.map((c) => c.id);
  const safeCount = resolveFlowerCount(count, duplicateMode);

  if (duplicateMode === 'no_repeat') {
    return shuffled(ids).slice(0, safeCount);
  }

  if (duplicateMode === 'repeat_after_cycle') {
    const result = [];
    while (result.length < safeCount) {
      const cycle = shuffled(ids);
      const needed = Math.min(cycle.length, safeCount - result.length);
      result.push(...cycle.slice(0, needed));
    }
    return result;
  }

  const result = [];
  for (let i = 0; i < safeCount; i += 1) {
    const idx = Math.floor(Math.random() * ids.length);
    result.push(ids[idx]);
  }
  return result;
}

/**
 * 回答と正解を比較し、正誤と不一致位置配列を返す
 * @param {string[]} userAnswers
 * @param {string[]} expectedSequence
 * @returns {{ isCorrect: boolean, mismatches: boolean[] }}
 */
export function evaluateFlowerAnswer(userAnswers, expectedSequence) {
  const mismatches = expectedSequence.map(
    (expectedId, idx) => userAnswers[idx] !== expectedId
  );
  const isCorrect =
    userAnswers.length === expectedSequence.length &&
    mismatches.every((mismatch) => !mismatch);

  return { isCorrect, mismatches };
}
