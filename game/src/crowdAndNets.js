// Reactive stadium crowd simulation, confetti/flash eruptions, turf spray particles, and spring-mass goal nets.
import { CANVAS_HEIGHT, CANVAS_WIDTH, PITCH } from './config.js';

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createStadiumAtmosphere(homeClub, awayClub, seed = 42) {
  const rand = seededRand(seed);
  const spectators = [];

  const neutralColors = ['#334155', '#475569', '#64748b', '#1e293b', '#94a3b8'];

  const pickColor = (teamBias) => {
    const r = rand();
    if (teamBias === 'home') {
      if (r < 0.62) return homeClub.primary;
      if (r < 0.80) return homeClub.secondary;
      return neutralColors[Math.floor(rand() * neutralColors.length)];
    }
    if (teamBias === 'away') {
      if (r < 0.58) return awayClub.primary;
      if (r < 0.78) return awayClub.secondary;
      return neutralColors[Math.floor(rand() * neutralColors.length)];
    }
    if (r < 0.36) return homeClub.primary;
    if (r < 0.64) return awayClub.primary;
    return neutralColors[Math.floor(rand() * neutralColors.length)];
  };

  // North stand (top rows, y: 12..56)
  for (let row = 0; row < 3; row++) {
    const y = 16 + row * 14;
    for (let x = 96; x <= CANVAS_WIDTH - 96; x += 15) {
      const bias = x < CANVAS_WIDTH * 0.56 ? 'home' : 'away';
      spectators.push({
        x: x + (rand() - 0.5) * 5,
        y: y + (rand() - 0.5) * 2.5,
        team: bias,
        shirt: pickColor(bias),
        scarf: bias === 'home' ? homeClub.secondary : awayClub.secondary,
        hasScarf: rand() < 0.42,
        phase: rand() * Math.PI * 2,
        jumpOffset: 0,
        stand: 'north',
      });
    }
  }

  // South stand (bottom rows, y: 652..704)
  for (let row = 0; row < 3; row++) {
    const y = 656 + row * 15;
    for (let x = 96; x <= CANVAS_WIDTH - 96; x += 15) {
      const bias = x < CANVAS_WIDTH * 0.52 ? 'home' : 'away';
      spectators.push({
        x: x + (rand() - 0.5) * 5,
        y: y + (rand() - 0.5) * 2.5,
        team: bias,
        shirt: pickColor(bias),
        scarf: bias === 'home' ? homeClub.primary : awayClub.primary,
        hasScarf: rand() < 0.38,
        phase: rand() * Math.PI * 2,
        jumpOffset: 0,
        stand: 'south',
      });
    }
  }

  // West stand (behind left goal — passionate home terrace, x: 14..60)
  for (let col = 0; col < 3; col++) {
    const x = 18 + col * 16;
    for (let y = 96; y <= 610; y += 16) {
      spectators.push({
        x: x + (rand() - 0.5) * 3,
        y: y + (rand() - 0.5) * 4,
        team: 'home',
        shirt: pickColor('home'),
        scarf: homeClub.secondary,
        hasScarf: rand() < 0.55,
        phase: rand() * Math.PI * 2,
        jumpOffset: 0,
        stand: 'west',
      });
    }
  }

  // East stand (behind right goal — away + home end, x: 1220..1266)
  for (let col = 0; col < 3; col++) {
    const x = 1222 + col * 16;
    for (let y = 96; y <= 610; y += 16) {
      spectators.push({
        x: x + (rand() - 0.5) * 3,
        y: y + (rand() - 0.5) * 4,
        team: 'away',
        shirt: pickColor('away'),
        scarf: awayClub.secondary,
        hasScarf: rand() < 0.55,
        phase: rand() * Math.PI * 2,
        jumpOffset: 0,
        stand: 'east',
      });
    }
  }

  // Spring-mass net nodes along back of left and right goals (9 vertical nodes each).
  const makeNetNodes = () => Array.from({ length: 9 }, () => ({ disp: 0, vel: 0 }));

  const rainDrops = Array.from({ length: 120 }, () => ({
    x: rand() * CANVAS_WIDTH,
    y: rand() * CANVAS_HEIGHT,
    len: 10 + rand() * 14,
    speed: 480 + rand() * 220,
  }));

  return {
    spectators,
    excitement: 0.12, // 0..1 baseline -> 1.0 full goal eruption
    eruptingTeam: null,
    eruptionTimer: 0,
    waveAngle: 0,
    confetti: [],
    flashes: [],
    particles: [],
    rainDrops,
    nets: {
      left: makeNetNodes(),
      right: makeNetNodes(),
    },
  };
}

export function triggerNetImpact(atmo, side, impactY, force = 1) {
  const nodes = atmo.nets[side];
  if (!nodes) return;
  const goalTop = PITCH.cy - PITCH.goalHalfWidth;
  const goalHeight = PITCH.goalHalfWidth * 2;
  const norm = Math.max(0, Math.min(1, (impactY - goalTop) / goalHeight));
  const centerIdx = norm * (nodes.length - 1);

  for (let i = 0; i < nodes.length; i++) {
    const dist = Math.abs(i - centerIdx);
    const falloff = Math.max(0, 1 - dist / 3.2);
    nodes[i].vel += falloff * 185 * force;
  }
}

export function triggerCrowdGoalEruption(atmo, scoringTeam, club) {
  atmo.excitement = 1.0;
  atmo.eruptingTeam = scoringTeam;
  atmo.eruptionTimer = 3.2;

  // Burst club-colored confetti along all 4 stands!
  const colors = [club.primary, club.secondary, '#e8b949', '#ffffff'];
  for (let i = 0; i < 110; i++) {
    const standPick = i % 4;
    let x = 100 + Math.random() * (CANVAS_WIDTH - 200);
    let y = 30;
    let vx = (Math.random() - 0.5) * 90;
    let vy = 25 + Math.random() * 80;
    if (standPick === 1) {
      y = CANVAS_HEIGHT - 36;
      vy = -(35 + Math.random() * 85);
    } else if (standPick === 2) {
      x = 34;
      y = 95 + Math.random() * 510;
      vx = 45 + Math.random() * 90;
      vy = (Math.random() - 0.5) * 70;
    } else if (standPick === 3) {
      x = CANVAS_WIDTH - 34;
      y = 95 + Math.random() * 510;
      vx = -(45 + Math.random() * 90);
      vy = (Math.random() - 0.5) * 70;
    }
    atmo.confetti.push({
      x,
      y,
      vx,
      vy,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 10,
      size: 4 + Math.random() * 4.5,
      color: colors[i % colors.length],
      life: 1.6 + Math.random() * 1.4,
      maxLife: 3.0,
    });
  }

  // Camera flashbulbs sparkling across the stands!
  for (let i = 0; i < 28; i++) {
    const spec = atmo.spectators[Math.floor(Math.random() * atmo.spectators.length)];
    atmo.flashes.push({
      x: spec.x,
      y: spec.y,
      radius: 10 + Math.random() * 14,
      life: 0.25 + Math.random() * 0.45,
      maxLife: 0.7,
    });
  }
}

export function spawnTurfSpray(atmo, x, y, dirX, dirY, count = 8, color = '#56b870') {
  for (let i = 0; i < count; i++) {
    const spread = (Math.random() - 0.5) * 1.1;
    const baseAngle = Math.atan2(dirY, dirX) + spread;
    const spd = 45 + Math.random() * 110;
    atmo.particles.push({
      x,
      y,
      vx: Math.cos(baseAngle) * spd,
      vy: Math.sin(baseAngle) * spd,
      size: 2 + Math.random() * 2.5,
      color,
      life: 0.28 + Math.random() * 0.22,
      maxLife: 0.5,
    });
  }
}

export function stepStadiumAtmosphere(atmo, ball, dt, timeSec, weather) {
  atmo.waveAngle += dt * (atmo.eruptionTimer > 0 ? 11 : 2.6);

  // Anticipation builds when ball enters either penalty box at speed!
  const inDangerZone = ball.x < PITCH.left + PITCH.penaltyWidth + 40 || ball.x > PITCH.right - PITCH.penaltyWidth - 40;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const targetExcitement = atmo.eruptionTimer > 0
    ? 1.0
    : inDangerZone && ballSpeed > 260
      ? 0.68
      : inDangerZone
        ? 0.35
        : 0.14;

  atmo.excitement += (targetExcitement - atmo.excitement) * Math.min(1, dt * 4.5);

  if (atmo.eruptionTimer > 0) {
    atmo.eruptionTimer = Math.max(0, atmo.eruptionTimer - dt);
    if (Math.random() < dt * 16) {
      const spec = atmo.spectators[Math.floor(Math.random() * atmo.spectators.length)];
      atmo.flashes.push({ x: spec.x, y: spec.y, radius: 12 + Math.random() * 12, life: 0.3, maxLife: 0.3 });
    }
  }

  // Update spectator jump offsets.
  for (const s of atmo.spectators) {
    const cheering = atmo.eruptionTimer > 0 && (!atmo.eruptingTeam || s.team === atmo.eruptingTeam);
    const amp = cheering ? 7.5 : atmo.excitement * 3.8;
    const freq = cheering ? 11.5 : 3.2;
    const wave = Math.sin(timeSec * freq + s.phase + s.x * 0.012);
    s.jumpOffset = Math.max(0, wave) * amp;
  }

  // Spring-mass net physics.
  for (const side of ['left', 'right']) {
    const nodes = atmo.nets[side];
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const spring = -140 * n.disp;
      const damp = -9.5 * n.vel;
      let neighbor = 0;
      if (i > 0) neighbor += (nodes[i - 1].disp - n.disp) * 55;
      if (i < nodes.length - 1) neighbor += (nodes[i + 1].disp - n.disp) * 55;
      n.vel += (spring + damp + neighbor) * dt;
    }
    for (const n of nodes) {
      n.disp += n.vel * dt;
      n.disp = Math.max(-6, Math.min(26, n.disp));
    }
  }

  // Update confetti.
  for (let i = atmo.confetti.length - 1; i >= 0; i--) {
    const c = atmo.confetti[i];
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vx *= 0.98;
    c.vy *= 0.98;
    c.rot += c.vrot * dt;
    c.life -= dt;
    if (c.life <= 0) atmo.confetti.splice(i, 1);
  }

  // Update camera flashes.
  for (let i = atmo.flashes.length - 1; i >= 0; i--) {
    atmo.flashes[i].life -= dt;
    if (atmo.flashes[i].life <= 0) atmo.flashes.splice(i, 1);
  }

  // Update turf spray particles.
  for (let i = atmo.particles.length - 1; i >= 0; i--) {
    const pt = atmo.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.92;
    pt.vy *= 0.92;
    pt.life -= dt;
    if (pt.life <= 0) atmo.particles.splice(i, 1);
  }

  // Update rain streaks if rain stadium.
  if (weather === 'rain') {
    for (const r of atmo.rainDrops) {
      r.x -= r.speed * 0.18 * dt;
      r.y += r.speed * dt;
      if (r.y > CANVAS_HEIGHT) {
        r.y = -20;
        r.x = Math.random() * CANVAS_WIDTH;
      }
      if (r.x < -10) r.x = CANVAS_WIDTH + 10;
    }
  }
}

export function drawStadiumCrowd(ctx, atmo, timeSec) {
  // Draw tiered spectators with subtle heads, shoulders, and raised waving scarves on excitement/goals.
  for (const s of atmo.spectators) {
    const py = s.y - s.jumpOffset;
    // Shoulders / torso
    ctx.fillStyle = s.shirt;
    ctx.beginPath();
    ctx.ellipse(s.x, py + 3.5, 4.8, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = '#e6c8a8';
    ctx.beginPath();
    ctx.arc(s.x, py - 1.2, 2.7, 0, Math.PI * 2);
    ctx.fill();

    // Raised club scarf during eruption or high excitement!
    if (s.hasScarf && (atmo.eruptionTimer > 0 || atmo.excitement > 0.55)) {
      const waveX = Math.sin(timeSec * 14 + s.phase) * 3.5;
      ctx.strokeStyle = s.scarf;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(s.x - 4.5, py - 3.5);
      ctx.quadraticCurveTo(s.x + waveX, py - 8.5, s.x + 4.5, py - 3.5);
      ctx.stroke();
    }
  }

  // Draw sparkling camera flashes across the tiers.
  for (const f of atmo.flashes) {
    const alpha = Math.max(0, f.life / f.maxLife);
    const grad = ctx.createRadialGradient(f.x, f.y, 1, f.x, f.y, f.radius);
    grad.addColorStop(0, `rgba(255, 255, 245, ${alpha * 0.95})`);
    grad.addColorStop(0.5, `rgba(255, 244, 198, ${alpha * 0.45})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawCrowdParticlesAndConfetti(ctx, atmo, weather) {
  // Turf spray & boot dust
  for (const pt of atmo.particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = alpha * 0.85;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Confetti ribbons
  for (const c of atmo.confetti) {
    const alpha = Math.min(1, c.life / 0.8);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size * 0.5, -c.size * 0.3, c.size, c.size * 0.6);
    ctx.restore();
  }

  // Rain overlay if rain stadium
  if (weather === 'rain') {
    ctx.strokeStyle = 'rgba(205, 232, 255, 0.24)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const r of atmo.rainDrops) {
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x - r.len * 0.18, r.y + r.len);
    }
    ctx.stroke();
  }
}

export function drawGoalNetAndFrame(ctx, side, atmo, passLayer) {
  // passLayer: 'back' (under ball) | 'front' (posts + crossbar + top mesh over ball)
  const isLeft = side === 'left';
  const lineX = isLeft ? PITCH.left : PITCH.right;
  const dir = isLeft ? -1 : 1;
  const backX = lineX + dir * PITCH.goalDepth;
  const goalTop = PITCH.cy - PITCH.goalHalfWidth;
  const goalBot = PITCH.cy + PITCH.goalHalfWidth;
  const nodes = atmo.nets[side];

  if (passLayer === 'back') {
    // Subtle dark goal-interior shadow so the net pops sharply.
    ctx.fillStyle = 'rgba(7, 15, 19, 0.34)';
    ctx.beginPath();
    ctx.moveTo(lineX, goalTop);
    for (let i = 0; i < nodes.length; i++) {
      const y = goalTop + (i / (nodes.length - 1)) * (goalBot - goalTop);
      ctx.lineTo(backX + dir * nodes[i].disp, y);
    }
    ctx.lineTo(lineX, goalBot);
    ctx.closePath();
    ctx.fill();

    // Spring-deformed diamond/grid net mesh.
    ctx.strokeStyle = 'rgba(238, 245, 240, 0.55)';
    ctx.lineWidth = 1.1;
    // Horizontal cords
    for (let i = 0; i < nodes.length; i++) {
      const y = goalTop + (i / (nodes.length - 1)) * (goalBot - goalTop);
      const bx = backX + dir * nodes[i].disp;
      ctx.beginPath();
      ctx.moveTo(lineX, y);
      ctx.lineTo(bx, y);
      ctx.stroke();
    }
    // Vertical depth cords curving with net bulge
    const depthSteps = 4;
    for (let d = 1; d <= depthSteps; d++) {
      const t = d / depthSteps;
      ctx.beginPath();
      for (let i = 0; i < nodes.length; i++) {
        const y = goalTop + (i / (nodes.length - 1)) * (goalBot - goalTop);
        const bx = lineX + dir * (PITCH.goalDepth * t + nodes[i].disp * t);
        if (i === 0) ctx.moveTo(bx, y);
        else ctx.lineTo(bx, y);
      }
      ctx.stroke();
    }
    return;
  }

  // Front pass: crisp white posts, crossbar, stanchions, and top net sheen.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(lineX, goalTop);
  ctx.lineTo(backX, goalTop + 5);
  ctx.moveTo(lineX, goalBot);
  ctx.lineTo(backX, goalBot - 5);
  ctx.stroke();

  // Crossbar / front line bar (elevated slightly toward viewer in broadcast view)
  ctx.strokeStyle = '#f8faf8';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(lineX, goalTop);
  ctx.lineTo(lineX, goalBot);
  ctx.stroke();

  // Goalpost caps with subtle shadow
  for (const py of [goalTop, goalBot]) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(lineX + 2, py + 2, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lineX, py, 5.2, 0, Math.PI * 2);
    ctx.fill();
  }
}
