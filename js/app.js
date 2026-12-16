/**
 * 短期記憶トレーナー - アプリケーション制御
 */

import {
  UNLOCK_SEQUENTIAL_NORMAL_PLAYS,
  loadStats,
  recordEndlessSession,
  recordNormalSession,
} from './storage.js';
import {
  ENDLESS_INITIAL_LIVES,
  SEQUENTIAL_GAP_MS,
  SEQUENTIAL_STEP_MS,
  evaluateAnswer,
  generateDigits,
  getBatchDisplayDurationMs,
  resolveDigitCount,
  resolveNormalQuestionCount,
} from './numberGame.js';

const state = {
  phase: 'settings', // 'settings' | 'memorize' | 'answer' | 'roundResult' | 'sessionResult'
  settings: {
    playMode: 'normal',
    questionCount: 5,
    lengthMode: 'fixed',
    fixedDigits: 4,
    customMin: 3,
    customMax: 12,
    orderMode: 'forward',
    displayMode: 'batch',
  },
  session: {
    questionNumber: 0,
    totalQuestions: 5,
    correctCount: 0,
    lives: ENDLESS_INITIAL_LIVES,
  },
  currentDigits: '',
  userInput: '',
  timerIds: [],
  rafId: null,
};

const dom = {};

function cacheDom() {
  dom.views = {
    settings: document.getElementById('view-settings'),
    memorize: document.getElementById('view-memorize'),
    answer: document.getElementById('view-answer'),
    roundResult: document.getElementById('view-round-result'),
    sessionResult: document.getElementById('view-session-result'),
  };

  dom.statNormalPlays = document.getElementById('stat-normal-plays');
  dom.statNormalAccuracy = document.getElementById('stat-normal-accuracy');
  dom.statEndlessPlays = document.getElementById('stat-endless-plays');
  dom.statEndlessBest = document.getElementById('stat-endless-best');

  dom.settingsForm = document.getElementById('settings-form');
  dom.normalCountGroup = document.getElementById('normal-count-group');
  dom.digitCountGroup = document.getElementById('digit-count-group');
  dom.customRangeGroup = document.getElementById('custom-range-group');
  dom.customMinSelect = document.getElementById('custom-min-digits');
  dom.customMaxSelect = document.getElementById('custom-max-digits');
  dom.sequentialInput = document.getElementById('display-mode-sequential');
  dom.sequentialUnlockNote = document.getElementById('sequential-unlock-note');

  dom.memorizeSessionStatus = document.getElementById('memorize-session-status');
  dom.memorizeLivesStatus = document.getElementById('memorize-lives-status');
  dom.memorizeMeta = document.getElementById('memorize-meta');
  dom.memorizeDisplay = document.getElementById('memorize-display');
  dom.memorizeProgress = document.getElementById('memorize-progress');
  dom.btnCancelMemorize = document.getElementById('btn-cancel-memorize');

  dom.answerSessionStatus = document.getElementById('answer-session-status');
  dom.answerLivesStatus = document.getElementById('answer-lives-status');
  dom.answerMeta = document.getElementById('answer-meta');
  dom.answerInstruction = document.getElementById('answer-instruction');
  dom.answerDisplay = document.getElementById('answer-display');
  dom.answerCounter = document.getElementById('answer-length-counter');
  dom.numpad = document.querySelector('.numpad');
  dom.btnSubmitAnswer = document.getElementById('btn-submit-answer');

  dom.roundSessionStatus = document.getElementById('round-session-status');
  dom.roundLivesStatus = document.getElementById('round-lives-status');
  dom.roundResultBanner = document.getElementById('round-result-banner');
  dom.roundResultTitle = document.getElementById('round-result-title');
  dom.roundResultSubtitle = document.getElementById('round-result-subtitle');
  dom.roundQuestion = document.getElementById('round-question');
  dom.roundExpectedRow = document.getElementById('round-expected-row');
  dom.roundExpected = document.getElementById('round-expected');
  dom.roundUserAnswer = document.getElementById('round-user-answer');
  dom.btnNextRound = document.getElementById('btn-next-round');
  dom.btnAbortSession = document.getElementById('btn-abort-session');

  dom.sessionResultTitle = document.getElementById('session-result-title');
  dom.sessionResultSubtitle = document.getElementById('session-result-subtitle');
  dom.unlockNotice = document.getElementById('unlock-notice');
  dom.newBestNotice = document.getElementById('new-best-notice');
  dom.sessionStat1Label = document.getElementById('session-stat1-label');
  dom.sessionStat1Value = document.getElementById('session-stat1-value');
  dom.sessionStat2Label = document.getElementById('session-stat2-label');
  dom.sessionStat2Value = document.getElementById('session-stat2-value');
  dom.sessionStat3Label = document.getElementById('session-stat3-label');
  dom.sessionStat3Value = document.getElementById('session-stat3-value');
  dom.btnRetry = document.getElementById('btn-retry');
  dom.btnBackSettings = document.getElementById('btn-back-settings');
}

function clearTimers() {
  for (const id of state.timerIds) {
    window.clearTimeout(id);
  }
  state.timerIds = [];
  if (state.rafId !== null) {
    window.cancelAnimationFrame(state.rafId);
    state.rafId = null;
  }
}

function scheduleTimer(callback, delayMs) {
  const id = window.setTimeout(callback, delayMs);
  state.timerIds.push(id);
  return id;
}

function showView(phase) {
  state.phase = phase;
  for (const [key, el] of Object.entries(dom.views)) {
    el.hidden = key !== phase;
  }
}

function formatLives(lives) {
  const filled = '♥'.repeat(Math.max(0, lives));
  const empty = '♡'.repeat(Math.max(0, ENDLESS_INITIAL_LIVES - lives));
  return `ライフ ${filled}${empty}`;
}

function updateSessionStatusElements(sessionEl, livesEl) {
  const isEndless = state.settings.playMode === 'endless';
  if (isEndless) {
    sessionEl.textContent = `第 ${state.session.questionNumber} 問（正解 ${state.session.correctCount}）`;
    livesEl.textContent = formatLives(state.session.lives);
    livesEl.hidden = false;
  } else {
    sessionEl.textContent = `第 ${state.session.questionNumber} / ${state.session.totalQuestions} 問`;
    livesEl.hidden = true;
  }
}

function renderSettingsState() {
  const stats = loadStats();
  dom.statNormalPlays.textContent = String(stats.normalPlays);
  dom.statNormalAccuracy.textContent =
    stats.normalQuestions > 0
      ? `${Math.round((stats.normalCorrect / stats.normalQuestions) * 100)}%`
      : '-';
  dom.statEndlessPlays.textContent = String(stats.endlessPlays);
  dom.statEndlessBest.textContent = `${stats.endlessBestScore}問`;

  if (stats.sequentialUnlocked) {
    dom.sequentialInput.disabled = false;
    dom.sequentialUnlockNote.textContent = '解放済み';
  } else {
    dom.sequentialInput.disabled = true;
    const remaining = Math.max(1, UNLOCK_SEQUENTIAL_NORMAL_PLAYS - stats.normalPlays);
    dom.sequentialUnlockNote.textContent = `ノーマルあと${remaining}回で解放`;
    if (dom.sequentialInput.checked) {
      const batchInput = dom.settingsForm.querySelector('input[name="displayMode"][value="batch"]');
      if (batchInput) {
        batchInput.checked = true;
      }
    }
  }

  updatePlayModeControls();
  updateLengthModeControls();
}

function updatePlayModeControls() {
  const selectedPlayMode = dom.settingsForm.querySelector('input[name="playMode"]:checked')?.value;
  const isNormal = selectedPlayMode !== 'endless';
  dom.normalCountGroup.hidden = !isNormal;
  for (const input of dom.normalCountGroup.querySelectorAll('input')) {
    input.disabled = !isNormal;
  }
}

function updateLengthModeControls() {
  const selectedMode = dom.settingsForm.querySelector('input[name="lengthMode"]:checked')?.value;
  const isFixed = selectedMode === 'fixed';
  const isCustom = selectedMode === 'random_custom';

  dom.digitCountGroup.hidden = !isFixed;
  for (const input of dom.digitCountGroup.querySelectorAll('input')) {
    input.disabled = !isFixed;
  }

  dom.customRangeGroup.hidden = !isCustom;
  dom.customMinSelect.disabled = !isCustom;
  dom.customMaxSelect.disabled = !isCustom;
}

function syncCustomRange(changedField) {
  const minVal = Number(dom.customMinSelect.value);
  const maxVal = Number(dom.customMaxSelect.value);
  if (changedField === 'min' && minVal > maxVal) {
    dom.customMaxSelect.value = String(minVal);
  } else if (changedField === 'max' && maxVal < minVal) {
    dom.customMinSelect.value = String(maxVal);
  }
}

function readSettingsFromForm() {
  const formData = new FormData(dom.settingsForm);
  const stats = loadStats();
  const playMode = formData.get('playMode') === 'endless' ? 'endless' : 'normal';
  const questionCount = resolveNormalQuestionCount(formData.get('questionCount'));
  const lengthMode = String(formData.get('lengthMode') || 'fixed');
  const fixedDigits = Number(formData.get('fixedDigits') || 4);
  const customMin = Number(dom.customMinSelect.value || 3);
  const customMax = Number(dom.customMaxSelect.value || 12);
  const orderMode = formData.get('orderMode') === 'backward' ? 'backward' : 'forward';
  let displayMode = formData.get('displayMode') === 'sequential' ? 'sequential' : 'batch';

  if (displayMode === 'sequential' && !stats.sequentialUnlocked) {
    displayMode = 'batch';
  }

  state.settings = {
    playMode,
    questionCount,
    lengthMode,
    fixedDigits,
    customMin,
    customMax,
    orderMode,
    displayMode,
  };
}

function startSession() {
  state.session = {
    questionNumber: 0,
    totalQuestions: state.settings.questionCount,
    correctCount: 0,
    lives: ENDLESS_INITIAL_LIVES,
  };
  startNextRound();
}

function startNextRound() {
  clearTimers();
  state.session.questionNumber += 1;
  const digitCount = resolveDigitCount(state.settings.lengthMode, state.settings);
  state.currentDigits = generateDigits(digitCount);
  state.userInput = '';

  const orderLabel = state.settings.orderMode === 'backward' ? '逆唱' : '順唱';
  const displayLabel = state.settings.displayMode === 'sequential' ? '順次表示' : '一括表示';
  dom.memorizeMeta.textContent = `${digitCount}桁・${orderLabel}・${displayLabel}`;
  updateSessionStatusElements(dom.memorizeSessionStatus, dom.memorizeLivesStatus);

  showView('memorize');

  if (state.settings.displayMode === 'sequential') {
    runSequentialDisplay(state.currentDigits);
  } else {
    runBatchDisplay(state.currentDigits);
  }
}

function runBatchDisplay(digits) {
  const durationMs = getBatchDisplayDurationMs(digits.length);
  dom.memorizeDisplay.classList.remove('is-flash');
  dom.memorizeDisplay.textContent = digits;
  dom.memorizeProgress.style.transform = 'scaleX(1)';

  const startTime = performance.now();
  const updateProgress = (now) => {
    if (state.phase !== 'memorize') {
      return;
    }
    const elapsed = now - startTime;
    const ratio = Math.max(0, 1 - elapsed / durationMs);
    dom.memorizeProgress.style.transform = `scaleX(${ratio})`;
    if (elapsed < durationMs) {
      state.rafId = window.requestAnimationFrame(updateProgress);
    }
  };
  state.rafId = window.requestAnimationFrame(updateProgress);

  scheduleTimer(() => {
    enterAnswerPhase();
  }, durationMs);
}

function runSequentialDisplay(digits) {
  const total = digits.length;

  const showStep = (index) => {
    if (state.phase !== 'memorize') {
      return;
    }
    if (index >= total) {
      enterAnswerPhase();
      return;
    }

    dom.memorizeDisplay.textContent = digits[index];
    dom.memorizeDisplay.classList.remove('is-flash');
    void dom.memorizeDisplay.offsetWidth;
    dom.memorizeDisplay.classList.add('is-flash');
    dom.memorizeProgress.style.transform = `scaleX(${(index + 1) / total})`;

    scheduleTimer(() => {
      if (state.phase !== 'memorize') {
        return;
      }
      dom.memorizeDisplay.textContent = '';
      scheduleTimer(() => showStep(index + 1), SEQUENTIAL_GAP_MS);
    }, SEQUENTIAL_STEP_MS);
  };

  dom.memorizeProgress.style.transform = 'scaleX(0)';
  showStep(0);
}

function enterAnswerPhase() {
  clearTimers();
  const targetLen = state.currentDigits.length;
  const isBackward = state.settings.orderMode === 'backward';

  updateSessionStatusElements(dom.answerSessionStatus, dom.answerLivesStatus);
  dom.answerMeta.textContent = `${targetLen}桁・${isBackward ? '逆唱' : '順唱'}`;
  dom.answerInstruction.textContent = isBackward
    ? '表示された数字を【後ろから逆順】で入力してください'
    : '表示された数字を【そのままの順番】で入力してください';
  dom.answerInstruction.classList.toggle('is-backward', isBackward);

  renderAnswerInput();
  showView('answer');
}

function renderAnswerInput() {
  const targetLen = state.currentDigits.length;
  const len = state.userInput.length;

  if (len === 0) {
    dom.answerDisplay.textContent = '数字を入力してください';
    dom.answerDisplay.classList.add('is-empty');
  } else {
    dom.answerDisplay.textContent = state.userInput;
    dom.answerDisplay.classList.remove('is-empty');
  }

  dom.answerCounter.textContent = `${len} / ${targetLen} 桁`;
  dom.btnSubmitAnswer.disabled = len !== targetLen;
}

function appendDigit(digit) {
  if (state.phase !== 'answer') {
    return;
  }
  if (state.userInput.length >= state.currentDigits.length) {
    return;
  }
  state.userInput += digit;
  renderAnswerInput();
}

function backspaceDigit() {
  if (state.phase !== 'answer' || state.userInput.length === 0) {
    return;
  }
  state.userInput = state.userInput.slice(0, -1);
  renderAnswerInput();
}

function clearInput() {
  if (state.phase !== 'answer' || state.userInput.length === 0) {
    return;
  }
  state.userInput = '';
  renderAnswerInput();
}

function isSessionFinished() {
  if (state.settings.playMode === 'endless') {
    return state.session.lives <= 0;
  }
  return state.session.questionNumber >= state.session.totalQuestions;
}

function submitAnswer() {
  if (state.phase !== 'answer') {
    return;
  }
  if (state.userInput.length !== state.currentDigits.length) {
    return;
  }

  const { isCorrect, expected } = evaluateAnswer(
    state.userInput,
    state.currentDigits,
    state.settings.orderMode
  );

  if (isCorrect) {
    state.session.correctCount += 1;
  } else if (state.settings.playMode === 'endless') {
    state.session.lives = Math.max(0, state.session.lives - 1);
  }

  updateSessionStatusElements(dom.roundSessionStatus, dom.roundLivesStatus);
  dom.roundResultBanner.classList.toggle('is-correct', isCorrect);
  dom.roundResultBanner.classList.toggle('is-wrong', !isCorrect);
  dom.roundResultTitle.textContent = isCorrect ? '正解！' : '不正解...';

  const finished = isSessionFinished();
  if (state.settings.playMode === 'endless') {
    dom.roundResultSubtitle.textContent = finished
      ? 'ライフが 0 になりました'
      : `現在の正解数: ${state.session.correctCount} 問`;
  } else {
    dom.roundResultSubtitle.textContent = `現在の正解数: ${state.session.correctCount} / ${state.session.questionNumber} 問`;
  }

  dom.roundQuestion.textContent = state.currentDigits;
  dom.roundExpectedRow.hidden = state.settings.orderMode === 'forward';
  dom.roundExpected.textContent = expected;
  dom.roundUserAnswer.textContent = state.userInput;
  dom.btnNextRound.textContent = finished ? '最終結果を見る' : '次の問題へ';

  showView('roundResult');
}

function finishSession() {
  dom.unlockNotice.hidden = true;
  dom.newBestNotice.hidden = true;

  if (state.settings.playMode === 'endless') {
    const score = state.session.correctCount;
    const totalAnswered = state.session.questionNumber;
    const { stats, isNewBest } = recordEndlessSession(score);

    dom.sessionResultTitle.textContent = 'エンドレス終了';
    dom.sessionResultSubtitle.textContent = `${totalAnswered} 問中 ${score} 問正解しました`;
    dom.newBestNotice.hidden = !isNewBest;

    dom.sessionStat1Label.textContent = '今回の正解数';
    dom.sessionStat1Value.textContent = `${score} 問`;
    dom.sessionStat2Label.textContent = '自己ベスト';
    dom.sessionStat2Value.textContent = `${stats.endlessBestScore} 問`;
    dom.sessionStat3Label.textContent = 'エンドレス挑戦回数';
    dom.sessionStat3Value.textContent = `${stats.endlessPlays} 回`;
  } else {
    const total = state.session.totalQuestions;
    const correct = state.session.correctCount;
    const accuracy = Math.round((correct / total) * 100);
    const { stats, newlyUnlocked } = recordNormalSession(correct, total);

    dom.sessionResultTitle.textContent = 'ノーマルモード完了！';
    dom.sessionResultSubtitle.textContent = `${total} 問のトレーニングお疲れさまでした`;
    dom.unlockNotice.hidden = !newlyUnlocked;

    dom.sessionStat1Label.textContent = '今回の正解数';
    dom.sessionStat1Value.textContent = `${correct} / ${total} 問`;
    dom.sessionStat2Label.textContent = '今回の正答率';
    dom.sessionStat2Value.textContent = `${accuracy}%`;
    dom.sessionStat3Label.textContent = 'ノーマル累計プレイ';
    dom.sessionStat3Value.textContent = `${stats.normalPlays} 回`;
  }

  showView('sessionResult');
}

function abortToSettings() {
  clearTimers();
  renderSettingsState();
  showView('settings');
}

function bindEvents() {
  dom.settingsForm.addEventListener('change', (event) => {
    if (event.target.name === 'playMode') {
      updatePlayModeControls();
    } else if (event.target.name === 'lengthMode') {
      updateLengthModeControls();
    } else if (event.target === dom.customMinSelect) {
      syncCustomRange('min');
    } else if (event.target === dom.customMaxSelect) {
      syncCustomRange('max');
    }
  });

  dom.settingsForm.addEventListener('submit', (event) => {
    event.preventDefault();
    readSettingsFromForm();
    startSession();
  });

  dom.btnCancelMemorize.addEventListener('click', abortToSettings);
  dom.btnAbortSession.addEventListener('click', abortToSettings);

  dom.numpad.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) {
      return;
    }
    const { key, action } = button.dataset;
    if (key !== undefined) {
      appendDigit(key);
    } else if (action === 'backspace') {
      backspaceDigit();
    } else if (action === 'clear') {
      clearInput();
    }
  });

  dom.btnSubmitAnswer.addEventListener('click', submitAnswer);

  dom.btnNextRound.addEventListener('click', () => {
    if (isSessionFinished()) {
      finishSession();
    } else {
      startNextRound();
    }
  });

  dom.btnRetry.addEventListener('click', () => {
    startSession();
  });

  dom.btnBackSettings.addEventListener('click', abortToSettings);

  document.addEventListener('keydown', (event) => {
    if (state.phase === 'roundResult' && event.key === 'Enter') {
      event.preventDefault();
      dom.btnNextRound.click();
      return;
    }
    if (state.phase !== 'answer') {
      return;
    }
    if (event.key >= '0' && event.key <= '9') {
      event.preventDefault();
      appendDigit(event.key);
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      backspaceDigit();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      clearInput();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      submitAnswer();
    }
  });
}

function initApp() {
  cacheDom();
  bindEvents();
  renderSettingsState();
  showView('settings');
}

document.addEventListener('DOMContentLoaded', initApp);
