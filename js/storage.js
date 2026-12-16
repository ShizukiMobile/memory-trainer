/**
 * 成績・アンロック状態の永続化（localStorage）
 */

const STORAGE_KEY = 'memory_trainer_number_stats_v2';
export const UNLOCK_SEQUENTIAL_NORMAL_PLAYS = 5;

const DEFAULT_STATS = {
  normalPlays: 0,
  normalQuestions: 0,
  normalCorrect: 0,
  endlessPlays: 0,
  endlessBestScore: 0,
  sequentialUnlocked: false,
};

function toNonNegativeInt(value) {
  return Number.isInteger(value) && value >= 0 ? value : 0;
}

/**
 * 保存された成績を読み込む
 * @returns {typeof DEFAULT_STATS}
 */
export function loadStats() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_STATS };
    }
    const parsed = JSON.parse(raw);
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
  } catch {
    return { ...DEFAULT_STATS };
  }
}

/**
 * 成績を保存する
 * @param {typeof DEFAULT_STATS} stats
 */
function saveStats(stats) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // プライベートブラウズ等で保存できない場合は無視
  }
}

/**
 * ノーマルモード1セッション分の結果を記録する
 * @param {number} correctCount
 * @param {number} totalQuestions
 * @returns {{ stats: typeof DEFAULT_STATS, newlyUnlocked: boolean }}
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

  saveStats(next);
  return { stats: next, newlyUnlocked };
}

/**
 * エンドレスモード1セッション分の結果を記録する
 * @param {number} score 正解数
 * @returns {{ stats: typeof DEFAULT_STATS, isNewBest: boolean }}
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

  saveStats(next);
  return { stats: next, isNewBest };
}
