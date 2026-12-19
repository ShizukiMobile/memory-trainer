/**
 * 短期記憶トレーナー - アプリケーション制御
 */

import {
  UNLOCK_SEQUENTIAL_NORMAL_PLAYS,
  loadFlowerStats,
  loadStats,
  recordEndlessSession,
  recordFlowerEndlessSession,
  recordFlowerNormalSession,
  recordFlowerSequenceSession,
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
import {
  FLOWER_BLOOM_STEP_MS,
  FLOWER_COLORS,
  FLOWER_HOLD_BEFORE_WIND_MS,
  FLOWER_NO_REPEAT_MAX,
  FLOWER_SINGLE_GAP_MS,
  FLOWER_SINGLE_STEP_MS,
  FLOWER_WIND_DURATION_MS,
  evaluateFlowerAnswer,
  generateFlowerSequence,
  resolveFlowerCount,
} from './flowerGame.js';
import {
  createFlowerChipRow,
  createFlowerSvg,
  playWindScatterAnimation,
} from './flowerView.js';

const state = {
  appMode: 'number', // 'number' | 'flower'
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
  flowerPhase: 'settings', // 'settings' | 'memorize' | 'wind' | 'answer' | 'roundResult' | 'sessionResult'
  flowerSettings: {
    style: 'single',
    playMode: 'normal',
    questionCount: 5,
    duplicateMode: 'repeat_after_cycle',
    flowerCount: 4,
  },
  flowerSession: {
    questionNumber: 0,
    totalQuestions: 5,
    correctCount: 0,
    lives: ENDLESS_INITIAL_LIVES,
    history: [],
  },
  currentFlowerSequence: [],
  flowerUserAnswers: [],
  cancelWindFn: null,
  timerIds: [],
  rafId: null,
};

const dom = {};

function cacheDom() {
  dom.modeTabs = document.querySelectorAll('.mode-tab');
  dom.numberModeRoot = document.getElementById('number-mode-root');
  dom.flowerModeRoot = document.getElementById('flower-mode-root');

  // 数字覚え DOM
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

  // 色覚え DOM
  dom.flowerViews = {
    settings: document.getElementById('flower-view-settings'),
    play: document.getElementById('flower-view-play'),
    roundResult: document.getElementById('flower-view-round-result'),
    sessionResult: document.getElementById('flower-view-session-result'),
  };

  dom.flowerStatNormalPlays = document.getElementById('flower-stat-normal-plays');
  dom.flowerStatNormalAccuracy = document.getElementById('flower-stat-normal-accuracy');
  dom.flowerStatEndlessPlays = document.getElementById('flower-stat-endless-plays');
  dom.flowerStatEndlessBest = document.getElementById('flower-stat-endless-best');
  dom.flowerStatSequencePlays = document.getElementById('flower-stat-sequence-plays');
  dom.flowerStatSequenceAccuracy = document.getElementById('flower-stat-sequence-accuracy');
  dom.flowerStatSequencePerfects = document.getElementById('flower-stat-sequence-perfects');

  dom.flowerSettingsForm = document.getElementById('flower-settings-form');
  dom.flowerPlayModeGroup = document.getElementById('flower-play-mode-group');
  dom.flowerNormalCountGroup = document.getElementById('flower-normal-count-group');
  dom.flowerCountGrid = document.getElementById('flower-count-grid');
  dom.flowerDuplicateNote = document.getElementById('flower-duplicate-note');

  dom.flowerSessionStatus = document.getElementById('flower-session-status');
  dom.flowerLivesStatus = document.getElementById('flower-lives-status');
  dom.flowerPhaseMeta = document.getElementById('flower-phase-meta');
  dom.flowerPhaseInstruction = document.getElementById('flower-phase-instruction');
  dom.flowerMeadowStage = document.getElementById('flower-meadow-stage');
  dom.flowerSlots = document.getElementById('flower-slots');
  dom.flowerAnswerPanel = document.getElementById('flower-answer-panel');
  dom.flowerSelectedHistory = document.getElementById('flower-selected-history');
  dom.flowerAnswerCounter = document.getElementById('flower-answer-counter');
  dom.flowerColorButtons = document.getElementById('flower-color-buttons');
  dom.btnFlowerClear = document.getElementById('btn-flower-clear');
  dom.btnFlowerBackspace = document.getElementById('btn-flower-backspace');
  dom.btnFlowerSubmit = document.getElementById('btn-flower-submit');
  dom.btnFlowerAbort = document.getElementById('btn-flower-abort');

  dom.flowerRoundSessionStatus = document.getElementById('flower-round-session-status');
  dom.flowerRoundLivesStatus = document.getElementById('flower-round-lives-status');
  dom.flowerRoundBanner = document.getElementById('flower-round-banner');
  dom.flowerRoundTitle = document.getElementById('flower-round-title');
  dom.flowerRoundSubtitle = document.getElementById('flower-round-subtitle');
  dom.flowerRoundExpected = document.getElementById('flower-round-expected');
  dom.flowerRoundActual = document.getElementById('flower-round-actual');
  dom.btnFlowerNextRound = document.getElementById('btn-flower-next-round');
  dom.btnFlowerRoundAbort = document.getElementById('btn-flower-round-abort');

  dom.flowerSessionBanner = document.getElementById('flower-session-banner');
  dom.flowerSessionTitle = document.getElementById('flower-session-title');
  dom.flowerSessionSubtitle = document.getElementById('flower-session-subtitle');
  dom.flowerNewBestNotice = document.getElementById('flower-new-best-notice');
  dom.flowerSessionStatsList = document.getElementById('flower-session-stats-list');
  dom.flowerStat1Label = document.getElementById('flower-stat1-label');
  dom.flowerStat1Value = document.getElementById('flower-stat1-value');
  dom.flowerStat2Label = document.getElementById('flower-stat2-label');
  dom.flowerStat2Value = document.getElementById('flower-stat2-value');
  dom.flowerStat3Label = document.getElementById('flower-stat3-label');
  dom.flowerStat3Value = document.getElementById('flower-stat3-value');
  dom.flowerSequenceComparison = document.getElementById('flower-sequence-comparison');
  dom.btnFlowerRetry = document.getElementById('btn-flower-retry');
  dom.btnFlowerBackSettings = document.getElementById('btn-flower-back-settings');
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
  if (state.cancelWindFn) {
    state.cancelWindFn();
    state.cancelWindFn = null;
  }
}

function scheduleTimer(callback, delayMs) {
  const id = window.setTimeout(callback, delayMs);
  state.timerIds.push(id);
  return id;
}

function formatLives(lives) {
  const filled = '♥'.repeat(Math.max(0, lives));
  const empty = '♡'.repeat(Math.max(0, ENDLESS_INITIAL_LIVES - lives));
  return `ライフ ${filled}${empty}`;
}

function switchAppMode(mode) {
  clearTimers();
  state.appMode = mode === 'flower' ? 'flower' : 'number';
  const isFlower = state.appMode === 'flower';

  for (const tab of dom.modeTabs) {
    const active = tab.dataset.mode === state.appMode;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
  }

  dom.numberModeRoot.hidden = isFlower;
  dom.flowerModeRoot.hidden = !isFlower;

  if (isFlower) {
    renderFlowerSettingsState();
    showFlowerView('settings');
  } else {
    document.body.classList.remove('is-flower-play');
    renderSettingsState();
    showView('settings');
  }
}

/* =========================================================
 * 数字覚えモード
 * ========================================================= */

function showView(phase) {
  state.phase = phase;
  for (const [key, el] of Object.entries(dom.views)) {
    el.hidden = key !== phase;
  }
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
    if (state.appMode !== 'number' || state.phase !== 'memorize') {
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
    if (state.appMode !== 'number' || state.phase !== 'memorize') {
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
      if (state.appMode !== 'number' || state.phase !== 'memorize') {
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
  if (state.phase !== 'answer' || state.userInput.length >= state.currentDigits.length) {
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
  if (state.phase !== 'answer' || state.userInput.length !== state.currentDigits.length) {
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

/* =========================================================
 * 色覚え（花覚え）モード
 * ========================================================= */

function initFlowerColorButtons() {
  dom.flowerColorButtons.innerHTML = '';
  for (const color of FLOWER_COLORS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'flower-color-btn';
    btn.dataset.colorId = color.id;
    btn.disabled = true;

    const keySpan = document.createElement('span');
    keySpan.className = 'flower-btn-key';
    keySpan.textContent = color.key;
    btn.appendChild(keySpan);

    const svg = createFlowerSvg(color.id, { showStem: false, className: 'flower-btn-svg' });
    btn.appendChild(svg);

    const labelSpan = document.createElement('span');
    labelSpan.className = 'flower-btn-label';
    labelSpan.textContent = color.label;
    btn.appendChild(labelSpan);

    dom.flowerColorButtons.appendChild(btn);
  }
}

function showFlowerView(viewKey) {
  for (const [key, el] of Object.entries(dom.flowerViews)) {
    el.hidden = key !== viewKey;
  }
  const isWidePlay = state.appMode === 'flower' && viewKey === 'play';
  document.body.classList.toggle('is-flower-play', isWidePlay);
}

function renderFlowerSettingsState() {
  const stats = loadFlowerStats();
  dom.flowerStatNormalPlays.textContent = String(stats.normalPlays);
  dom.flowerStatNormalAccuracy.textContent =
    stats.normalQuestions > 0
      ? `${Math.round((stats.normalCorrect / stats.normalQuestions) * 100)}%`
      : '-';
  dom.flowerStatEndlessPlays.textContent = String(stats.endlessPlays);
  dom.flowerStatEndlessBest.textContent = `${stats.endlessBestScore}問`;
  dom.flowerStatSequencePlays.textContent = String(stats.sequencePlays);
  dom.flowerStatSequenceAccuracy.textContent =
    stats.sequenceQuestions > 0
      ? `${Math.round((stats.sequenceCorrect / stats.sequenceQuestions) * 100)}%`
      : '-';
  dom.flowerStatSequencePerfects.textContent = `${stats.sequencePerfects}回`;

  updateFlowerSettingsControls();
}

function updateFlowerSettingsControls() {
  const style = dom.flowerSettingsForm.querySelector('input[name="flowerStyle"]:checked')?.value;
  const playMode = dom.flowerSettingsForm.querySelector('input[name="flowerPlayMode"]:checked')?.value;
  const duplicate = dom.flowerSettingsForm.querySelector('input[name="flowerDuplicate"]:checked')?.value;

  const isSingle = style !== 'sequence';
  dom.flowerPlayModeGroup.hidden = !isSingle;
  for (const input of dom.flowerPlayModeGroup.querySelectorAll('input')) {
    input.disabled = !isSingle;
  }

  const showQuestionCount = !isSingle || playMode !== 'endless';
  dom.flowerNormalCountGroup.hidden = !showQuestionCount;
  for (const input of dom.flowerNormalCountGroup.querySelectorAll('input')) {
    input.disabled = !showQuestionCount;
  }

  const isNoRepeat = duplicate === 'no_repeat';
  dom.flowerDuplicateNote.hidden = !isNoRepeat;
  let checkedCount = Number(
    dom.flowerSettingsForm.querySelector('input[name="flowerCount"]:checked')?.value || 4
  );

  for (const input of dom.flowerCountGrid.querySelectorAll('input')) {
    const val = Number(input.value);
    const shouldDisable = isNoRepeat && val > FLOWER_NO_REPEAT_MAX;
    input.disabled = shouldDisable;
  }

  if (isNoRepeat && checkedCount > FLOWER_NO_REPEAT_MAX) {
    const fallbackInput = dom.flowerCountGrid.querySelector(
      `input[value="${FLOWER_NO_REPEAT_MAX}"]`
    );
    if (fallbackInput) {
      fallbackInput.checked = true;
    }
  }
}

function readFlowerSettingsFromForm() {
  const formData = new FormData(dom.flowerSettingsForm);
  const style = formData.get('flowerStyle') === 'sequence' ? 'sequence' : 'single';
  const playMode = formData.get('flowerPlayMode') === 'endless' ? 'endless' : 'normal';
  const questionCount = resolveNormalQuestionCount(formData.get('flowerQuestionCount'));
  const rawDup = String(formData.get('flowerDuplicate') || 'repeat_after_cycle');
  const duplicateMode =
    rawDup === 'no_repeat' || rawDup === 'random' ? rawDup : 'repeat_after_cycle';
  const flowerCount = resolveFlowerCount(formData.get('flowerCount'), duplicateMode);

  state.flowerSettings = {
    style,
    playMode,
    questionCount,
    duplicateMode,
    flowerCount,
  };
}

function updateFlowerStatusElements(sessionEl, livesEl) {
  const isSequence = state.flowerSettings.style === 'sequence';
  const isEndless = !isSequence && state.flowerSettings.playMode === 'endless';

  if (isEndless) {
    sessionEl.textContent = `第 ${state.flowerSession.questionNumber} 問（正解 ${state.flowerSession.correctCount}）`;
    livesEl.textContent = formatLives(state.flowerSession.lives);
    livesEl.hidden = false;
  } else {
    sessionEl.textContent = `第 ${state.flowerSession.questionNumber} / ${state.flowerSession.totalQuestions} 問`;
    livesEl.hidden = true;
  }
}

function setFlowerAnswerPanelActive(isActive) {
  dom.flowerAnswerPanel.classList.toggle('is-locked', !isActive);
  for (const btn of dom.flowerColorButtons.querySelectorAll('button')) {
    btn.disabled = !isActive;
  }
  if (!isActive) {
    dom.btnFlowerClear.disabled = true;
    dom.btnFlowerBackspace.disabled = true;
    dom.btnFlowerSubmit.disabled = true;
  } else {
    renderFlowerAnswerInput();
  }
}

function startFlowerSession() {
  state.flowerSession = {
    questionNumber: 0,
    totalQuestions: state.flowerSettings.questionCount,
    correctCount: 0,
    lives: ENDLESS_INITIAL_LIVES,
    history: [],
  };
  startNextFlowerRound();
}

function startNextFlowerRound() {
  clearTimers();
  state.flowerSession.questionNumber += 1;
  state.currentFlowerSequence = generateFlowerSequence(
    state.flowerSettings.flowerCount,
    state.flowerSettings.duplicateMode
  );
  state.flowerUserAnswers = [];
  state.flowerPhase = 'memorize';

  const styleLabel =
    state.flowerSettings.style === 'sequence' ? '連続モード' : '1つずつモード';
  dom.flowerPhaseMeta.textContent = `${state.currentFlowerSequence.length}本・${styleLabel}`;
  dom.flowerPhaseInstruction.textContent = '咲く花の色と順番を覚えてください';
  updateFlowerStatusElements(dom.flowerSessionStatus, dom.flowerLivesStatus);

  dom.flowerSlots.className = 'flower-slots';
  dom.flowerSlots.innerHTML = '';
  dom.flowerSelectedHistory.classList.toggle(
    'is-two-rows',
    state.currentFlowerSequence.length > 5
  );
  renderFlowerAnswerInput();
  setFlowerAnswerPanelActive(false);
  showFlowerView('play');

  if (state.flowerSettings.style === 'sequence') {
    runFlowerSequenceMemorize(state.currentFlowerSequence);
  } else {
    runFlowerSingleMemorize(state.currentFlowerSequence);
  }
}

function runFlowerSingleMemorize(sequence) {
  dom.flowerSlots.classList.add('is-single');

  const showStep = (index) => {
    if (state.appMode !== 'flower' || state.flowerPhase !== 'memorize') {
      return;
    }
    if (index >= sequence.length) {
      dom.flowerSlots.innerHTML = '';
      enterFlowerAnswerPhase();
      return;
    }

    dom.flowerSlots.innerHTML = '';
    const slot = document.createElement('div');
    slot.className = 'flower-slot';
    slot.appendChild(createFlowerSvg(sequence[index], { showStem: true }));

    const guide = document.createElement('span');
    guide.className = 'flower-slot-index';
    guide.textContent = `${index + 1} / ${sequence.length}`;
    slot.appendChild(guide);

    dom.flowerSlots.appendChild(slot);

    scheduleTimer(() => {
      if (state.appMode !== 'flower' || state.flowerPhase !== 'memorize') {
        return;
      }
      dom.flowerSlots.innerHTML = '';
      scheduleTimer(() => showStep(index + 1), FLOWER_SINGLE_GAP_MS);
    }, FLOWER_SINGLE_STEP_MS);
  };

  showStep(0);
}

function runFlowerSequenceMemorize(sequence) {
  const count = sequence.length;
  if (count <= 5) {
    dom.flowerSlots.classList.add('is-row');
    dom.flowerSlots.style.setProperty('--slot-count', String(count));
  } else {
    dom.flowerSlots.classList.add('is-two-rows');
  }

  const bloomStep = (index) => {
    if (state.appMode !== 'flower' || state.flowerPhase !== 'memorize') {
      return;
    }
    if (index >= count) {
      scheduleTimer(() => {
        startFlowerWindScatter();
      }, FLOWER_HOLD_BEFORE_WIND_MS);
      return;
    }

    const slot = document.createElement('div');
    const isBackRow = count > 5 && index < 5;
    slot.className = `flower-slot${isBackRow ? ' is-back-row' : ''}`;
    slot.appendChild(createFlowerSvg(sequence[index], { showStem: true }));

    const guide = document.createElement('span');
    guide.className = 'flower-slot-index';
    guide.textContent = String(index + 1);
    slot.appendChild(guide);

    dom.flowerSlots.appendChild(slot);
    scheduleTimer(() => bloomStep(index + 1), FLOWER_BLOOM_STEP_MS);
  };

  bloomStep(0);
}

function startFlowerWindScatter() {
  if (state.appMode !== 'flower' || state.flowerPhase !== 'memorize') {
    return;
  }
  state.flowerPhase = 'wind';
  dom.flowerPhaseInstruction.textContent = '風が吹いて花が散っています...';
  dom.flowerSlots.classList.add('is-wind-away');

  state.cancelWindFn = playWindScatterAnimation(
    dom.flowerMeadowStage,
    FLOWER_WIND_DURATION_MS,
    () => {
      state.cancelWindFn = null;
      if (state.appMode !== 'flower' || state.flowerPhase !== 'wind') {
        return;
      }
      dom.flowerSlots.innerHTML = '';
      dom.flowerSlots.classList.remove('is-wind-away');
      enterFlowerAnswerPhase();
    }
  );
}

function enterFlowerAnswerPhase() {
  state.flowerPhase = 'answer';
  dom.flowerPhaseInstruction.textContent = '咲いた順番に花の色を選んでください（1〜5キー）';
  setFlowerAnswerPanelActive(true);
}

function renderFlowerAnswerInput() {
  const targetCount = state.currentFlowerSequence.length;
  const len = state.flowerUserAnswers.length;

  dom.flowerSelectedHistory.innerHTML = '';
  if (len > 0) {
    const grid = createFlowerChipRow(state.flowerUserAnswers);
    // 既存の #flower-selected-history 自体が .flower-chip-grid なので中身を移植
    while (grid.firstChild) {
      dom.flowerSelectedHistory.appendChild(grid.firstChild);
    }
  }

  dom.flowerAnswerCounter.textContent = `${len} / ${targetCount} 本`;

  if (state.flowerPhase === 'answer') {
    dom.btnFlowerClear.disabled = len === 0;
    dom.btnFlowerBackspace.disabled = len === 0;
    dom.btnFlowerSubmit.disabled = len !== targetCount;
  }
}

function appendFlowerColor(colorId) {
  if (
    state.appMode !== 'flower' ||
    state.flowerPhase !== 'answer' ||
    state.flowerUserAnswers.length >= state.currentFlowerSequence.length
  ) {
    return;
  }
  state.flowerUserAnswers.push(colorId);
  renderFlowerAnswerInput();
}

function backspaceFlowerColor() {
  if (
    state.appMode !== 'flower' ||
    state.flowerPhase !== 'answer' ||
    state.flowerUserAnswers.length === 0
  ) {
    return;
  }
  state.flowerUserAnswers.pop();
  renderFlowerAnswerInput();
}

function clearFlowerColors() {
  if (
    state.appMode !== 'flower' ||
    state.flowerPhase !== 'answer' ||
    state.flowerUserAnswers.length === 0
  ) {
    return;
  }
  state.flowerUserAnswers = [];
  renderFlowerAnswerInput();
}

function isFlowerSessionFinished() {
  if (state.flowerSettings.style === 'sequence') {
    return state.flowerSession.questionNumber >= state.flowerSession.totalQuestions;
  }
  if (state.flowerSettings.playMode === 'endless') {
    return state.flowerSession.lives <= 0;
  }
  return state.flowerSession.questionNumber >= state.flowerSession.totalQuestions;
}

function submitFlowerAnswer() {
  if (
    state.appMode !== 'flower' ||
    state.flowerPhase !== 'answer' ||
    state.flowerUserAnswers.length !== state.currentFlowerSequence.length
  ) {
    return;
  }

  const expected = [...state.currentFlowerSequence];
  const actual = [...state.flowerUserAnswers];
  const { isCorrect, mismatches } = evaluateFlowerAnswer(actual, expected);

  if (isCorrect) {
    state.flowerSession.correctCount += 1;
  } else if (
    state.flowerSettings.style === 'single' &&
    state.flowerSettings.playMode === 'endless'
  ) {
    state.flowerSession.lives = Math.max(0, state.flowerSession.lives - 1);
  }

  state.flowerSession.history.push({ expected, actual, mismatches, isCorrect });

  if (state.flowerSettings.style === 'sequence') {
    if (isFlowerSessionFinished()) {
      finishFlowerSession();
    } else {
      startNextFlowerRound();
    }
    return;
  }

  state.flowerPhase = 'roundResult';
  updateFlowerStatusElements(dom.flowerRoundSessionStatus, dom.flowerRoundLivesStatus);
  dom.flowerRoundBanner.classList.toggle('is-correct', isCorrect);
  dom.flowerRoundBanner.classList.toggle('is-wrong', !isCorrect);
  dom.flowerRoundTitle.textContent = isCorrect ? '正解！' : '不正解...';

  const finished = isFlowerSessionFinished();
  if (state.flowerSettings.playMode === 'endless') {
    dom.flowerRoundSubtitle.textContent = finished
      ? 'ライフが 0 になりました'
      : `現在の正解数: ${state.flowerSession.correctCount} 問`;
  } else {
    dom.flowerRoundSubtitle.textContent = `現在の正解数: ${state.flowerSession.correctCount} / ${state.flowerSession.questionNumber} 問`;
  }

  dom.flowerRoundExpected.innerHTML = '';
  dom.flowerRoundExpected.appendChild(createFlowerChipRow(expected));
  dom.flowerRoundActual.innerHTML = '';
  dom.flowerRoundActual.appendChild(createFlowerChipRow(actual, mismatches));
  dom.btnFlowerNextRound.textContent = finished ? '最終結果を見る' : '次の問題へ';

  showFlowerView('roundResult');
}

function finishFlowerSession() {
  state.flowerPhase = 'sessionResult';
  dom.flowerNewBestNotice.hidden = true;

  if (state.flowerSettings.style === 'sequence') {
    const total = state.flowerSession.totalQuestions;
    const correct = state.flowerSession.correctCount;
    const stats = recordFlowerSequenceSession(correct, total);
    const totalAccuracy =
      stats.sequenceQuestions > 0
        ? Math.round((stats.sequenceCorrect / stats.sequenceQuestions) * 100)
        : 0;

    dom.flowerSessionBanner.classList.remove('is-correct', 'is-wrong', 'is-summary');
    if (correct >= total) {
      dom.flowerSessionBanner.classList.add('is-correct');
      dom.flowerSessionTitle.textContent = 'パーフェクト！';
      dom.flowerSessionSubtitle.textContent = `${total}問とも順番どおりに記憶できました！`;
    } else if (correct >= 1) {
      dom.flowerSessionBanner.classList.add('is-summary');
      dom.flowerSessionTitle.textContent = 'いいね！トレーニング終了！';
      dom.flowerSessionSubtitle.textContent = `${total}問中 ${correct}問正解でした`;
    } else {
      dom.flowerSessionBanner.classList.add('is-wrong');
      dom.flowerSessionTitle.textContent = 'トレーニング終了！';
      dom.flowerSessionSubtitle.textContent = `${total}問中 0問正解でした`;
    }

    dom.flowerSessionStatsList.hidden = false;
    dom.flowerStat1Label.textContent = '今回のスコア';
    dom.flowerStat1Value.textContent = `${correct} / ${total} 問`;
    dom.flowerStat2Label.textContent = '連続モード累計正答率';
    dom.flowerStat2Value.textContent = `${totalAccuracy}%`;
    dom.flowerStat3Label.textContent = 'パーフェクト達成';
    dom.flowerStat3Value.textContent = `${stats.sequencePerfects} 回`;

    renderFlowerSequenceComparison(state.flowerSession.history);
    dom.flowerSequenceComparison.hidden = false;
  } else if (state.flowerSettings.playMode === 'endless') {
    const score = state.flowerSession.correctCount;
    const totalAnswered = state.flowerSession.questionNumber;
    const { stats, isNewBest } = recordFlowerEndlessSession(score);

    dom.flowerSessionBanner.className = 'result-banner is-summary';
    dom.flowerSessionTitle.textContent = 'エンドレス終了';
    dom.flowerSessionSubtitle.textContent = `${totalAnswered} 問中 ${score} 問正解しました`;
    dom.flowerNewBestNotice.hidden = !isNewBest;

    dom.flowerStat1Label.textContent = '今回の正解数';
    dom.flowerStat1Value.textContent = `${score} 問`;
    dom.flowerStat2Label.textContent = '自己ベスト';
    dom.flowerStat2Value.textContent = `${stats.endlessBestScore} 問`;
    dom.flowerStat3Label.textContent = 'エンドレス挑戦回数';
    dom.flowerStat3Value.textContent = `${stats.endlessPlays} 回`;
    dom.flowerSequenceComparison.hidden = true;
  } else {
    const total = state.flowerSession.totalQuestions;
    const correct = state.flowerSession.correctCount;
    const accuracy = Math.round((correct / total) * 100);
    const stats = recordFlowerNormalSession(correct, total);

    dom.flowerSessionBanner.className = 'result-banner is-summary';
    dom.flowerSessionTitle.textContent = 'ノーマルモード完了！';
    dom.flowerSessionSubtitle.textContent = `${total} 問のトレーニングお疲れさまでした`;

    dom.flowerStat1Label.textContent = '今回の正解数';
    dom.flowerStat1Value.textContent = `${correct} / ${total} 問`;
    dom.flowerStat2Label.textContent = '今回の正答率';
    dom.flowerStat2Value.textContent = `${accuracy}%`;
    dom.flowerStat3Label.textContent = 'ノーマル累計プレイ';
    dom.flowerStat3Value.textContent = `${stats.normalPlays} 回`;
    dom.flowerSequenceComparison.hidden = true;
  }

  showFlowerView('sessionResult');
}

function renderFlowerSequenceComparison(history) {
  dom.flowerSequenceComparison.innerHTML = '';

  history.forEach((item, idx) => {
    const card = document.createElement('div');
    card.className = 'flower-seq-item';

    const head = document.createElement('div');
    head.className = 'flower-seq-item-head';

    const title = document.createElement('span');
    title.textContent = `${idx + 1}問目`;
    head.appendChild(title);

    const badge = document.createElement('span');
    badge.className = `flower-seq-badge ${item.isCorrect ? 'is-correct' : 'is-wrong'}`;
    badge.textContent = item.isCorrect ? '正解' : '不正解';
    head.appendChild(badge);

    card.appendChild(head);

    const compareBlock = document.createElement('div');
    compareBlock.className = 'flower-compare-block';
    compareBlock.style.marginBottom = '0';

    const expRow = document.createElement('div');
    expRow.className = 'flower-compare-row';
    const expLabel = document.createElement('span');
    expLabel.className = 'flower-compare-label';
    expLabel.textContent = '正解の順番';
    expRow.appendChild(expLabel);
    const expChips = document.createElement('div');
    expChips.className = 'flower-compare-chips';
    expChips.appendChild(createFlowerChipRow(item.expected));
    expRow.appendChild(expChips);

    const actRow = document.createElement('div');
    actRow.className = 'flower-compare-row';
    const actLabel = document.createElement('span');
    actLabel.className = 'flower-compare-label';
    actLabel.textContent = 'あなたの回答';
    actRow.appendChild(actLabel);
    const actChips = document.createElement('div');
    actChips.className = 'flower-compare-chips';
    actChips.appendChild(createFlowerChipRow(item.actual, item.mismatches));
    actRow.appendChild(actChips);

    compareBlock.appendChild(expRow);
    compareBlock.appendChild(actRow);
    card.appendChild(compareBlock);
    dom.flowerSequenceComparison.appendChild(card);
  });
}

function abortFlowerToSettings() {
  clearTimers();
  state.flowerPhase = 'settings';
  renderFlowerSettingsState();
  showFlowerView('settings');
}

/* =========================================================
 * イベント登録・初期化
 * ========================================================= */

function bindEvents() {
  for (const tab of dom.modeTabs) {
    tab.addEventListener('click', () => {
      switchAppMode(tab.dataset.mode);
    });
  }

  // 数字覚えイベント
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

  dom.btnRetry.addEventListener('click', startSession);
  dom.btnBackSettings.addEventListener('click', abortToSettings);

  // 色覚えイベント
  dom.flowerSettingsForm.addEventListener('change', () => {
    updateFlowerSettingsControls();
  });

  dom.flowerSettingsForm.addEventListener('submit', (event) => {
    event.preventDefault();
    readFlowerSettingsFromForm();
    startFlowerSession();
  });

  dom.flowerColorButtons.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-color-id]');
    if (!btn || btn.disabled) {
      return;
    }
    appendFlowerColor(btn.dataset.colorId);
  });

  dom.btnFlowerClear.addEventListener('click', clearFlowerColors);
  dom.btnFlowerBackspace.addEventListener('click', backspaceFlowerColor);
  dom.btnFlowerSubmit.addEventListener('click', submitFlowerAnswer);
  dom.btnFlowerAbort.addEventListener('click', abortFlowerToSettings);
  dom.btnFlowerRoundAbort.addEventListener('click', abortFlowerToSettings);

  dom.btnFlowerNextRound.addEventListener('click', () => {
    if (isFlowerSessionFinished()) {
      finishFlowerSession();
    } else {
      startNextFlowerRound();
    }
  });

  dom.btnFlowerRetry.addEventListener('click', startFlowerSession);
  dom.btnFlowerBackSettings.addEventListener('click', abortFlowerToSettings);

  // キーボード操作（数字覚え / 色覚え共通）
  document.addEventListener('keydown', (event) => {
    if (state.appMode === 'number') {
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
      return;
    }

    if (state.appMode === 'flower') {
      if (state.flowerPhase === 'roundResult' && event.key === 'Enter') {
        event.preventDefault();
        dom.btnFlowerNextRound.click();
        return;
      }
      if (state.flowerPhase !== 'answer') {
        return;
      }
      if (event.key >= '1' && event.key <= '5') {
        event.preventDefault();
        const color = FLOWER_COLORS[Number(event.key) - 1];
        if (color) {
          appendFlowerColor(color.id);
        }
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        backspaceFlowerColor();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        clearFlowerColors();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        submitFlowerAnswer();
      }
    }
  });
}

function initApp() {
  cacheDom();
  initFlowerColorButtons();
  bindEvents();
  switchAppMode('number');
}

document.addEventListener('DOMContentLoaded', initApp);
