/**
 * 「色覚え（花覚え）」の SVG 花描画・風散り演出・比較表示
 */

import { FLOWER_COLORS, FLOWER_COLOR_MAP } from './flowerGame.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * 花の SVG 要素を生成する
 * @param {string} colorId
 * @param {{ showStem?: boolean, className?: string }} [options]
 * @returns {SVGSVGElement}
 */
export function createFlowerSvg(colorId, options = {}) {
  const { showStem = true, className = 'flower-svg' } = options;
  const colorInfo = FLOWER_COLOR_MAP[colorId] || FLOWER_COLORS[0];

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', showStem ? '0 0 100 120' : '0 0 100 100');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');

  if (showStem) {
    const stem = document.createElementNS(SVG_NS, 'path');
    stem.setAttribute('d', 'M50 56 Q48 86 50 116');
    stem.setAttribute('stroke', '#1f6f34');
    stem.setAttribute('stroke-width', '5.5');
    stem.setAttribute('stroke-linecap', 'round');
    stem.setAttribute('fill', 'none');
    svg.appendChild(stem);

    const leafLeft = document.createElementNS(SVG_NS, 'path');
    leafLeft.setAttribute('d', 'M49 92 Q28 84 26 72 Q42 73 49 85 Z');
    leafLeft.setAttribute('fill', '#2e8b46');
    leafLeft.setAttribute('stroke', '#14532d');
    leafLeft.setAttribute('stroke-width', '2');
    svg.appendChild(leafLeft);

    const leafRight = document.createElementNS(SVG_NS, 'path');
    leafRight.setAttribute('d', 'M51 84 Q72 76 74 64 Q58 65 51 77 Z');
    leafRight.setAttribute('fill', '#34a051');
    leafRight.setAttribute('stroke', '#14532d');
    leafRight.setAttribute('stroke-width', '2');
    svg.appendChild(leafRight);
  }

  const headGroup = document.createElementNS(SVG_NS, 'g');
  const cx = 50;
  const cy = showStem ? 42 : 50;
  const petalAngles = [0, 72, 144, 216, 288];

  for (const angle of petalAngles) {
    const petal = document.createElementNS(SVG_NS, 'ellipse');
    petal.setAttribute('cx', String(cx));
    petal.setAttribute('cy', String(cy - 18));
    petal.setAttribute('rx', '12.5');
    petal.setAttribute('ry', '17');
    petal.setAttribute('fill', `var(--flower-${colorInfo.id}, ${colorInfo.hex})`);
    petal.setAttribute('stroke', '#1e293b');
    petal.setAttribute('stroke-width', '2.6');
    petal.setAttribute('transform', `rotate(${angle} ${cx} ${cy})`);
    headGroup.appendChild(petal);
  }

  const center = document.createElementNS(SVG_NS, 'circle');
  center.setAttribute('cx', String(cx));
  center.setAttribute('cy', String(cy));
  center.setAttribute('r', '10.5');
  center.setAttribute('fill', '#d97706');
  center.setAttribute('stroke', '#1e293b');
  center.setAttribute('stroke-width', '2.4');
  headGroup.appendChild(center);

  svg.appendChild(headGroup);
  return svg;
}

/**
 * 風で花びら（5色均等＋少量の緑の葉）が画面外へ散る演出を実行する
 * @param {HTMLElement} stageEl
 * @param {number} durationMs
 * @param {() => void} onComplete
 * @returns {() => void} キャンセル関数
 */
export function playWindScatterAnimation(stageEl, durationMs, onComplete) {
  const rect = stageEl.getBoundingClientRect();
  const width = Math.max(320, Math.round(rect.width));
  const height = Math.max(200, Math.round(rect.height));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.className = 'wind-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  stageEl.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    onComplete();
    return () => {};
  }

  const styles = window.getComputedStyle(document.documentElement);
  const petalColors = FLOWER_COLORS.map(
    (c) => styles.getPropertyValue(`--flower-${c.id}`).trim() || c.hex
  );

  // 5色を均等に混ぜ、少量の緑の葉を追加
  const particles = [];
  const perColorCount = 10;
  for (let cIdx = 0; cIdx < petalColors.length; cIdx += 1) {
    for (let i = 0; i < perColorCount; i += 1) {
      particles.push(createParticle(width, height, petalColors[cIdx], false));
    }
  }
  const leafCount = 8;
  for (let i = 0; i < leafCount; i += 1) {
    particles.push(createParticle(width, height, '#2e8b46', true));
  }

  let rafId = null;
  let cancelled = false;
  const startTime = performance.now();

  const frame = (now) => {
    if (cancelled) {
      return;
    }
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / durationMs);

    ctx.clearRect(0, 0, width, height);

    // 後半にかけて風の線がさっと流れる
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.35 * (1 - progress)})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      const lineY = height * (0.25 + i * 0.18);
      const lineX = -120 + progress * (width + 260) + i * 35;
      ctx.beginPath();
      ctx.moveTo(lineX, lineY);
      ctx.lineTo(lineX + 90, lineY - 6);
      ctx.stroke();
    }
    ctx.restore();

    for (const p of particles) {
      const x = p.startX + p.speedX * progress;
      const y = p.startY + Math.sin(progress * Math.PI * p.waveFreq + p.phase) * p.waveAmp + p.driftY * progress;
      const rot = p.rot + p.rotSpeed * progress;
      const alpha = progress > 0.8 ? Math.max(0, (1 - progress) / 0.2) : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (p.isLeaf) {
        ctx.ellipse(0, 0, p.size * 1.15, p.size * 0.48, 0, 0, Math.PI * 2);
      } else {
        ctx.ellipse(0, 0, p.size, p.size * 0.68, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (progress < 1) {
      rafId = window.requestAnimationFrame(frame);
    } else {
      canvas.remove();
      onComplete();
    }
  };

  rafId = window.requestAnimationFrame(frame);

  return () => {
    cancelled = true;
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
    }
    canvas.remove();
  };
}

function createParticle(width, height, color, isLeaf) {
  const startX = Math.random() * width * 0.78;
  const startY = height * (0.36 + Math.random() * 0.56);
  // 画面外右側まで確実に吹き飛ばす距離
  const speedX = width - startX + 80 + Math.random() * 180;
  return {
    color,
    isLeaf,
    startX,
    startY,
    speedX,
    driftY: (Math.random() - 0.6) * 70,
    waveAmp: 8 + Math.random() * 14,
    waveFreq: 1.5 + Math.random() * 2,
    phase: Math.random() * Math.PI * 2,
    size: isLeaf ? 7 + Math.random() * 3 : 6.5 + Math.random() * 3.5,
    rot: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 10,
  };
}

/**
 * 連続モード「パーフェクト！」時のお祝い花びら演出を描画する
 * @param {HTMLElement} container
 */
export function renderCelebrationPetals(container) {
  container.innerHTML = '';
  for (let i = 0; i < 18; i += 1) {
    const color = FLOWER_COLORS[i % FLOWER_COLORS.length];
    const piece = document.createElement('span');
    piece.className = 'celebration-petal';
    piece.style.setProperty('--petal-color', `var(--flower-${color.id}, ${color.hex})`);
    piece.style.left = `${4 + (i * 5.3) % 92}%`;
    piece.style.animationDelay = `${(i % 6) * 0.12}s`;
    piece.style.animationDuration = `${1.9 + (i % 4) * 0.25}s`;
    container.appendChild(piece);
  }
}

/**
 * 正解配列と回答配列のアイコン比較チップ行を生成する
 * @param {string[]} sequence
 * @param {boolean[] | null} mismatches
 * @returns {HTMLDivElement}
 */
export function createFlowerChipRow(sequence, mismatches = null) {
  const row = document.createElement('div');
  row.className = 'flower-chip-grid';

  sequence.forEach((colorId, idx) => {
    const color = FLOWER_COLOR_MAP[colorId];
    const isMismatch = Array.isArray(mismatches) && mismatches[idx];

    const chip = document.createElement('div');
    chip.className = `flower-chip${isMismatch ? ' is-mismatch' : ''}`;

    const indexBadge = document.createElement('span');
    indexBadge.className = 'flower-chip-index';
    indexBadge.textContent = String(idx + 1);
    chip.appendChild(indexBadge);

    const svg = createFlowerSvg(colorId, { showStem: false, className: 'flower-chip-svg' });
    chip.appendChild(svg);

    const label = document.createElement('span');
    label.className = 'flower-chip-label';
    label.textContent = color ? color.label : '?';
    chip.appendChild(label);

    row.appendChild(chip);
  });

  return row;
}
