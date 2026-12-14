/**
 * 成績・アンロック状態の永続化（localStorage）
 */

const STORAGE_KEY = 'memory_trainer_number_stats_v1';
export const UNLOCK_SEQUENTIAL_PLAYS = 5;

const DEFAULT_STATS = {
  totalPlays: 0,
  correctCount: 0,
  currentStreak: 0,
  bestStreak: 0,
  sequentialUnlocked: false,
};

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
    const totalPlays = Number.isInteger(parsed.totalPlays) && parsed.totalPlays >= 0 ? parsed.totalPlays : 0;
    const correctCount = Number.isInteger(parsed.correctCount) && parsed.correctCount >= 0 ? parsed.correctCount : 0;
    const currentStreak = Number.isInteger(parsed.currentStreak) && parsed.currentStreak >= 0 ? parsed.currentStreak : 0;
    const bestStreak = Number.isInteger(parsed.bestStreak) && parsed.bestStreak >= 0 ? parsed.bestStreak : 0;
    const sequentialUnlocked = Boolean(parsed.sequentialUnlocked) || totalPlays >= UNLOCK_SEQUENTIAL_PLAYS;

    return {
      totalPlays,
      correctCount,
      currentStreak,
      bestStreak,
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
 * 1プレイ分の結果を記録し、更新後の成績と新規アンロック有無を返す
 * @param {boolean} isCorrect
 * @returns {{ stats: typeof DEFAULT_STATS, newlyUnlocked: boolean }}
 */
export function recordGameResult(isCorrect) {
  const prev = loadStats();
  const totalPlays = prev.totalPlays + 1;
  const correctCount = prev.correctCount + (isCorrect ? 1 : 0);
  const currentStreak = isCorrect ? prev.currentStreak + 1 : 0;
  const bestStreak = Math.max(prev.bestStreak, currentStreak);
  const sequentialUnlocked = prev.sequentialUnlocked || totalPlays >= UNLOCK_SEQUENTIAL_PLAYS;
  const newlyUnlocked = !prev.sequentialUnlocked && sequentialUnlocked;

  const next = {
    totalPlays,
    correctCount,
    currentStreak,
    bestStreak,
    sequentialUnlocked,
  };

  saveStats(next);
  return { stats: next, newlyUnlocked };
}
