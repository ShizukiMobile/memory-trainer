/**
 * 短期記憶トレーナー - アプリケーション制御
 */

import {
  UNLOCK_SEQUENTIAL_PLAYS,
  loadStats,
  recordGameResult,
} from './storage.js';
import {
  SEQUENTIAL_GAP_MS,
  SEQUENTIAL_STEP_MS,
  evaluateAnswer,
  generateDigits,
  getBatchDisplayDurationMs,
  resolveDigitCount,
} from './numberGame.js';

const state = {
  phase: 'settings', // 'settings' | 'memorize' | 'answer' | 'result'
  settings: {
    lengthMode: 'fixed',
    fixedDigits: 4,
    customMin: 3,
    customMax: 12,
    orderMode: 'forward',
    displayMode: 'batch',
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
    result: document.getElementById('view-result'),
  };

  dom.statPlays = document.getElementById('stat-plays');
  dom.statAccuracy = document.getElementById('stat-accuracy');
  dom.statStreak = document.getElementById('stat-streak');
  dom.statBestStreak = document.getElementById('stat-best-streak');

  dom.settingsForm = document.getElementById('settings-form');
  dom.digitCountGroup = document.getElementById('digit-count-group');
  dom.customRangeGroup = document.getElementById('custom-range-group');
  dom.customMinSelect = document.getElementById('custom-min-digits');
  dom.customMaxSelect = document.getElementById('custom-max-digits');
  dom.sequentialInput = document.getElementById('display-mode-sequential');
  dom.sequentialUnlockNote = document.getElementById('sequential-unlock-note');

  dom.memorizeMeta = document.getElementById('memorize-meta');
  dom.memorizeDisplay = document.getElementById('memorize-display');
  dom.memorizeProgress = document.getElementById('memorize-progress');
  dom.btnCancelMemorize = document.getElementById('btn-cancel-memorize');

  dom.answerMeta = document.getElementById('answer-meta');
  dom.answerInstruction = document.getElementById('answer-instruction');
  dom.answerDisplay = document.getElementById('answer-display');
  dom.answerCounter = document.getElementById('answer-length-counter');
  dom.numpad = document.querySelector('.numpad');
  dom.btnSubmitAnswer = document.getElementById('btn-submit-answer');

  dom.resultBanner = document.getElementById('result-banner');
  dom.resultTitle = document.getElementById('result-title');
  dom.resultSubtitle = document.getElementById('result-subtitle');
  dom.unlockNotice = document.getElementById('unlock-notice');
  dom.resultQuestion = document.getElementById('result-question');
  dom.resultExpectedRow = document.getElementById('result-expected-row');
  dom.resultExpected = document.getElementById('result-expected');
  dom.resultUserAnswer = document.getElementById('result-user-answer');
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

function renderSettingsState() {
  const stats = loadStats();
  dom.statPlays.textContent = String(stats.totalPlays);
  dom.statAccuracy.textContent =
    stats.totalPlays > 0
      ? `${Math.round((stats.correctCount / stats.totalPlays) * 100)}%`
      : '-';
  dom.statStreak.textContent = String(stats.currentStreak);
  dom.statBestStreak.textContent = String(stats.bestStreak);

  // 順次表示のアンロック状態反映
  if (stats.sequentialUnlocked) {
    dom.sequentialInput.disabled = false;
    dom.sequentialUnlockNote.textContent = '解放済み';
  } else {
    dom.sequentialInput.disabled = true;
    const remaining = Math.max(1, UNLOCK_SEQUENTIAL_PLAYS - stats.totalPlays);
    dom.sequentialUnlockNote.textContent = `あと${remaining}回プレイで解放`;
    if (dom.sequentialInput.checked) {
      const batchInput = dom.settingsForm.querySelector('input[name="displayMode"][value="batch"]');
      if (batchInput) {
        batchInput.checked = true;
      }
    }
  }

  updateLengthModeControls();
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
    lengthMode,
    fixedDigits,
    customMin,
    customMax,
    orderMode,
    displayMode,
  };
}

function startRound() {
  clearTimers();
  const digitCount = resolveDigitCount(state.settings.lengthMode, state.settings);
  state.currentDigits = generateDigits(digitCount);
  state.userInput = '';

  const orderLabel = state.settings.orderMode === 'backward' ? '逆唱' : '順唱';
  const displayLabel = state.settings.displayMode === 'sequential' ? '順次表示' : '一括表示';
  dom.memorizeMeta.textContent = `${digitCount}桁・${orderLabel}・${displayLabel}`;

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
  const stepTotalMs = SEQUENTIAL_STEP_MS + SEQUENTIAL_GAP_MS;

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
    void dom.memorizeDisplay.offsetWidth; // アニメーション再トリガー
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

  // 万一タイマーずれが起きないよう、合計時間は stepTotalMs * total
  void stepTotalMs;
}

function enterAnswerPhase() {
  clearTimers();
  const targetLen = state.currentDigits.length;
  const isBackward = state.settings.orderMode === 'backward';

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
  const { stats, newlyUnlocked } = recordGameResult(isCorrect);

  dom.resultBanner.classList.toggle('is-correct', isCorrect);
  dom.resultBanner.classList.toggle('is-wrong', !isCorrect);
  dom.resultTitle.textContent = isCorrect ? '正解！' : '不正解...';
  dom.resultSubtitle.textContent = isCorrect
    ? `現在 ${stats.currentStreak} 連続正解中です`
    : 'もう1回チャレンジしてみましょう';

  dom.unlockNotice.hidden = !newlyUnlocked;
  dom.resultQuestion.textContent = state.currentDigits;
  dom.resultExpectedRow.hidden = state.settings.orderMode === 'forward';
  dom.resultExpected.textContent = expected;
  dom.resultUserAnswer.textContent = state.userInput;

  showView('result');
}

function bindEvents() {
  dom.settingsForm.addEventListener('change', (event) => {
    if (event.target.name === 'lengthMode') {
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
    startRound();
  });

  dom.btnCancelMemorize.addEventListener('click', () => {
    clearTimers();
    renderSettingsState();
    showView('settings');
  });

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

  dom.btnRetry.addEventListener('click', () => {
    startRound();
  });

  dom.btnBackSettings.addEventListener('click', () => {
    renderSettingsState();
    showView('settings');
  });

  document.addEventListener('keydown', (event) => {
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
