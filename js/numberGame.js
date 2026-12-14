/**
 * 「数字覚え」ゲームの純粋ロジック
 */

export const MIN_DIGITS = 3;
export const MAX_DIGITS = 6;
export const SEQUENTIAL_STEP_MS = 850;
export const SEQUENTIAL_GAP_MS = 150;

/**
 * 進行方式に応じた出題桁数を決定する
 * @param {'fixed' | 'random'} lengthMode
 * @param {number} fixedDigits
 * @returns {number}
 */
export function resolveDigitCount(lengthMode, fixedDigits) {
  if (lengthMode === 'random') {
    return Math.floor(Math.random() * (MAX_DIGITS - MIN_DIGITS + 1)) + MIN_DIGITS;
  }
  const parsed = Number(fixedDigits);
  if (!Number.isInteger(parsed)) {
    return MIN_DIGITS;
  }
  return Math.min(MAX_DIGITS, Math.max(MIN_DIGITS, parsed));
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
