// Player kits, stamina rings, First-Touch halos, pressing cover shadows, passing lanes, and 3D rising match ball.
import { BALL_PHYSICS, PITCH, PLAYER_TUNING } from './config.js';

export function drawTacticalOverlays(ctx, players, ball, tempo, homeControlId, inputAim, timeSec) {
  // 1. Pressing Trap & Cover Shadow indicator when coordinated press is active.
  if (tempo.activePressTrap) {
    const trap = tempo.activePressTrap;
    const target = players.find((p) => p.id === trap.targetId);
    if (target) {
      const accent = trap.team === 'home' ? 'rgba(56, 189, 248, 0.85)' : 'rgba(248, 113, 113, 0.78)';
      const fill = trap.team === 'home' ? 'rgba(56, 189, 248, 0.13)' : 'rgba(248, 113, 113, 0.12)';

      // Cover shadow wedge from presser blocking forward lane
      const dx = trap.coverToX - trap.coverFromX;
      const dy = trap.coverToY - trap.coverFromY;
      const ang = Math.atan2(dy, dx);
      ctx.save();
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(trap.coverFromX, trap.coverFromY);
      ctx.arc(trap.coverFromX, trap.coverFromY, 92, ang - 0.34, ang + 0.34);
      ctx.closePath();
      ctx.fill();

      // Dashed pinch lines from pressers to trapped ball-carrier
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      for (const pid of trap.presserIds) {
        const presser = players.find((p) => p.id === pid);
        if (!presser) continue;
        ctx.beginPath();
        ctx.moveTo(presser.x, presser.y);
        ctx.lineTo(target.x, target.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Target warning ring under trapped ball-carrier
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(target.x, target.y, PLAYER_TUNING.radius + 7 + Math.sin(timeSec * 10) * 1.5, 0, Math.PI * 2);
      ctx.stroke();

      // Compact tactical label beside trap
      ctx.fillStyle = 'rgba(11, 20, 27, 0.82)';
      ctx.fillRect(target.x - 36, target.y - 34, 72, 16);
      ctx.fillStyle = trap.team === 'home' ? '#7dd3fc' : '#fca5a5';
      ctx.font = '700 10px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PRESS TRAP', target.x, target.y - 26);
      ctx.restore();
    }
  }

  // 2. Passing Lane corridor & First-Touch Receiver Ring for human ball-carrier.
  const controlled = players.find((p) => p.id === homeControlId);
  if (controlled && ball.ownerId === controlled.id && tempo.activePassLane) {
    const lane = tempo.activePassLane;
    const good = lane.quality > 0.55;
    ctx.save();
    ctx.strokeStyle = good ? 'rgba(232, 185, 73, 0.62)' : 'rgba(248, 113, 113, 0.48)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(lane.fromX, lane.fromY);
    ctx.lineTo(lane.toX, lane.toY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Receiver highlight ring
    ctx.strokeStyle = good ? '#f6d57f' : '#fca5a5';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(lane.toX, lane.toY, PLAYER_TUNING.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Subtle aim vector cursor when human holds ball.
  if (controlled && ball.ownerId === controlled.id && inputAim) {
    const dx = inputAim.x - controlled.x;
    const dy = inputAim.y - controlled.y;
    const d = Math.hypot(dx, dy);
    if (d > 24) {
      const nx = dx / d;
      const ny = dy / d;
      const len = Math.min(72, d);
      ctx.save();
      ctx.strokeStyle = 'rgba(243, 246, 238, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(controlled.x + nx * 18, controlled.y + ny * 18);
      ctx.lineTo(controlled.x + nx * len, controlled.y + ny * len);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 4. Incoming pass target ring on pitch while a pass travels across the grass!
  if (ball.ownerId === null && ball.lastPassTargetId !== null && (ball.shotType === 'pass' || ball.shotType === 'through')) {
    const receiver = players.find((p) => p.id === ball.lastPassTargetId);
    if (receiver) {
      const pulse = 1 + Math.sin(timeSec * 12) * 0.14;
      ctx.save();
      ctx.strokeStyle = 'rgba(232, 185, 73, 0.85)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(receiver.x, receiver.y, (PLAYER_TUNING.radius + 7) * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(11, 20, 27, 0.78)';
      ctx.fillRect(receiver.x - 38, receiver.y - 33, 76, 15);
      ctx.fillStyle = '#f6d57f';
      ctx.font = '700 9.5px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('FIRST TOUCH', receiver.x, receiver.y - 25.5);
      ctx.restore();
    }
  }
}

export function drawPlayers(ctx, players, match, homeControlId, awayControlId, shotCharge, timeSec) {
  // Sort by Y for crisp broadcast depth layering.
  const ordered = [...players].sort((a, b) => a.y - b.y);

  for (const p of ordered) {
    const club = p.team === 'home' ? match.homeClub : match.awayClub;
    const isGK = p.role === 'GK';
    const kitPrimary = isGK ? club.gkPrimary : club.primary;
    const kitSecondary = isGK ? club.gkTrim : club.secondary;
    const isControlled = p.id === homeControlId || p.id === awayControlId;
    const r = PLAYER_TUNING.radius;

    // Ground contact shadow
    ctx.fillStyle = 'rgba(6, 14, 10, 0.38)';
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + 10, r * 0.95, r * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();

    // First-Touch luminous halo when player can fire a one-touch Tempo Chain action!
    if (p.firstTouchWindow > 0) {
      const frac = p.firstTouchWindow / PLAYER_TUNING.firstTouchWindowSec;
      ctx.strokeStyle = `rgba(245, 208, 92, ${0.45 + frac * 0.5})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y + 4, r + 9, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * frac);
      ctx.stroke();
    }

    // Active controlled player selection ring + stamina arc underfoot!
    if (isControlled) {
      const isP1 = p.id === homeControlId;
      const ringColor = isP1 ? '#e8b949' : '#38bdf8';

      // Outer tactical ring
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 7, r + 6, (r + 6) * 0.58, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Directional chevron on ring
      const cx = p.x + Math.cos(p.facing) * (r + 11);
      const cy = p.y + 7 + Math.sin(p.facing) * (r + 11) * 0.58;
      ctx.fillStyle = ringColor;
      ctx.beginPath();
      ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Stamina bar neatly under active player
      const stFrac = Math.max(0, Math.min(1, p.stamina / PLAYER_TUNING.staminaMax));
      const stColor = stFrac > 0.45 ? '#34d399' : stFrac > 0.22 ? '#f59e0b' : '#ef4444';
      ctx.fillStyle = 'rgba(10, 18, 24, 0.85)';
      ctx.fillRect(p.x - 16, p.y + 17, 32, 4.5);
      ctx.fillStyle = stColor;
      ctx.fillRect(p.x - 15, p.y + 18, 30 * stFrac, 2.5);

      // Rising shot charge arc when holding shoot!
      if (isP1 && shotCharge > 0.02) {
        const chargeColor = shotCharge > 0.62 ? '#f59e0b' : '#f8fafc';
        ctx.strokeStyle = chargeColor;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r + 10, -Math.PI * 0.75, -Math.PI * 0.75 + Math.PI * 1.5 * Math.min(1, shotCharge));
        ctx.stroke();
      }
    } else if (p.stamina < 38 || p.isPressing) {
      // Show compact stamina pill for pressing or tiring AI teammates so stamina depth reads across the pitch!
      const stFrac = Math.max(0, Math.min(1, p.stamina / PLAYER_TUNING.staminaMax));
      ctx.fillStyle = 'rgba(10, 18, 24, 0.7)';
      ctx.fillRect(p.x - 11, p.y + 15, 22, 3);
      ctx.fillStyle = stFrac > 0.35 ? '#34d399' : stFrac > 0.18 ? '#f59e0b' : '#ef4444';
      ctx.fillRect(p.x - 10.5, p.y + 15.5, 21 * stFrac, 2);
    }

    // Animated striding boots
    const spd = Math.hypot(p.vx, p.vy);
    const stride = spd > 20 ? Math.sin(p.stridePhase) * 4.5 : 0;
    const fx = Math.cos(p.facing);
    const fy = Math.sin(p.facing);
    const px = -fy;
    const py = fx;

    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(p.x + px * 4.5 + fx * stride, p.y + 7 + py * 4.5 + fy * stride * 0.5, 3.2, 0, Math.PI * 2);
    ctx.arc(p.x - px * 4.5 - fx * stride, p.y + 7 - py * 4.5 - fy * stride * 0.5, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Jersey torso / shoulders (high-contrast silhouette with crisp outline)
    ctx.save();
    ctx.translate(p.x, p.y);

    // Subtle diving lean for goalkeeper
    if (isGK && p.diveTimer > 0) {
      ctx.rotate(Math.sign(p.vy || 1) * 0.34);
    }

    // Sculpted athletic shoulders aligned perpendicular to facing direction
    const shoulderAngle = p.facing + Math.PI * 0.5;
    ctx.save();
    ctx.rotate(shoulderAngle);
    ctx.fillStyle = 'rgba(9, 15, 20, 0.88)';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.18, r * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = kitPrimary;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.08, r * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Main jersey torso circle
    ctx.fillStyle = kitPrimary;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
    ctx.fill();

    // Kit secondary sash / shoulder trim
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = kitSecondary;
    if (club.crestStyle === 'sash' && !isGK) {
      ctx.beginPath();
      ctx.moveTo(-r, -r * 0.35);
      ctx.lineTo(r * 0.35, -r);
      ctx.lineTo(r, r * 0.35);
      ctx.lineTo(-r * 0.35, r);
      ctx.closePath();
      ctx.fill();
    } else if (club.crestStyle === 'stripes' && !isGK) {
      ctx.fillRect(-r * 0.52, -r, r * 0.32, r * 2);
      ctx.fillRect(r * 0.2, -r, r * 0.32, r * 2);
    } else {
      ctx.fillRect(-r, -r, r * 2, r * 0.38);
    }
    ctx.restore();

    // Subtle athletic head/hair pip offset slightly forward along facing (keeps jersey number 100% readable)
    const headX = fx * (r * 0.58);
    const headY = fy * (r * 0.58) - 2.2;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(headX, headY, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = (p.id % 3 === 0) ? '#8d5524' : (p.id % 3 === 1) ? '#d9a77c' : '#e8be9e';
    ctx.beginPath();
    ctx.arc(headX, headY + 0.5, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Goalkeeper gloves accent (outstretched during diving save!)
    if (isGK) {
      const reachOut = p.diveTimer > 0 ? r + 4 : r - 1;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(fx * reachOut + px * 7, fy * reachOut + py * 7, 3.8, 0, Math.PI * 2);
      ctx.arc(fx * reachOut - px * 7, fy * reachOut - py * 7, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Readable squad number centered on jersey
    const isLightJersey = kitPrimary.toLowerCase() === '#eaf4fc' || kitPrimary.toLowerCase() === '#eab308' || kitPrimary.toLowerCase() === '#f2b705';
    ctx.fillStyle = isLightJersey ? '#0f172a' : '#ffffff';
    ctx.font = '900 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), -fx * 1.5, 1.5);

    ctx.restore();

    // Small nameplate above controlled player or ball carrier for broadcast authenticity
    if (isControlled || p.id === match.highlightPlayerId) {
      ctx.fillStyle = 'rgba(9, 16, 22, 0.78)';
      const label = `${p.num} ${p.name}`;
      ctx.font = '700 10px "Trebuchet MS", sans-serif';
      const tw = ctx.measureText(label).width + 10;
      ctx.fillRect(p.x - tw * 0.5, p.y - r - 17, tw, 13);
      ctx.fillStyle = '#f3f6ee';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, p.x, p.y - r - 10.5);
    }
  }
}

export function drawMatchBall(ctx, ball) {
  const heightOffset = ball.z * 0.96;
  const drawX = ball.x;
  const drawY = ball.y - heightOffset;
  const scale = 1.12 + Math.min(0.68, ball.z * 0.0165);
  const r = BALL_PHYSICS.radius * scale;

  // 1. Ground trajectory shadow & luminous flight trail (makes ground passes & rising shots unmistakable!).
  if (ball.trail.length > 1) {
    ctx.save();
    for (let i = 1; i < ball.trail.length; i++) {
      const a = ball.trail[i - 1];
      const b = ball.trail[i];
      const frac = i / ball.trail.length;
      if (b.z > 4) {
        ctx.strokeStyle = `rgba(6, 15, 10, ${frac * 0.30})`;
        ctx.lineWidth = 4 * frac;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // Elevated luminous ribbon (gold-white for rising shot, crisp bright ivory for zip pass, sky-blue for through loft)
      const isRising = b.type === 'rising' || b.type === 'shot';
      const isThrough = b.type === 'through';
      ctx.strokeStyle = isRising
        ? `rgba(255, 214, 92, ${frac * 0.92})`
        : isThrough
          ? `rgba(125, 211, 252, ${frac * 0.82})`
          : `rgba(248, 252, 244, ${frac * 0.78})`;
      ctx.lineWidth = (isRising ? 9.5 : 6.2) * frac;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - a.z * 0.96);
      ctx.lineTo(b.x, b.y - b.z * 0.96);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. Ground contact shadow (separates visibly below the ball as the shot rises!).
  const shadowScale = Math.max(0.55, 1 - ball.z * 0.008);
  const shadowAlpha = Math.max(0.22, 0.50 - ball.z * 0.005);
  ctx.fillStyle = `rgba(5, 12, 8, ${shadowAlpha})`;
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 4, BALL_PHYSICS.radius * 1.12 * shadowScale, BALL_PHYSICS.radius * 0.65 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle vertical drop-line when ball is high in the air so elevation reads instantaneously in still frames!
  if (ball.z > 10) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(ball.x, ball.y);
    ctx.lineTo(drawX, drawY + r);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 3. Classic high-contrast patterned football (reads sharply at high speed & thumbnail size).
  ctx.save();
  ctx.translate(drawX, drawY);

  // Outer contrast stroke
  ctx.fillStyle = '#0c141a';
  ctx.beginPath();
  ctx.arc(0, 0, r + 1.3, 0, Math.PI * 2);
  ctx.fill();

  // Base white leather sphere gradient
  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.15, 0, 0, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.7, '#eef2ec');
  grad.addColorStop(1, '#c7d2cc');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Rotating dark pentagon patches
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(ball.rollAngle);
  ctx.fillStyle = '#18222c';
  // Center pentagon
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const px = Math.cos(a) * r * 0.38;
    const py = Math.sin(a) * r * 0.38;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  // Perimeter patches
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.32;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();

  // 4. Crisp live shot-telemetry tag when a rising shot is screaming toward goal!
  if ((ball.shotType === 'rising' || ball.shotType === 'shot') && ball.shotSpeedKmh >= 72 && !ball.inGoalSide && Math.hypot(ball.vx, ball.vy) > 280) {
    const tag = ball.z > 14 ? `RISING SHOT  ${ball.shotSpeedKmh} KM/H` : `${ball.shotSpeedKmh} KM/H`;
    ctx.save();
    ctx.font = '800 10px "Trebuchet MS", sans-serif';
    const tw = ctx.measureText(tag).width + 12;
    const tx = Math.max(PITCH.left + 10, Math.min(PITCH.right - tw - 10, drawX - tw * 0.5));
    const ty = Math.max(PITCH.top + 8, drawY - r - 22);
    ctx.fillStyle = 'rgba(11, 20, 27, 0.86)';
    ctx.fillRect(tx, ty, tw, 16);
    ctx.strokeStyle = 'rgba(232, 185, 73, 0.85)';
    ctx.lineWidth = 1;
    ctx.strokeRect(tx, ty, tw, 16);
    ctx.fillStyle = '#f8df8c';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, tx + tw * 0.5, ty + 8.5);
    ctx.restore();
  }
}
