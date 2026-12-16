/**
 * 「数字覚え」ゲームの純粋ロジック
 */

export const MIN_DIGITS = 3;
export const MAX_DIGITS = 12;
export const SEQUENTIAL_STEP_MS = 850;
export const SEQUENTIAL_GAP_MS = 150;
export const ENDLESS_INITIAL_LIVES = 3;
export const NORMAL_QUESTION_COUNTS = [5, 10, 15];
export const DEFAULT_NORMAL_QUESTION_COUNT = 5;

/**
 * ノーマルモードの問題数を正規化する
 * @param {unknown} value
 * @returns {number}
 */
export function resolveNormalQuestionCount(value) {
  const parsed = Number(value);
  return NORMAL_QUESTION_COUNTS.includes(parsed)
    ? parsed
    : DEFAULT_NORMAL_QUESTION_COUNT;
}

const RANDOM_RANGES = {
  random_beginner: [3, 5],
  random_intermediate: [6, 8],
  random_advanced: [9, 12],
  random_all: [MIN_DIGITS, MAX_DIGITS],
};

/**
 * 桁数を MIN_DIGITS〜MAX_DIGITS の範囲に丸める
 * @param {unknown} value
 * @param {number} fallback
 * @returns {number}
 */
export function clampDigits(value, fallback = MIN_DIGITS) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) {
    return fallback;
  }
  return Math.min(MAX_DIGITS, Math.max(MIN_DIGITS, parsed));
}

/**
 * 進行方式に応じた出題桁数の範囲 [min, max] を返す
 * @param {string} lengthMode
 * @param {{ fixedDigits?: number, customMin?: number, customMax?: number }} [options]
 * @returns {[number, number]}
 */
export function getDigitRange(lengthMode, options = {}) {
  if (lengthMode in RANDOM_RANGES) {
    return RANDOM_RANGES[lengthMode];
  }
  if (lengthMode === 'random_custom') {
    const min = clampDigits(options.customMin, MIN_DIGITS);
    const max = clampDigits(options.customMax, MAX_DIGITS);
    return min <= max ? [min, max] : [max, min];
  }
  const fixed = clampDigits(options.fixedDigits, 4);
  return [fixed, fixed];
}

/**
 * 進行方式に応じた出題桁数を決定する
 * @param {string} lengthMode
 * @param {number | { fixedDigits?: number, customMin?: number, customMax?: number }} [optionsOrFixed]
 * @returns {number}
 */
export function resolveDigitCount(lengthMode, optionsOrFixed = {}) {
  const options =
    typeof optionsOrFixed === 'number'
      ? { fixedDigits: optionsOrFixed }
      : optionsOrFixed;
  const [min, max] = getDigitRange(lengthMode, options);
  if (min === max) {
    return min;
  }
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * 指定桁数のランダムな数字列を生成する
 * @param {number} length
 * @returns {string}
 */
export function generateDigits(length) {
  let result = '';
  for (let i = 0; i < length; i += 1) {
    result += String(Math.floor(Math.random() * 10));
  }
  return result;
}

/**
 * 順唱・逆唱に応じた正解文字列を返す
 * @param {string} digits
 * @param {'forward' | 'backward'} orderMode
 * @returns {string}
 */
export function getExpectedAnswer(digits, orderMode) {
  if (orderMode === 'backward') {
    return digits.split('').reverse().join('');
  }
  return digits;
}

/**
 * 回答の正誤を判定する
 * @param {string} userInput
 * @param {string} digits
 * @param {'forward' | 'backward'} orderMode
 * @returns {{ isCorrect: boolean, expected: string }}
 */
export function evaluateAnswer(userInput, digits, orderMode) {
  const expected = getExpectedAnswer(digits, orderMode);
  return {
    isCorrect: userInput === expected,
    expected,
  };
}

/**
 * 一括表示時の表示時間（ミリ秒）を計算する
 * @param {number} length
 * @returns {number}
 */
export function getBatchDisplayDurationMs(length) {
  return 1400 + length * 350;
}
