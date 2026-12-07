// 3D soccer ball physics: ground roll, lofted arc, Magnus curl, rising shots, posts, and net catch.
import { BALL_PHYSICS, PITCH } from './config.js';

export function createBall() {
  return {
    x: PITCH.cx,
    y: PITCH.cy,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0,          // lateral spin (+ curves left, - curves right)
    risingLift: 0,    // upward Magnus backspin lift for rising shots
    rollAngle: 0,
    ownerId: null,
    lastTouchTeam: null,
    lastTouchPlayerId: null,
    assistPlayerId: null,
    lastPassTargetId: null,
    shotType: 'none', // 'none' | 'pass' | 'through' | 'shot' | 'rising'
    shotSpeedKmh: 0,
    peakZ: 0,
    inGoalSide: null, // 'left' | 'right' | null
    trail: [],        // [{x, y, z, type, age}]
    kickOrigin: null, // {x, y}
  };
}

export function resetBallToSpot(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.spin = 0;
  ball.risingLift = 0;
  ball.ownerId = null;
  ball.lastPassTargetId = null;
  ball.shotType = 'none';
  ball.shotSpeedKmh = 0;
  ball.peakZ = 0;
  ball.inGoalSide = null;
  ball.trail = [];
  ball.kickOrigin = null;
}

export function kickBall(ball, player, dirX, dirY, speed, loftVz, options = {}) {
  const len = Math.hypot(dirX, dirY) || 1;
  const nx = dirX / len;
  const ny = dirY / len;
  const clampedSpeed = Math.min(BALL_PHYSICS.maxSpeed, speed);

  ball.ownerId = null;
  if (ball.lastTouchTeam === player.team && ball.lastTouchPlayerId && ball.lastTouchPlayerId !== player.id) {
    ball.assistPlayerId = ball.lastTouchPlayerId;
  } else if (ball.lastTouchTeam !== player.team) {
    ball.assistPlayerId = null;
  }
  ball.lastTouchTeam = player.team;
  ball.lastTouchPlayerId = player.id;
  ball.lastPassTargetId = options.targetId ?? null;

  ball.vx = nx * clampedSpeed;
  ball.vy = ny * clampedSpeed;
  ball.vz = loftVz;
  ball.spin = options.spin ?? 0;
  ball.risingLift = options.risingLift ?? 0;
  ball.shotType = options.shotType ?? 'pass';
  ball.shotSpeedKmh = Math.round((clampedSpeed / BALL_PHYSICS.maxSpeed) * 124);
  ball.peakZ = ball.z;
  ball.kickOrigin = { x: ball.x, y: ball.y };
}

export function stepBallPhysics(ball, dt, stadium, events) {
  const prevX = ball.x;
  const prevY = ball.y;
  const speed2d = Math.hypot(ball.vx, ball.vy);

  // Record crisp motion trail while ball is moving briskly or airborne.
  if (speed2d > 110 || ball.z > 3) {
    ball.trail.push({
      x: ball.x,
      y: ball.y,
      z: ball.z,
      type: ball.shotType,
      speed: speed2d,
      age: 0,
    });
    if (ball.trail.length > 28) ball.trail.shift();
  }
  for (let i = ball.trail.length - 1; i >= 0; i--) {
    ball.trail[i].age += dt;
    if (ball.trail[i].age > 0.55) {
      ball.trail.splice(i, 1);
    }
  }

  // If owned by a player, dribbling snaps ball right ahead of their boots (handled in main/AI).
  if (ball.ownerId !== null) {
    ball.z = Math.max(0, ball.z - 220 * dt);
    ball.vz = 0;
    ball.risingLift = 0;
    ball.spin *= 0.85;
    return;
  }

  // Magnus lateral curve + backspin rising lift while in flight.
  if (speed2d > 40) {
    const nx = ball.vx / speed2d;
    const ny = ball.vy / speed2d;
    const perpX = -ny;
    const perpY = nx;
    const curveAccel = ball.spin * BALL_PHYSICS.magnusFactor * (speed2d / 360);
    ball.vx += perpX * curveAccel * dt;
    ball.vy += perpY * curveAccel * dt;
  }

  // Vertical integration with rising shot lift early in flight.
  const effectiveGravity = Math.max(120, BALL_PHYSICS.gravity - ball.risingLift);
  ball.vz -= effectiveGravity * dt;
  ball.risingLift = Math.max(0, ball.risingLift - 230 * dt);
  ball.z += ball.vz * dt;
  if (ball.z > ball.peakZ) ball.peakZ = ball.z;

  // Ground bounce with realistic energy loss.
  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.vz < -58) {
      ball.vz = -ball.vz * BALL_PHYSICS.bounceRestitution;
      ball.vx *= BALL_PHYSICS.bounceHorizontalDamp;
      ball.vy *= BALL_PHYSICS.bounceHorizontalDamp;
      ball.spin *= 0.72;
      events.push({ type: 'bounce', x: ball.x, y: ball.y, intensity: Math.min(1, Math.abs(ball.vz) / 220) });
    } else {
      ball.vz = 0;
    }
  }

  // Horizontal drag (turf vs air).
  const frameScale = dt * 60;
  const turfDrag = BALL_PHYSICS.grassFriction * (stadium?.grassFrictionScale ?? 1.0);
  const drag = ball.z > 1.5 ? BALL_PHYSICS.airDrag : Math.min(0.992, turfDrag);
  const decay = Math.pow(drag, frameScale);
  ball.vx *= decay;
  ball.vy *= decay;
  ball.spin *= Math.pow(0.96, frameScale);

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.rollAngle += (speed2d * dt) / Math.max(4, BALL_PHYSICS.radius);

  // If already inside a goal net, damp sharply against the net mesh.
  if (ball.inGoalSide) {
    const netBackX = ball.inGoalSide === 'left'
      ? PITCH.left - PITCH.goalDepth + 6
      : PITCH.right + PITCH.goalDepth - 6;
    const goalTop = PITCH.cy - PITCH.goalHalfWidth + 6;
    const goalBot = PITCH.cy + PITCH.goalHalfWidth - 6;
    if (ball.inGoalSide === 'left' && ball.x < netBackX) {
      ball.x = netBackX;
      ball.vx = Math.abs(ball.vx) * BALL_PHYSICS.netDamping;
      events.push({ type: 'net_impact', side: 'left', x: ball.x, y: ball.y, z: ball.z, vx: -speed2d });
    } else if (ball.inGoalSide === 'right' && ball.x > netBackX) {
      ball.x = netBackX;
      ball.vx = -Math.abs(ball.vx) * BALL_PHYSICS.netDamping;
      events.push({ type: 'net_impact', side: 'right', x: ball.x, y: ball.y, z: ball.z, vx: speed2d });
    }
    if (ball.y < goalTop) {
      ball.y = goalTop;
      ball.vy = Math.abs(ball.vy) * 0.35;
    } else if (ball.y > goalBot) {
      ball.y = goalBot;
      ball.vy = -Math.abs(ball.vy) * 0.35;
    }
    ball.vx *= Math.pow(0.92, frameScale);
    ball.vy *= Math.pow(0.92, frameScale);
    return;
  }

  // Goal posts, crossbar, and goal-line crossing check!
  const goalTop = PITCH.cy - PITCH.goalHalfWidth;
  const goalBot = PITCH.cy + PITCH.goalHalfWidth;
  const postRadius = 6;

  // Check 4 goal posts (left-top, left-bot, right-top, right-bot)
  const posts = [
    { x: PITCH.left, y: goalTop },
    { x: PITCH.left, y: goalBot },
    { x: PITCH.right, y: goalTop },
    { x: PITCH.right, y: goalBot },
  ];
  for (const post of posts) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const dist = Math.hypot(dx, dy);
    if (dist < BALL_PHYSICS.radius + postRadius && ball.z <= PITCH.crossbarHeight + 6) {
      const nx = dx / (dist || 1);
      const ny = dy / (dist || 1);
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 1.85 * dot * nx;
        ball.vy -= 1.85 * dot * ny;
        ball.x = post.x + nx * (BALL_PHYSICS.radius + postRadius + 1);
        ball.y = post.y + ny * (BALL_PHYSICS.radius + postRadius + 1);
        events.push({ type: 'post_hit', x: post.x, y: post.y, intensity: Math.min(1, speed2d / 550) });
      }
    }
  }

  // Left goal line crossed
  if (prevX >= PITCH.left - 1 && ball.x < PITCH.left - BALL_PHYSICS.radius * 0.55) {
    if (ball.y > goalTop + 4 && ball.y < goalBot - 4) {
      if (ball.z <= PITCH.crossbarHeight) {
        ball.inGoalSide = 'left';
        events.push({
          type: 'goal',
          scoringTeam: 'away',
          concedingSide: 'left',
          x: PITCH.left,
          y: ball.y,
          z: ball.z,
          speedKmh: ball.shotSpeedKmh,
          shotType: ball.shotType,
        });
        events.push({ type: 'net_impact', side: 'left', x: PITCH.left - 12, y: ball.y, z: ball.z, vx: ball.vx });
        return;
      } else if (ball.z <= PITCH.crossbarHeight + 9) {
        // Rattles off the crossbar!
        ball.x = PITCH.left + BALL_PHYSICS.radius;
        ball.vx = Math.abs(ball.vx) * 0.65;
        ball.vz = Math.abs(ball.vz) * 0.5 + 85;
        events.push({ type: 'post_hit', x: PITCH.left, y: ball.y, intensity: 1 });
        return;
      }
    }
  }

  // Right goal line crossed
  if (prevX <= PITCH.right + 1 && ball.x > PITCH.right + BALL_PHYSICS.radius * 0.55) {
    if (ball.y > goalTop + 4 && ball.y < goalBot - 4) {
      if (ball.z <= PITCH.crossbarHeight) {
        ball.inGoalSide = 'right';
        events.push({
          type: 'goal',
          scoringTeam: 'home',
          concedingSide: 'right',
          x: PITCH.right,
          y: ball.y,
          z: ball.z,
          speedKmh: ball.shotSpeedKmh,
          shotType: ball.shotType,
        });
        events.push({ type: 'net_impact', side: 'right', x: PITCH.right + 12, y: ball.y, z: ball.z, vx: ball.vx });
        return;
      } else if (ball.z <= PITCH.crossbarHeight + 9) {
        ball.x = PITCH.right - BALL_PHYSICS.radius;
        ball.vx = -Math.abs(ball.vx) * 0.65;
        ball.vz = Math.abs(ball.vz) * 0.5 + 85;
        events.push({ type: 'post_hit', x: PITCH.right, y: ball.y, intensity: 1 });
        return;
      }
    }
  }

  // Out-of-bounds detection (touchlines and goal lines outside posts).
  if (ball.y < PITCH.top - 5 || ball.y > PITCH.bottom + 5) {
    events.push({
      type: 'out_touchline',
      x: Math.max(PITCH.left + 20, Math.min(PITCH.right - 20, ball.x)),
      y: ball.y < PITCH.top ? PITCH.top + 4 : PITCH.bottom - 4,
    });
  } else if (ball.x < PITCH.left - 8) {
    events.push({
      type: 'out_endline',
      side: 'left',
      x: PITCH.left,
      y: ball.y,
    });
  } else if (ball.x > PITCH.right + 8) {
    events.push({
      type: 'out_endline',
      side: 'right',
      x: PITCH.right,
      y: ball.y,
    });
  }
}
