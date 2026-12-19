/**
 * 成績・アンロック状態の永続化（localStorage）
 */

const NUMBER_STORAGE_KEY = 'memory_trainer_number_stats_v2';
const FLOWER_STORAGE_KEY = 'memory_trainer_flower_stats_v1';
export const UNLOCK_SEQUENTIAL_NORMAL_PLAYS = 5;

const DEFAULT_NUMBER_STATS = {
  normalPlays: 0,
  normalQuestions: 0,
  normalCorrect: 0,
  endlessPlays: 0,
  endlessBestScore: 0,
  sequentialUnlocked: false,
};

const DEFAULT_FLOWER_STATS = {
  normalPlays: 0,
  normalQuestions: 0,
  normalCorrect: 0,
  endlessPlays: 0,
  endlessBestScore: 0,
  sequencePlays: 0,
  sequenceQuestions: 0,
  sequenceCorrect: 0,
  sequencePerfects: 0,
};

function toNonNegativeInt(value) {
  return Number.isInteger(value) && value >= 0 ? value : 0;
}

function readJson(key) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJson(key, data) {
  try {
    window.localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // プライベートブラウズ等で保存できない場合は無視
  }
}

/**
 * 数字覚えの保存された成績を読み込む
 * @returns {typeof DEFAULT_NUMBER_STATS}
 */
export function loadStats() {
  const parsed = readJson(NUMBER_STORAGE_KEY);
  if (!parsed) {
    return { ...DEFAULT_NUMBER_STATS };
  }
  const normalPlays = toNonNegativeInt(parsed.normalPlays);
  const normalQuestions = toNonNegativeInt(parsed.normalQuestions);
  const normalCorrect = toNonNegativeInt(parsed.normalCorrect);
  const endlessPlays = toNonNegativeInt(parsed.endlessPlays);
  const endlessBestScore = toNonNegativeInt(parsed.endlessBestScore);
  const sequentialUnlocked =
    Boolean(parsed.sequentialUnlocked) || normalPlays >= UNLOCK_SEQUENTIAL_NORMAL_PLAYS;

  return {
    normalPlays,
    normalQuestions,
    normalCorrect,
    endlessPlays,
    endlessBestScore,
    sequentialUnlocked,
  };
}

/**
 * 数字覚え：ノーマルモード1セッション分の結果を記録する
 * @param {number} correctCount
 * @param {number} totalQuestions
 * @returns {{ stats: typeof DEFAULT_NUMBER_STATS, newlyUnlocked: boolean }}
 */
export function recordNormalSession(correctCount, totalQuestions) {
  const prev = loadStats();
  const normalPlays = prev.normalPlays + 1;
  const normalQuestions = prev.normalQuestions + Math.max(0, totalQuestions);
  const normalCorrect = prev.normalCorrect + Math.max(0, correctCount);
  const sequentialUnlocked =
    prev.sequentialUnlocked || normalPlays >= UNLOCK_SEQUENTIAL_NORMAL_PLAYS;
  const newlyUnlocked = !prev.sequentialUnlocked && sequentialUnlocked;

  const next = {
    ...prev,
    normalPlays,
    normalQuestions,
    normalCorrect,
    sequentialUnlocked,
  };

  writeJson(NUMBER_STORAGE_KEY, next);
  return { stats: next, newlyUnlocked };
}

/**
 * 数字覚え：エンドレスモード1セッション分の結果を記録する
 * @param {number} score 正解数
 * @returns {{ stats: typeof DEFAULT_NUMBER_STATS, isNewBest: boolean }}
 */
export function recordEndlessSession(score) {
  const prev = loadStats();
  const safeScore = Math.max(0, score);
  const isNewBest = safeScore > prev.endlessBestScore;

  const next = {
    ...prev,
    endlessPlays: prev.endlessPlays + 1,
    endlessBestScore: Math.max(prev.endlessBestScore, safeScore),
  };

  writeJson(NUMBER_STORAGE_KEY, next);
  return { stats: next, isNewBest };
}

/**
 * 色覚え（花覚え）の保存された成績を読み込む
 * @returns {typeof DEFAULT_FLOWER_STATS}
 */
export function loadFlowerStats() {
  const parsed = readJson(FLOWER_STORAGE_KEY);
  if (!parsed) {
    return { ...DEFAULT_FLOWER_STATS };
  }
  return {
    normalPlays: toNonNegativeInt(parsed.normalPlays),
    normalQuestions: toNonNegativeInt(parsed.normalQuestions),
    normalCorrect: toNonNegativeInt(parsed.normalCorrect),
    endlessPlays: toNonNegativeInt(parsed.endlessPlays),
    endlessBestScore: toNonNegativeInt(parsed.endlessBestScore),
    sequencePlays: toNonNegativeInt(parsed.sequencePlays),
    sequenceQuestions: toNonNegativeInt(parsed.sequenceQuestions),
    sequenceCorrect: toNonNegativeInt(parsed.sequenceCorrect),
    sequencePerfects: toNonNegativeInt(parsed.sequencePerfects),
  };
}

/**
 * 色覚え：1つずつ（ノーマル）1セッション分の結果を記録する
 * @param {number} correctCount
 * @param {number} totalQuestions
 * @returns {typeof DEFAULT_FLOWER_STATS}
 */
export function recordFlowerNormalSession(correctCount, totalQuestions) {
  const prev = loadFlowerStats();
  const next = {
    ...prev,
    normalPlays: prev.normalPlays + 1,
    normalQuestions: prev.normalQuestions + Math.max(0, totalQuestions),
    normalCorrect: prev.normalCorrect + Math.max(0, correctCount),
  };
  writeJson(FLOWER_STORAGE_KEY, next);
  return next;
}

/**
 * 色覚え：1つずつ（エンドレス）1セッション分の結果を記録する
 * @param {number} score
 * @returns {{ stats: typeof DEFAULT_FLOWER_STATS, isNewBest: boolean }}
 */
export function recordFlowerEndlessSession(score) {
  const prev = loadFlowerStats();
  const safeScore = Math.max(0, score);
  const isNewBest = safeScore > prev.endlessBestScore;
  const next = {
    ...prev,
    endlessPlays: prev.endlessPlays + 1,
    endlessBestScore: Math.max(prev.endlessBestScore, safeScore),
  };
  writeJson(FLOWER_STORAGE_KEY, next);
  return { stats: next, isNewBest };
}

/**
 * 色覚え：連続モードの結果を記録する
 * @param {number} correctCount
 * @param {number} totalQuestions
 * @returns {typeof DEFAULT_FLOWER_STATS}
 */
export function recordFlowerSequenceSession(correctCount, totalQuestions) {
  const prev = loadFlowerStats();
  const safeTotal = Math.max(1, totalQuestions);
  const safeCorrect = Math.max(0, Math.min(safeTotal, correctCount));
  const next = {
    ...prev,
    sequencePlays: prev.sequencePlays + 1,
    sequenceQuestions: prev.sequenceQuestions + safeTotal,
    sequenceCorrect: prev.sequenceCorrect + safeCorrect,
    sequencePerfects: prev.sequencePerfects + (safeCorrect === safeTotal ? 1 : 0),
  };
  writeJson(FLOWER_STORAGE_KEY, next);
  return next;
}
