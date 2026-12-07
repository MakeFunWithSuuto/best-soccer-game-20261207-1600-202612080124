// Broadcast scoreboard bug, club crests, Tempo Chain meter, bottom tactical tray, and GOAL! banner.
import { CANVAS_HEIGHT, CANVAS_WIDTH, PLAYER_TUNING } from './config.js';
import { SHAPE_LIST } from './formations.js';
import { getMatchClockDisplay } from './matchRules.js';

export function drawClubCrest(ctx, x, y, radius, club) {
  ctx.save();
  ctx.translate(x, y);

  // Shield outline
  ctx.beginPath();
  ctx.moveTo(0, -radius);
  ctx.lineTo(radius * 0.88, -radius * 0.62);
  ctx.lineTo(radius * 0.78, radius * 0.35);
  ctx.lineTo(0, radius);
  ctx.lineTo(-radius * 0.78, radius * 0.35);
  ctx.lineTo(-radius * 0.88, -radius * 0.62);
  ctx.closePath();

  ctx.fillStyle = club.primary;
  ctx.fill();
  ctx.save();
  ctx.clip();

  ctx.fillStyle = club.secondary;
  if (club.crestStyle === 'sash') {
    ctx.beginPath();
    ctx.moveTo(-radius, -radius * 0.25);
    ctx.lineTo(radius * 0.25, -radius);
    ctx.lineTo(radius, radius * 0.25);
    ctx.lineTo(-radius * 0.25, radius);
    ctx.closePath();
    ctx.fill();
  } else if (club.crestStyle === 'chevron') {
    ctx.beginPath();
    ctx.moveTo(-radius, -radius * 0.1);
    ctx.lineTo(0, radius * 0.45);
    ctx.lineTo(radius, -radius * 0.1);
    ctx.lineTo(radius, radius * 0.25);
    ctx.lineTo(0, radius * 0.78);
    ctx.lineTo(-radius, radius * 0.25);
    ctx.closePath();
    ctx.fill();
  } else if (club.crestStyle === 'stripes') {
    ctx.fillRect(-radius * 0.45, -radius, radius * 0.3, radius * 2);
    ctx.fillRect(radius * 0.15, -radius, radius * 0.3, radius * 2);
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.strokeStyle = '#f3f6ee';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

export function drawBroadcastHud(ctx, match, tempo, players, homeControlId, shotCharge, isReplay) {
  const clockInfo = getMatchClockDisplay(match);

  // --- 1. TOP BROADCAST SCOREBOARD BUG (cleanly framed in top stadium apron, zero pitch occlusion) ---
  const bugX = 82;
  const bugY = 11;
  const bugW = 472;
  const bugH = 44;

  ctx.save();
  ctx.fillStyle = 'rgba(10, 18, 25, 0.93)';
  ctx.beginPath();
  ctx.roundRect(bugX, bugY, bugW, bugH, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(243, 246, 238, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Brand accent bar on left edge
  ctx.fillStyle = '#e8b949';
  ctx.fillRect(bugX, bugY + 6, 4, bugH - 12);

  // Home team crest & code
  drawClubCrest(ctx, bugX + 24, bugY + 22, 12, match.homeClub);
  ctx.fillStyle = '#f3f6ee';
  ctx.font = '800 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(match.homeClub.code, bugX + 42, bugY + 23);

  // Score pill
  ctx.fillStyle = '#182835';
  ctx.beginPath();
  ctx.roundRect(bugX + 84, bugY + 7, 78, 30, 5);
  ctx.fill();
  ctx.fillStyle = '#f6d57f';
  ctx.font = '900 20px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${match.homeScore} - ${match.awayScore}`, bugX + 123, bugY + 23);

  // Away team code & crest
  ctx.fillStyle = '#f3f6ee';
  ctx.font = '800 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(match.awayClub.code, bugX + 204, bugY + 23);
  drawClubCrest(ctx, bugX + 222, bugY + 22, 12, match.awayClub);

  // Divider
  ctx.strokeStyle = 'rgba(243, 246, 238, 0.16)';
  ctx.beginPath();
  ctx.moveTo(bugX + 244, bugY + 8);
  ctx.lineTo(bugX + 244, bugY + 36);
  ctx.stroke();

  // Half badge + Live Match Clock + Stoppage time
  ctx.fillStyle = match.phase === 'fulltime' ? '#e8b949' : '#2ea15a';
  ctx.beginPath();
  ctx.roundRect(bugX + 254, bugY + 11, 38, 22, 4);
  ctx.fill();
  ctx.fillStyle = '#0b141a';
  ctx.font = '900 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(clockInfo.halfLabel, bugX + 273, bugY + 22.5);

  ctx.fillStyle = '#f3f6ee';
  ctx.font = '800 17px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(clockInfo.clock, bugX + 301, bugY + 23);

  if (clockInfo.stoppage) {
    ctx.fillStyle = '#f59e0b';
    ctx.font = '800 12.5px "Trebuchet MS", sans-serif';
    ctx.fillText(clockInfo.stoppage, bugX + 354, bugY + 23);
  }

  // Mini live possession readout inside scoreboard right corner
  const totalPoss = match.stats.homePossessionSec + match.stats.awayPossessionSec;
  const homePoss = totalPoss > 0.5 ? Math.round((match.stats.homePossessionSec / totalPoss) * 100) : 50;
  ctx.fillStyle = '#9eb0bd';
  ctx.font = '700 10.5px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`POSS ${homePoss}%`, bugX + bugW - 12, bugY + 23);

  // --- 2. TOP-RIGHT TEMPO CHAIN & STADIUM / CUP BADGE ---
  const rightX = CANVAS_WIDTH - 82;
  const activeChain = tempo.homeChain;
  const chainW = 248;
  ctx.fillStyle = 'rgba(10, 18, 25, 0.92)';
  ctx.beginPath();
  ctx.roundRect(rightX - chainW, bugY, chainW, bugH, 7);
  ctx.fill();
  ctx.strokeStyle = activeChain >= 2 ? 'rgba(232, 185, 73, 0.72)' : 'rgba(243, 246, 238, 0.2)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = activeChain >= 2 ? '#f6d57f' : '#9eb0bd';
  ctx.font = '800 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  const modeTag = match.mode === 'cup' && match.cup
    ? match.cup.rounds[match.cup.roundIndex].stage.toUpperCase()
    : match.mode === 'drill' && match.drillState
      ? `DRILL ${match.drillIndex + 1}/6`
      : 'TEMPO CHAIN';
  ctx.fillText(modeTag, rightX - chainW + 12, bugY + 14);

  // 5 Tempo Chain pips
  for (let i = 0; i < 5; i++) {
    const px = rightX - chainW + 12 + i * 24;
    ctx.fillStyle = i < activeChain ? '#e8b949' : 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.roundRect(px, bugY + 24, 19, 9, 3);
    ctx.fill();
  }

  ctx.fillStyle = activeChain >= 2 ? '#fff4cc' : '#cbd5e1';
  ctx.font = '900 12.5px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(activeChain > 0 ? `${activeChain}x ONE-TOUCH` : 'BUILD PLAY', rightX - 12, bugY + 28);

  // Floating Tempo / Drill banner centered cleanly in the gap between scoreboard & Tempo Chain box
  const centerGapMid = (bugX + bugW + (rightX - chainW)) * 0.5;
  if (tempo.lastBannerTimer > 0 && tempo.lastBannerText) {
    const bw = 216;
    const bx = centerGapMid - bw * 0.5;
    ctx.fillStyle = 'rgba(232, 185, 73, 0.96)';
    ctx.beginPath();
    ctx.roundRect(bx, bugY + 8, bw, 28, 14);
    ctx.fill();
    ctx.fillStyle = '#0d151b';
    ctx.font = '900 12px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(tempo.lastBannerText, centerGapMid, bugY + 22.5);
  } else if (match.mode === 'drill' && match.drillState) {
    const bw = 260;
    const bx = centerGapMid - bw * 0.5;
    ctx.fillStyle = 'rgba(13, 25, 34, 0.94)';
    ctx.beginPath();
    ctx.roundRect(bx, bugY + 4, bw, 36, 6);
    ctx.fill();
    ctx.strokeStyle = '#e8b949';
    ctx.stroke();
    ctx.fillStyle = '#f6d57f';
    ctx.font = '800 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(match.drillState.title, centerGapMid, bugY + 15);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 10px "Trebuchet MS", sans-serif';
    ctx.fillText(match.drillState.progressText, centerGapMid, bugY + 30);
  }

  // --- 3. BOTTOM BROADCAST TRAY (over south stand apron, keeps pitch 100% clear) ---
  const trayX = 76;
  const trayW = CANVAS_WIDTH - 152;
  const trayY = CANVAS_HEIGHT - 56;
  const trayH = 44;
  ctx.fillStyle = 'rgba(10, 18, 25, 0.93)';
  ctx.beginPath();
  ctx.roundRect(trayX, trayY, trayW, trayH, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(243, 246, 238, 0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Left: Active Player Card + Non-overlapping Stamina & Shot Gauges
  const active = players.find((p) => p.id === homeControlId) ?? players[1];
  if (active) {
    ctx.fillStyle = match.homeClub.primary;
    ctx.beginPath();
    ctx.roundRect(trayX + 10, trayY + 7, 30, 30, 5);
    ctx.fill();
    ctx.fillStyle = match.homeClub.primary === '#eaf4fc' || match.homeClub.primary === '#eab308' ? '#0f172a' : '#ffffff';
    ctx.font = '900 14px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(active.num), trayX + 25, trayY + 23);

    ctx.fillStyle = '#f3f6ee';
    ctx.font = '800 12.5px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(active.name, trayX + 48, trayY + 16);

    ctx.fillStyle = '#9eb0bd';
    ctx.font = '700 10px "Trebuchet MS", sans-serif';
    ctx.fillText(active.role, trayX + 48, trayY + 31);

    // Separate dedicated gauge column cleanly to the right of player name
    const gaugeX = trayX + 148;
    const stFrac = Math.max(0, Math.min(1, active.stamina / PLAYER_TUNING.staminaMax));

    ctx.fillStyle = '#9eb0bd';
    ctx.font = '700 9.5px "Trebuchet MS", sans-serif';
    ctx.fillText('SHOT', gaugeX, trayY + 15);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath();
    ctx.roundRect(gaugeX + 36, trayY + 11, 78, 7, 3.5);
    ctx.fill();
    if (shotCharge > 0.01) {
      ctx.fillStyle = shotCharge > 0.65 ? '#f59e0b' : '#e8b949';
      ctx.beginPath();
      ctx.roundRect(gaugeX + 36, trayY + 11, 78 * Math.min(1, shotCharge), 7, 3.5);
      ctx.fill();
    }

    ctx.fillStyle = '#9eb0bd';
    ctx.fillText('STAM', gaugeX, trayY + 30);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath();
    ctx.roundRect(gaugeX + 36, trayY + 26, 78, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = stFrac > 0.45 ? '#34d399' : stFrac > 0.22 ? '#f59e0b' : '#ef4444';
    ctx.beginPath();
    ctx.roundRect(gaugeX + 36, trayY + 26, 78 * stFrac, 7, 3.5);
    ctx.fill();
  }

  // Center: Tactical Shape Switcher (`[1] 2-2-2 Press` `[2] 2-2-2 Tempo` `[3] 3-2-1 Counter`)
  const shapeStartX = trayX + 278;
  for (let i = 0; i < SHAPE_LIST.length; i++) {
    const sh = SHAPE_LIST[i];
    const selected = match.homeShape === sh.id;
    const sx = shapeStartX + i * 116;
    ctx.fillStyle = selected ? 'rgba(232, 185, 73, 0.22)' : 'rgba(255, 255, 255, 0.04)';
    ctx.beginPath();
    ctx.roundRect(sx, trayY + 8, 110, 28, 5);
    ctx.fill();
    ctx.strokeStyle = selected ? '#e8b949' : 'rgba(255, 255, 255, 0.14)';
    ctx.stroke();

    ctx.fillStyle = selected ? '#fff1c1' : '#9eb0bd';
    ctx.font = '800 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    const code = match.teamSize === 11 ? sh.code11 : sh.code7;
    ctx.fillText(`[${sh.key}] ${code}`, sx + 55, trayY + 22.5);
  }

  // Right: Live Match Commentary + Cleanly Fitted Control Legend
  const commX = shapeStartX + 356;
  const maxCommW = trayX + trayW - commX - 12;
  ctx.fillStyle = '#e8f0f6';
  ctx.font = '700 11.5px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(match.commentary, commX, trayY + 16, maxCommW);

  ctx.fillStyle = '#8fa4b3';
  ctx.font = '700 10px "Trebuchet MS", sans-serif';
  ctx.fillText('WASD Move • Click Pass / Hold Shot • R-Click Through / Press • Shift Sprint • Q Switch', commX, trayY + 32, maxCommW);

  // --- 4. ELECTRIFYING GOAL! BROADCAST LOWER-THIRD BANNER ---
  if (match.phase === 'goal' && match.goalBanner) {
    const g = match.goalBanner;
    const bw = 720;
    const bh = 84;
    const bx = CANVAS_WIDTH * 0.5 - bw * 0.5;
    const by = CANVAS_HEIGHT - 166;

    ctx.fillStyle = 'rgba(9, 17, 24, 0.95)';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 9);
    ctx.fill();
    ctx.strokeStyle = g.club.primary;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Accent strip
    ctx.fillStyle = g.club.primary;
    ctx.beginPath();
    ctx.roundRect(bx, by, 148, bh, [9, 0, 0, 9]);
    ctx.fill();

    ctx.fillStyle = g.club.primary === '#eaf4fc' || g.club.primary === '#eab308' ? '#0f172a' : '#ffffff';
    ctx.font = '900 32px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GOAL!', bx + 74, by + 36);
    ctx.font = '800 13px "Trebuchet MS", sans-serif';
    ctx.fillText(`${g.club.code}  ${g.minute}'`, bx + 74, by + 63);

    // Scorer & shot telemetry
    drawClubCrest(ctx, bx + 178, by + 42, 18, g.club);
    ctx.fillStyle = '#f8faf8';
    ctx.font = '900 22px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(g.scorerName, bx + 208, by + 31);

    ctx.fillStyle = '#f6d57f';
    ctx.font = '800 12.5px "Trebuchet MS", sans-serif';
    const subParts = [];
    if (g.assistName) subParts.push(`Assist: ${g.assistName}`);
    if (g.speedKmh > 0) subParts.push(`${g.speedKmh} KM/H ${g.rising ? 'RISING TOP-CORNER' : 'STRIKE'}`);
    if (g.tempoChain >= 2) subParts.push(`${g.tempoChain}x TEMPO CHAIN`);
    ctx.fillText(subParts.join('  •  ') || g.club.name, bx + 208, by + 57, bw - 224);
  }

  // --- 5. REPLAY WATERMARK ---
  if (isReplay) {
    ctx.fillStyle = 'rgba(220, 38, 38, 0.92)';
    ctx.beginPath();
    ctx.roundRect(CANVAS_WIDTH * 0.5 - 78, 72, 156, 26, 13);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 12px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('● INSTANT REPLAY', CANVAS_WIDTH * 0.5, 85.5);
  }

  ctx.restore();
}
