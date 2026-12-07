// Offscreen-cached European floodlight stadium pitch, chalk markings, advertising boards, and corner flags.
import { CANVAS_HEIGHT, CANVAS_WIDTH, PITCH } from './config.js';

const pitchCache = new Map();

function buildStaticStadiumLayer(stadium) {
  const off = document.createElement('canvas');
  off.width = CANVAS_WIDTH;
  off.height = CANVAS_HEIGHT;
  const ctx = off.getContext('2d');

  // 1. Outer stadium architecture & tiered concrete stands.
  ctx.fillStyle = stadium.bowlBg;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Stand terrace ledges (north, south, west, east)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  for (let r = 0; r < 3; r++) {
    ctx.fillRect(72, 10 + r * 15, CANVAS_WIDTH - 144, 11);
    ctx.fillRect(72, 650 + r * 15, CANVAS_WIDTH - 144, 11);
  }
  for (let c = 0; c < 3; c++) {
    ctx.fillRect(10 + c * 16, 76, 12, CANVAS_HEIGHT - 152);
    ctx.fillRect(CANVAS_WIDTH - 58 + c * 16, 76, 12, CANVAS_HEIGHT - 152);
  }

  // Concrete stadium fascia / balustrade rim
  ctx.fillStyle = '#1d2b36';
  ctx.fillRect(66, 60, CANVAS_WIDTH - 132, CANVAS_HEIGHT - 120);

  // Dark turf surround apron
  ctx.fillStyle = stadium.apron;
  ctx.fillRect(72, 66, CANVAS_WIDTH - 144, CANVAS_HEIGHT - 132);

  // Advertising LED boards along North & South touchlines (original fictional sponsors)
  const boardH = 14;
  const sponsors = stadium.sponsors ?? ['CHALKLINE XI', 'FLOODLIGHT CUP', 'TEMPO PRESS'];
  const segCount = sponsors.length;
  const segW = PITCH.width / segCount;
  for (let i = 0; i < segCount; i++) {
    const bx = PITCH.left + i * segW;
    const isAlt = i % 2 === 0;
    for (const by of [PITCH.top - 22, PITCH.bottom + 8]) {
      ctx.fillStyle = isAlt ? '#13232f' : '#1b3142';
      ctx.fillRect(bx + 2, by, segW - 4, boardH);
      ctx.strokeStyle = isAlt ? 'rgba(232, 185, 73, 0.55)' : 'rgba(243, 246, 238, 0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 2, by, segW - 4, boardH);
      ctx.fillStyle = isAlt ? '#f2d079' : '#d6e3eb';
      ctx.font = '700 9px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sponsors[i], bx + segW * 0.5, by + boardH * 0.5 + 0.5);
    }
  }

  // 2. Lush mowed grass stripes inside the playing pitch.
  const stripeCount = 12;
  const stripeW = PITCH.width / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? stadium.turfLight : stadium.turfDark;
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 0.6, PITCH.height);
  }

  // Subtle organic turf grain & goalmouth wear patches (so it feels real, never flat paint).
  for (let i = 0; i < 1600; i++) {
    const gx = PITCH.left + ((i * 7919) % Math.floor(PITCH.width));
    const gy = PITCH.top + ((i * 104729) % Math.floor(PITCH.height));
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.028)' : 'rgba(0, 0, 0, 0.032)';
    ctx.fillRect(gx, gy, 2, 2);
  }
  for (const gx of [PITCH.left + 26, PITCH.right - 26]) {
    const wear = ctx.createRadialGradient(gx, PITCH.cy, 8, gx, PITCH.cy, 54);
    wear.addColorStop(0, 'rgba(130, 110, 62, 0.16)');
    wear.addColorStop(1, 'rgba(130, 110, 62, 0)');
    ctx.fillStyle = wear;
    ctx.beginPath();
    ctx.arc(gx, PITCH.cy, 54, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Crisp Chalk Markings (touchlines, goal lines, halfway, center circle, boxes, D-arcs, penalty spots, corners).
  ctx.strokeStyle = 'rgba(244, 248, 240, 0.92)';
  ctx.fillStyle = 'rgba(244, 248, 240, 0.94)';
  ctx.lineWidth = 2.4;

  // Outer pitch boundary
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);

  // Halfway line & center circle
  ctx.beginPath();
  ctx.moveTo(PITCH.cx, PITCH.top);
  ctx.lineTo(PITCH.cx, PITCH.bottom);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, PITCH.centerCircleRadius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 4.2, 0, Math.PI * 2);
  ctx.fill();

  // Left & right penalty boxes + 6-yard goal areas + penalty spots + penalty D-arcs
  // Left side
  ctx.strokeRect(PITCH.left, PITCH.cy - PITCH.penaltyHalfHeight, PITCH.penaltyWidth, PITCH.penaltyHalfHeight * 2);
  ctx.strokeRect(PITCH.left, PITCH.cy - PITCH.sixYardHalfHeight, PITCH.sixYardWidth, PITCH.sixYardHalfHeight * 2);
  ctx.beginPath();
  ctx.arc(PITCH.left + PITCH.penaltySpotOffset, PITCH.cy, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(PITCH.left + PITCH.penaltySpotOffset, PITCH.cy, 68, -0.74, 0.74);
  ctx.stroke();

  // Right side
  ctx.strokeRect(
    PITCH.right - PITCH.penaltyWidth,
    PITCH.cy - PITCH.penaltyHalfHeight,
    PITCH.penaltyWidth,
    PITCH.penaltyHalfHeight * 2
  );
  ctx.strokeRect(
    PITCH.right - PITCH.sixYardWidth,
    PITCH.cy - PITCH.sixYardHalfHeight,
    PITCH.sixYardWidth,
    PITCH.sixYardHalfHeight * 2
  );
  ctx.beginPath();
  ctx.arc(PITCH.right - PITCH.penaltySpotOffset, PITCH.cy, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(PITCH.right - PITCH.penaltySpotOffset, PITCH.cy, 68, Math.PI - 0.74, Math.PI + 0.74);
  ctx.stroke();

  // Four corner arcs
  const cr = PITCH.cornerArcRadius;
  ctx.beginPath();
  ctx.arc(PITCH.left, PITCH.top, cr, 0, Math.PI * 0.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.right, PITCH.top, cr, Math.PI * 0.5, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.right, PITCH.bottom, cr, Math.PI, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.left, PITCH.bottom, cr, Math.PI * 1.5, Math.PI * 2);
  ctx.stroke();

  // Technical area dugouts (home left, away right along north apron)
  for (const dx of [PITCH.cx - 160, PITCH.cx + 50]) {
    ctx.fillStyle = 'rgba(15, 25, 34, 0.72)';
    ctx.fillRect(dx, PITCH.top - 22, 110, 14);
    ctx.strokeStyle = 'rgba(243, 246, 238, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(dx, PITCH.top - 22, 110, 14);
  }

  // 4. Soft four-corner floodlight warmth cones over the pitch.
  const corners = [
    [PITCH.left, PITCH.top],
    [PITCH.right, PITCH.top],
    [PITCH.left, PITCH.bottom],
    [PITCH.right, PITCH.bottom],
  ];
  for (const [fx, fy] of corners) {
    const beam = ctx.createRadialGradient(fx, fy, 12, fx, fy, 420);
    beam.addColorStop(0, stadium.lightTint);
    beam.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = beam;
    ctx.fillRect(PITCH.left - 30, PITCH.top - 30, PITCH.width + 60, PITCH.height + 60);
  }

  // Subtle vignette at outer bowl edges to frame the lit green pitch.
  const vig = ctx.createRadialGradient(PITCH.cx, PITCH.cy, 290, PITCH.cx, PITCH.cy, 720);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(5, 10, 14, 0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  return off;
}

export function drawPitchAndStadium(ctx, stadium, timeSec) {
  let cached = pitchCache.get(stadium.id);
  if (!cached) {
    cached = buildStaticStadiumLayer(stadium);
    pitchCache.set(stadium.id, cached);
  }
  ctx.drawImage(cached, 0, 0);

  // Animated fluttering corner flags!
  const flagCorners = [
    [PITCH.left, PITCH.top],
    [PITCH.right, PITCH.top],
    [PITCH.left, PITCH.bottom],
    [PITCH.right, PITCH.bottom],
  ];
  for (let i = 0; i < flagCorners.length; i++) {
    const [cx, cy] = flagCorners[i];
    const wave = Math.sin(timeSec * 6.5 + i * 1.4) * 3.5;
    ctx.strokeStyle = '#f3f6ee';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy - 14);
    ctx.stroke();

    ctx.fillStyle = '#e8b949';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 14);
    ctx.lineTo(cx + 10, cy - 11 + wave * 0.45);
    ctx.lineTo(cx, cy - 7);
    ctx.closePath();
    ctx.fill();
  }
}
