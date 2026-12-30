import './style.css';
import { MathSquadGame } from './game/Game.js';
import { soundFX } from './game/audio.js';
import {
  getScoresForDifficulty,
  getLastPlayerName,
  isNewHighScore,
  recordEndlessScore
} from './game/leaderboard.js';

const container = document.getElementById('canvas-container');
const damageVignette = document.getElementById('damage-vignette');
const hud = document.getElementById('hud');
const squadBadge = document.getElementById('squad-badge');
const stageLabel = document.getElementById('stage-label');
const scoreValue = document.getElementById('score-value');
const weaponPill = document.getElementById('weapon-pill');
const weaponLv = document.getElementById('weapon-lv');
const weaponName = document.getElementById('weapon-name');
const overdrivePill = document.getElementById('overdrive-pill');

const bossHud = document.getElementById('boss-hud');
const bossNameEl = document.getElementById('boss-name');
const bossHpTextEl = document.getElementById('boss-hp-text');
const bossBarFillEl = document.getElementById('boss-bar-fill');
const bossHintEl = document.getElementById('boss-hint');

const mathBanner = document.getElementById('math-banner');
const mathTag = document.getElementById('math-tag');
const mathReward = document.getElementById('math-reward');
const mathExpression = document.getElementById('math-expression');
const chipLeft = document.getElementById('chip-left');
const chipCenter = document.getElementById('chip-center');
const chipRight = document.getElementById('chip-right');
const choiceLeft = document.getElementById('choice-left');
const choiceCenter = document.getElementById('choice-center');
const choiceRight = document.getElementById('choice-right');
const gateProxFill = document.getElementById('gate-prox-fill');

const eventHud = document.getElementById('event-hud');
const eventLabel = document.getElementById('event-label');
const eventHint = document.getElementById('event-hint');
const eventTimer = document.getElementById('event-timer');

const feedbackContainer = document.getElementById('feedback-container');
const controlsHint = document.getElementById('controls-hint');
const jumpBtn = document.getElementById('btn-jump');
const airstrikeBtn = document.getElementById('btn-airstrike');
const airstrikeFill = document.getElementById('airstrike-fill');
const airstrikeLabel = document.getElementById('airstrike-label');

const menuOverlay = document.getElementById('menu-overlay');
const leaderboardOverlay = document.getElementById('leaderboard-overlay');
const gameoverOverlay = document.getElementById('gameover-overlay');

const lbListEl = document.getElementById('lb-list');
const lbTabsWrap = document.getElementById('lb-tabs');
const recordDiffPill = document.getElementById('record-diff-pill');
const newRecordBadge = document.getElementById('new-record-badge');
const scoreSubmitForm = document.getElementById('score-submit-form');
const playerNameInput = document.getElementById('player-name-input');
const scoreSavedBanner = document.getElementById('score-saved-banner');
const gameoverLbList = document.getElementById('gameover-lb-list');
const btnLbGameOver = document.getElementById('btn-lb-g');

let selectedDifficulty = 'medium';
let activeLbTab = 'medium';
let lbReturnOverlay = 'menu';
let pendingEndlessStats = null;
let hintTimer = null;
let vignetteTimer = null;

function showOverlay(which) {
  menuOverlay.classList.toggle('hidden', which !== 'menu');
  leaderboardOverlay.classList.toggle('hidden', which !== 'leaderboard');
  gameoverOverlay.classList.toggle('hidden', which !== 'gameover');
  hud.classList.toggle('hidden', which !== 'none');
  if (which !== 'none') {
    squadBadge.classList.add('hidden');
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderLeaderboardRows(targetEl, difficulty, highlightId = null, maxRows = 10) {
  const entries = getScoresForDifficulty(difficulty).slice(0, maxRows);
  if (entries.length === 0) {
    targetEl.innerHTML = `<div class="lb-empty">No ${difficulty.toUpperCase()} Endless Rush runs yet.<br/>Play Endless Rush to claim #1!</div>`;
    return;
  }

  targetEl.innerHTML = entries
    .map((item, idx) => {
      const rank = idx + 1;
      const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
      const rankClass = rank <= 3 ? `rank-${rank}` : '';
      const hlClass = highlightId && item.id === highlightId ? 'highlight' : '';
      return `
        <div class="lb-row ${rankClass} ${hlClass}">
          <div class="lb-rank">${medal}</div>
          <div class="lb-name-col">
            <div class="lb-name">${escapeHtml(item.name)}</div>
            <div class="lb-meta">${item.kills} kills · ${escapeHtml(item.weaponName)}</div>
          </div>
          <div class="lb-acc">${item.accuracy}%</div>
          <div class="lb-score">★ ${item.score}</div>
        </div>
      `;
    })
    .join('');
}

function openLeaderboard(difficulty = selectedDifficulty, returnTo = 'menu', highlightId = null) {
  lbReturnOverlay = returnTo;
  activeLbTab = difficulty;
  const tabBtns = lbTabsWrap.querySelectorAll('.seg-btn');
  tabBtns.forEach((b) => b.classList.toggle('active', b.dataset.value === activeLbTab));
  renderLeaderboardRows(lbListEl, activeLbTab, highlightId, 10);
  showOverlay('leaderboard');
}

function showFeedbackToast({ correct, text, streak }) {
  const el = document.createElement('div');
  el.className = `feedback-toast ${correct ? 'correct' : 'wrong'}`;
  const streakTag = correct && streak >= 2 ? ` 🔥${streak}` : '';
  el.textContent = `${correct ? '✓ ' : '✕ '}${text}${streakTag}`;
  feedbackContainer.appendChild(el);
  setTimeout(() => el.remove(), 1350);
}

const game = new MathSquadGame(container, {
  onDamageFlash() {
    damageVignette.classList.add('flash');
    clearTimeout(vignetteTimer);
    vignetteTimer = setTimeout(() => {
      damageVignette.classList.remove('flash');
    }, 140);
  },

  onHudUpdate(data) {
    if (data.state !== 'playing') return;

    const biomeNames = {
      urban: 'URBAN',
      night_rain: 'NIGHT RAIN',
      desert: 'DESERT',
      snow: 'ARCTIC'
    };
    const bTag = biomeNames[data.biome] || 'URBAN';
    stageLabel.textContent = `ENDLESS · ${bTag}`;
    scoreValue.textContent = String(data.score);

    weaponLv.textContent = `LV ${data.weapon.level}`;
    const powerPct = Math.round((data.damageMultiplier - 1) * 100);
    weaponName.textContent =
      powerPct > 0 ? `${data.weapon.shortName} +${powerPct}%` : data.weapon.shortName;
    weaponPill.style.borderColor = data.weapon.badgeColor;

    // Overdrive indicator
    if (data.overdriveTimer > 0) {
      overdrivePill.classList.remove('hidden');
      overdrivePill.textContent = `⚡ OVERDRIVE 2× SCORE · ${data.overdriveTimer.toFixed(1)}s`;
    } else {
      overdrivePill.classList.add('hidden');
    }

    // Mid-Run Event Alert Banner (Blackout Ambush / Convoy Raid / Math Blitz)
    if (data.activeEvent) {
      eventHud.classList.remove('hidden');
      eventLabel.textContent = data.activeEvent.label;
      eventHint.textContent = data.activeEvent.hint;
      eventTimer.textContent = `${Math.max(0, data.activeEvent.timer).toFixed(1)}s`;
    } else {
      eventHud.classList.add('hidden');
    }

    // Air Support Ability Charge Button
    const pct = Math.min(100, Math.floor(data.airstrikeCharge || 0));
    airstrikeFill.style.height = `${pct}%`;
    const isReady = pct >= 100;
    airstrikeBtn.classList.toggle('ready', isReady);
    airstrikeLabel.textContent = isReady ? 'READY!' : `${pct}%`;

    // Boss Battle HUD
    if (data.activeBoss) {
      bossHud.classList.remove('hidden');
      bossNameEl.textContent = `💀 ${data.activeBoss.name}`;
      bossHpTextEl.textContent = `${data.activeBoss.hp} / ${data.activeBoss.maxHp} HP`;
      bossBarFillEl.style.width = `${Math.round(data.activeBoss.ratio * 100)}%`;
      bossHintEl.textContent = data.activeBoss.hint;
    } else {
      bossHud.classList.add('hidden');
    }

    // Top-of-Screen Math Question Marquee (Main 2-Lane & 3-Lane Gates)
    if (data.activeProblem) {
      const p = data.activeProblem;
      mathBanner.classList.remove('hidden');
      mathBanner.classList.remove('vault-mode');
      mathBanner.classList.toggle('weapon-reward', Boolean(p.isWeaponReward));
      mathTag.textContent = p.lanes === 3 ? '3-LANE GATE' : 'SOLVE THE GATE';
      mathReward.textContent = `REWARD: ${p.rewardLabel}`;
      mathExpression.textContent = p.expression;
      choiceLeft.textContent = String(p.leftValue);
      choiceRight.textContent = String(p.rightValue);

      const is3Lane = p.lanes === 3;
      chipCenter.classList.toggle('hidden', !is3Lane);
      if (is3Lane) {
        choiceCenter.textContent = String(p.centerValue);
      }

      const prox = p.proximity ?? 0;
      if (gateProxFill) gateProxFill.style.width = `${Math.round(prox * 100)}%`;
      mathBanner.classList.toggle('urgent', prox > 0.72 && !data.problemChanged);

      chipLeft.classList.toggle('aimed', data.aimSide === 'left');
      chipCenter.classList.toggle('aimed', is3Lane && data.aimSide === 'center');
      chipRight.classList.toggle('aimed', data.aimSide === 'right');

      if (data.problemChanged) {
        mathBanner.classList.remove('question-pop', 'urgent');
        void mathBanner.offsetWidth;
        mathBanner.classList.add('question-pop');
      }
    } else {
      mathBanner.classList.add('hidden');
    }

    if (data.badgeScreen && data.squadCount > 0) {
      squadBadge.classList.remove('hidden');
      squadBadge.textContent = String(data.squadCount);
      squadBadge.style.left = `${data.badgeScreen.x}px`;
      squadBadge.style.top = `${data.badgeScreen.y}px`;
    } else {
      squadBadge.classList.add('hidden');
    }
  },

  onGateFeedback(info) {
    showFeedbackToast(info);
  },

  onGameOver(stats) {
    document.getElementById('g-score').textContent = String(stats.score);
    document.getElementById('g-accuracy').textContent = `${stats.accuracy}% (${stats.correctAnswers}/${stats.totalAnswers})`;
    document.getElementById('g-kills').textContent = String(stats.kills);
    document.getElementById('g-weapon').textContent = stats.weaponName;

    pendingEndlessStats = stats;
    recordDiffPill.textContent = `ENDLESS · ${stats.difficulty.toUpperCase()}`;

    const high = isNewHighScore(stats.difficulty, stats.score);
    newRecordBadge.classList.toggle('hidden', !high);

    scoreSubmitForm.classList.remove('hidden');
    scoreSavedBanner.classList.add('hidden');
    gameoverLbList.classList.add('hidden');

    playerNameInput.value = getLastPlayerName();
    showOverlay('gameover');
    setTimeout(() => {
      playerNameInput.focus();
      playerNameInput.select();
    }, 60);
  }
});

// Endless Rush Username Submission
scoreSubmitForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!pendingEndlessStats) return;

  const stats = pendingEndlessStats;
  const result = recordEndlessScore({
    difficulty: stats.difficulty,
    name: playerNameInput.value,
    score: stats.score,
    kills: stats.kills,
    accuracy: stats.accuracy,
    weaponName: stats.weaponName
  });

  pendingEndlessStats = null;
  scoreSubmitForm.classList.add('hidden');
  scoreSavedBanner.classList.remove('hidden');

  const diffUpper = stats.difficulty.toUpperCase();
  if (result.rank) {
    scoreSavedBanner.textContent = result.isTop1
      ? `🏆 NEW #1 ON ${diffUpper} LEADERBOARD! (${result.entry.name})`
      : `✓ Saved as #${result.rank} on ${diffUpper} Leaderboard!`;
  } else {
    scoreSavedBanner.textContent = `✓ Score recorded for ${result.entry.name}!`;
  }

  gameoverLbList.classList.remove('hidden');
  renderLeaderboardRows(gameoverLbList, stats.difficulty, result.entry.id, 5);
  soundFX.playCorrectGate(result.isTop1);
});

function wireSegmented(containerId, onSelect) {
  const wrap = document.getElementById(containerId);
  const buttons = wrap.querySelectorAll('.seg-btn');
  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      buttons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      onSelect(btn.dataset.value);
    });
  });
}

wireSegmented('difficulty-selector', (val) => {
  selectedDifficulty = val;
  game.setDifficulty(val);
});

wireSegmented('quality-selector', (val) => {
  game.setQuality(val);
});

wireSegmented('lb-tabs', (val) => {
  activeLbTab = val;
  renderLeaderboardRows(lbListEl, activeLbTab, null, 10);
});

function beginPlay() {
  showOverlay('none');
  controlsHint.classList.remove('faded');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => {
    controlsHint.classList.add('faded');
  }, 6500);
}

jumpBtn.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  e.preventDefault();
  soundFX.ensureContext();
  game.triggerJump();
});

airstrikeBtn.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  e.preventDefault();
  soundFX.ensureContext();
  game.triggerAirstrike();
});

document.getElementById('btn-play').addEventListener('click', () => {
  beginPlay();
  game.startNewGame({ difficulty: selectedDifficulty });
});

document.getElementById('btn-open-leaderboard').addEventListener('click', () => {
  openLeaderboard(selectedDifficulty, 'menu');
});

btnLbGameOver.addEventListener('click', () => {
  openLeaderboard(selectedDifficulty, 'gameover');
});

document.getElementById('btn-close-leaderboard').addEventListener('click', () => {
  showOverlay(lbReturnOverlay);
});

document.getElementById('btn-retry').addEventListener('click', () => {
  beginPlay();
  game.retryStage();
});

document.getElementById('btn-restart-hud').addEventListener('click', () => {
  beginPlay();
  game.retryStage();
});

document.getElementById('btn-menu-g').addEventListener('click', () => showOverlay('menu'));

const muteBtn = document.getElementById('btn-mute');
muteBtn.addEventListener('click', () => {
  const muted = soundFX.toggleMute();
  muteBtn.textContent = muted ? '🔇' : '🔊';
});
