const BURST_SECONDS = 1.70;
const TEXT_SECONDS = 4.0;
const CENTER_BURST_START = 2.36;
const GOLD = '#ffd082';
const IVORY = '#fff7e2';

const unit = (value) => Math.max(0, Math.min(1, value));
const easeOut = (value) => 1 - (1 - unit(value)) ** 3;
const clean = (value, max) => Array.from((value || '').trim().replace(/\s+/g, ' ')).slice(0, max).join('');

function sparkSprite(color) {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 48;
  const ctx = sprite.getContext('2d');
  const glow = ctx.createRadialGradient(24, 24, 0, 24, 24, 24);
  glow.addColorStop(0, '#fff');
  glow.addColorStop(0.10, IVORY);
  glow.addColorStop(0.23, color);
  glow.addColorStop(0.43, color + '38');
  glow.addColorStop(1, color + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 48, 48);
  return sprite;
}

function paintSpark(ctx, sprite, x, y, radius) {
  ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
}

const textFont = (size) => '400 ' + size
  + 'px "Long Cang", "STKaiti", "Kaiti SC", "KaiTi", "Songti SC", "Noto Serif SC", Georgia, serif';

function wrapText(text, maxWidth, size, widthOf) {
  const limit = maxWidth * 0.94;
  const source = Array.from(String(text || '').trim());
  const lines = [];
  let line = '';

  for (const char of source) {
    const candidate = line + char;
    if (widthOf(candidate) <= limit || !line) {
      line = candidate;
      continue;
    }
    const breakAt = line.lastIndexOf(' ');
    if (breakAt > 0) {
      const remainder = line.slice(breakAt + 1);
      lines.push(line.slice(0, breakAt).trim());
      line = remainder + char;
    } else {
      lines.push(line.trim());
      line = char === ' ' ? '' : char;
    }
  }
  if (line.trim()) lines.push(line.trim());
  return lines.length ? lines : [''];
}

// 先将文字绘制到小画布，再从字形内部采样火星的位置。
function layoutText(sender, message, width, height) {
  const measure = document.createElement('canvas').getContext('2d');
  const preferred = Math.min(width * (width >= 820 ? 0.076 : 0.105), height * 0.105, 82);
  const maxWidth = width * 0.88;
  const groups = [sender, message].filter(Boolean).map((value) => {
    measure.font = textFont(preferred);
    return wrapText(value, maxWidth, preferred, (line) => measure.measureText(line).width);
  });
  const rowCount = groups.reduce((sum, lines) => sum + lines.length, 0);
  const size = Math.max(18, Math.min(
    preferred,
    height * 0.58 / Math.max(1, rowCount * 1.28 + (groups.length > 1 ? 0.5 : 0))
  ));
  measure.font = textFont(size);
  const gap = groups.length > 1 ? size * 0.34 : 0;
  const labels = groups.map((lines) => ({
    lines,
    size,
    lineHeight: size * 1.28,
    height: lines.length * size * 1.28,
  }));
  const totalHeight = labels.reduce((sum, label) => sum + label.height, 0) + gap * Math.max(0, labels.length - 1);
  let top = height * 0.49 - totalHeight / 2;
  for (const label of labels) {
    label.y = top;
    top += label.height + gap;
  }
  return labels;
}

function makeBurst(x, y, start, color, sprite, scale, outer = 104) {
  const inner = Math.round(outer * 0.52);
  const sparks = Array.from({ length: outer + inner }, (_, i) => {
    const core = i >= outer;
    const count = core ? inner : outer;
    const angle = ((i % outer) + Math.random()) * (2 * Math.PI / count);
    const seed = Math.random();
    const speed = core ? 0.27 + seed * 0.44 : 0.75 + seed * 0.35;
    return {
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.80 + Math.random() * (BURST_SECONDS - 0.80),
      size: core ? 2.5 + seed * 2.5 : 4 + seed * 3.5,
      seed,
      core,
    };
  });
  return { x, y, start, color, sprite, scale, sparks };
}

function makeSideBursts(palette, compact) {
  const sides = ['left', 'left', 'right', 'left', 'right', 'right', 'right', 'left', 'right', 'left'];
  return sides.slice(0, compact ? 8 : sides.length).map((direction, index) => {
    const offset = (index * 29 % 53) / 53;
    const tier = (index * 19 % 47) / 47;
    const side = compact ? 0.24 + 0.10 * offset : 0.18 + 0.16 * offset;
    const x = direction === 'left' ? side : 1 - side;
    const y = 0.19 + 0.37 * tier;
    const start = 0.48 + 0.5 * index;
    const [color, sprite] = palette[(index * 3 + Math.floor(index / 4)) % palette.length];
    const radius = (compact ? 0.72 : 0.86) + 0.31 * tier;
    return makeBurst(x, y, start, color, sprite, radius, compact ? 42 : 62);
  });
}

const burstRadius = (burst, width, height) => Math.min(width * 0.46, height * 0.34, 325) * burst.scale;
const burstTravel = (radius, age) => (1 - Math.exp(-Math.max(0, age) * 3.1)) * radius;

function drawLaunch(ctx, age, x, y, height, color, sprite) {
  const travel = easeOut(1 + age / 0.56);
  const rise = Math.min(height * 0.38, 285);
  const head = y + (1 - travel) * rise;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.35;
  ctx.globalAlpha = 0.8 * travel;
  ctx.beginPath();
  ctx.moveTo(x - 11 * (1 - travel), head);
  ctx.lineTo(x - 14 * (1 - travel), head + 20 * travel);
  ctx.stroke();
  for (let i = 4; i >= 0; i--) {
    ctx.globalAlpha = (1 - i * 0.18) * travel;
    paintSpark(ctx, sprite, x - 11 * (1 - travel), head + i * 5, 7 - i * 0.8);
  }
}

function drawBurst(ctx, burst, time, width, height, radius = burstRadius(burst, width, height)) {
  const age = time - burst.start;
  if (age < -0.56 || age >= BURST_SECONDS) return;
  const x = burst.x * width;
  const y = burst.y * height;
  ctx.strokeStyle = burst.color;
  ctx.lineWidth = 1.35;
  if (age < 0) {
    drawLaunch(ctx, age, x, y, height, burst.color, burst.sprite);
    return;
  }

  const travel = burstTravel(radius, age);
  const tail = burstTravel(radius, age - 0.11);
  const fall = age * age * 44;
  const bloom = 1 - unit(age / 0.21);
  if (bloom > 0) {
    ctx.globalAlpha = bloom * 0.9;
    paintSpark(ctx, burst.sprite, x, y, 20 + 42 * (1 - bloom));
  }
  for (const spark of burst.sparks) {
    if (age >= spark.life) continue;
    const px = x + spark.vx * travel;
    const py = y + spark.vy * travel + fall;
    const brightness = unit((spark.life - age) / 0.53)
      * (0.74 + 0.26 * Math.cos(spark.seed * 32 + age * 24));
    ctx.globalAlpha = brightness * 0.53;
    ctx.beginPath();
    ctx.moveTo(x + spark.vx * tail, y + spark.vy * tail + fall - age * 9);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.globalAlpha = brightness;
    paintSpark(ctx, burst.sprite, px, py, spark.size);
    if (spark.core && spark.seed > 0.65 && age > 0.27) {
      ctx.globalAlpha = brightness * 0.70;
      paintSpark(ctx, burst.sprite, px + spark.vx * 8, py + 9 + age * 10, 2.8);
    }
  }
}

function drawBlessing(ctx, labels, width, age, alpha, reduced, theme, sprite) {
  const release = reduced ? 0 : unit((age - TEXT_SECONDS + 1.05) / 1.05);
  const flash = reduced ? 0 : Math.exp(-age * 5);
  const rise = release * 22;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.textColor || '#fff7e2';
  ctx.shadowColor = 'rgba(255, 226, 170, 0.42)';
  ctx.shadowBlur = 3;
  for (const label of labels) {
    ctx.font = textFont(label.size);
    label.lines.forEach((line, index) => {
      const y = label.y + label.size * 0.64 + index * label.lineHeight + rise;
      ctx.globalAlpha = Math.min(1, alpha * (reduced ? 0.96 : 0.82 + 0.18 * Math.cos(age * 4 + index)));
      ctx.fillText(line, width / 2, y, width * 0.9);
    });
  }
  ctx.restore();
}

function emitBurstSound(burst, elapsed, isCenter, onSound) {
  const age = elapsed - burst.start;
  if (age < -0.56 || age >= BURST_SECONDS) return;
  const pan = Math.max(-0.75, Math.min(0.75, (burst.x - 0.5) * 1.5));
  if (!burst.launched) {
    burst.launched = true;
    onSound('launch', { pan, big: isCenter });
  }
  if (age >= 0 && !burst.bursted) {
    burst.bursted = true;
    onSound('burst', { pan, big: isCenter });
  }
}

export class BlessingFinale {
  constructor(canvas, getTheme, onSound = () => {}) {
    this.canvas = canvas;
    this.getTheme = getTheme;
    this.onSound = onSound;
    this.frame = 0;
  }

  cancel() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.canvas.hidden = true;
  }

  play(blessing, complete, { standalone = false } = {}) {
    this.cancel();
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      complete();
      return;
    }
    const sender = clean(blessing.sender, 16);
    let message = clean(blessing.fireworkText, 1000) || 'Srećni praznici';
    // Repair cards whose text was saved/displayed with the old 24-character limit.
    if (message === 'Хвала ти што постојиш и') {
      message = 'Хвала ти што постојиш и што си део мог живота';
    }
    this.canvas.setAttribute('aria-label', [sender, message].filter(Boolean).join(' · '));
    this.canvas.hidden = false;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const amber = sparkSprite('#ffb54b');
    const rose = sparkSprite('#ff826f');
    const blue = sparkSprite('#a2bbff');
    const pearl = sparkSprite('#e9a9ff');
    const bursts = reduced ? [] : standalone ? makeSideBursts(
      [['#ffc877', amber], ['#ffad92', rose], ['#b9caff', blue], ['#f2bdff', pearl]],
      (this.canvas.clientWidth || window.innerWidth) <= 820
    ) : [
      makeBurst(0.17, 0.25, 0.54, '#ffc877', amber, 1.03),
      makeBurst(0.80, 0.21, 0.72, '#b9caff', blue, 0.94),
      makeBurst(0.31, 0.40, 0.94, '#ffad92', rose, 0.85),
      makeBurst(0.71, 0.43, 1.14, GOLD, amber, 1.06),
      makeBurst(0.105, 0.51, 1.47, '#b9caff', blue, 0.69),
      makeBurst(0.89, 0.55, 1.67, '#f2bdff', pearl, 0.81),
    ];
    const centerBurst = reduced ? null : makeBurst(
      0.5, 0.49, standalone ? bursts.at(-1).start + 0.95 : CENTER_BURST_START, GOLD, amber, 1, 304
    );
    const textStart = centerBurst ? centerBurst.start + 0.30 : 0;
    let width = 0;
    let height = 0;
    let labels, previous, theme, letterSpark;
    let elapsed = 0;
    let textChimed = false;
    const render = (now) => {
      if (previous !== undefined) elapsed += Math.min(0.12, (now - previous) / 1000);
      previous = now;
      if (elapsed >= textStart + TEXT_SECONDS) {
        this.cancel();
        complete();
        return;
      }
      const w = this.canvas.clientWidth || window.innerWidth;
      const h = this.canvas.clientHeight || window.innerHeight;
      if (w !== width || h !== height) {
        width = w;
        height = h;
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        this.canvas.width = Math.round(w * dpr);
        this.canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        labels = layoutText(sender, message, w, h);
      }
      const selected = this.getTheme();
      if (selected !== theme) {
        theme = selected;
        letterSpark = sparkSprite(theme.accent);
        if (centerBurst) {
          centerBurst.color = theme.accent;
          centerBurst.sprite = letterSpark;
        }
      }
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, width, height);
      const age = elapsed - textStart;
      ctx.globalCompositeOperation = reduced ? 'source-over' : 'lighter';
      if (centerBurst) {
        for (const burst of bursts) {
          emitBurstSound(burst, elapsed, false, this.onSound);
          drawBurst(ctx, burst, elapsed, width, height);
        }
        const radius = Math.min(width * 0.47, height * 0.59, 460);
        emitBurstSound(centerBurst, elapsed, true, this.onSound);
        drawBurst(ctx, centerBurst, elapsed, width, height, radius);
      }
      if (age >= 0) {
        if (!textChimed) {
          textChimed = true;
          this.onSound('chime');
        }
        const ignition = reduced ? 1 : 0.48 + 0.52 * unit(age / 0.22);
        const alpha = ignition * unit((TEXT_SECONDS - age) / 1.05);
        drawBlessing(ctx, labels, width, age, alpha, reduced, theme, letterSpark);
      }
      this.frame = requestAnimationFrame(render);
    };
    this.frame = requestAnimationFrame(render);
  }
}
