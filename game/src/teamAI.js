// Team AI: off-ball passing triangles, coordinated pressing traps, cover shadows, and goalkeeper dives.
import { BALL_PHYSICS, MATCH_RULES, PITCH, PLAYER_TUNING } from './config.js';
import { computeDynamicAnchor, TACTICAL_SHAPES } from './formations.js';
import { kickBall } from './ballPhysics.js';
import {
  findBestPassTarget,
  getStaminaSpeedFactor,
  onPlayerReleaseAction,
  updatePlayerStamina,
} from './staminaAndTempo.js';

export function pickNearestOutfield(players, team, x, y, excludeId = null) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (p.team !== team || p.role === 'GK' || p.id === excludeId) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

function steerPlayerToward(player, targetX, targetY, maxSpeed, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy);

  let desiredVx = 0;
  let desiredVy = 0;
  if (dist > 4) {
    const ramp = Math.min(1, dist / 28);
    desiredVx = (dx / dist) * maxSpeed * ramp;
    desiredVy = (dy / dist) * maxSpeed * ramp;
    player.facing = Math.atan2(dy, dx);
  }

  const blend = Math.min(1, PLAYER_TUNING.acceleration * dt);
  player.vx += (desiredVx - player.vx) * blend;
  player.vy += (desiredVy - player.vy) * blend;
}

export function stepGoalkeeperAI(gk, ball, attackingDir, difficultyProfile, dt, events) {
  const goalX = attackingDir > 0 ? PITCH.left + 22 : PITCH.right - 22;
  const goalTop = PITCH.cy - PITCH.goalHalfWidth + 14;
  const goalBot = PITCH.cy + PITCH.goalHalfWidth - 14;

  // Predict where a fast incoming shot crosses the goal line.
  let targetY = PITCH.cy + (ball.y - PITCH.cy) * 0.42;
  const ballHeadingToGoal = (attackingDir > 0 && ball.vx < -140) || (attackingDir < 0 && ball.vx > 140);
  const distToGoal = Math.abs(ball.x - goalX);

  if (ballHeadingToGoal && distToGoal < 420) {
    const timeToLine = Math.max(0.05, distToGoal / Math.max(120, Math.abs(ball.vx)));
    const predictedY = ball.y + ball.vy * timeToLine;
    // Slight reaction offset on lower difficulties so rising top-corner shots beat the keeper!
    const reactionWeight = 0.55 + difficultyProfile.aiReaction * 0.40;
    targetY = targetY * (1 - reactionWeight) + predictedY * reactionWeight;
    gk.diveTimer = Math.max(gk.diveTimer, 0.25);
  } else {
    gk.diveTimer = Math.max(0, gk.diveTimer - dt);
  }

  targetY = Math.max(goalTop, Math.min(goalBot, targetY));
  const moveSpeed = gk.diveTimer > 0 ? PLAYER_TUNING.gkDiveSpeed * difficultyProfile.aiSpeedScale : 165;
  steerPlayerToward(gk, goalX, targetY, moveSpeed, dt);

  gk.x += gk.vx * dt;
  gk.y += gk.vy * dt;
  gk.facing = attackingDir > 0 ? 0 : Math.PI;
  updatePlayerStamina(gk, false, false, 'balanced', dt);

  // If keeper holds the ball, quickly distribute out to a free defender/midfielder!
  if (ball.ownerId === gk.id) {
    gk.aiDecisionTimer -= dt;
    if (gk.aiDecisionTimer <= 0) {
      const kickDirX = attackingDir;
      const kickDirY = (Math.random() - 0.5) * 0.9;
      kickBall(ball, gk, kickDirX, kickDirY, 430, 125, { shotType: 'pass' });
      events.push({ type: 'pass', x: gk.x, y: gk.y, team: gk.team });
      gk.aiDecisionTimer = 0.55;
    }
    return;
  }

  // Goalkeeper save / parry check against shots (high rising top-corner shots above reach can beat them!).
  const distToBall = Math.hypot(ball.x - gk.x, ball.y - gk.y);
  const reachZ = gk.diveTimer > 0 ? 29 : 23;
  if (distToBall < PLAYER_TUNING.gkReach && ball.z < reachZ && !ball.inGoalSide && ball.lastTouchTeam !== gk.team) {
    const shotSpeed = Math.hypot(ball.vx, ball.vy);
    if (shotSpeed < PLAYER_TUNING.gkCatchSpeedLimit && ball.z < 18) {
      ball.ownerId = gk.id;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      ball.z = 0;
      gk.aiDecisionTimer = 0.65;
      events.push({ type: 'save', x: gk.x, y: gk.y, keeper: gk.name, caught: true });
    } else {
      // Dramatic diving fingertip parry!
      const outDirX = attackingDir;
      const outDirY = ball.y < PITCH.cy ? -0.85 : 0.85;
      kickBall(ball, gk, outDirX, outDirY, 310, 110, { shotType: 'pass' });
      events.push({ type: 'save', x: gk.x, y: gk.y, keeper: gk.name, caught: false });
    }
  }
}

export function stepTeamAI({
  players,
  ball,
  tempo,
  match,
  homeControlId,
  awayControlId,
  homePressTrigger,
  awayPressTrigger,
  dt,
  events,
}) {
  const diff = MATCH_RULES.difficulties[match.difficulty] ?? MATCH_RULES.difficulties.pro;
  const owner = players.find((p) => p.id === ball.ownerId) ?? null;

  // Identify coordinated pressers when defending.
  const homeDefending = owner && owner.team === 'away';
  const awayDefending = owner && owner.team === 'home';

  const homeSecondPresser = homeDefending && homePressTrigger
    ? pickNearestOutfield(players, 'home', owner.x, owner.y, homeControlId)
    : null;

  const awayPresser = awayDefending
    ? pickNearestOutfield(players, 'away', owner.x, owner.y, awayControlId)
    : null;
  const awaySecondPresser = awayDefending && awayPresser && (awayPressTrigger || match.awayShape === 'high_press')
    ? pickNearestOutfield(players, 'away', owner.x, owner.y, awayPresser.id)
    : null;

  // Update visual pressing trap telemetry for HUD & field indicators.
  tempo.activePressTrap = null;
  if (homeDefending && homePressTrigger && homeSecondPresser) {
    const controlled = players.find((p) => p.id === homeControlId);
    if (controlled) {
      tempo.activePressTrap = {
        team: 'home',
        targetId: owner.id,
        presserIds: [homeSecondPresser.id, controlled.id],
        coverFromX: controlled.x,
        coverFromY: controlled.y,
        coverToX: owner.x,
        coverToY: owner.y,
        intensity: 1,
      };
    }
  } else if (awayDefending && awayPresser && awaySecondPresser) {
    const d1 = Math.hypot(awayPresser.x - owner.x, awayPresser.y - owner.y);
    const d2 = Math.hypot(awaySecondPresser.x - owner.x, awaySecondPresser.y - owner.y);
    if (d1 < 130 && d2 < 170) {
      tempo.activePressTrap = {
        team: 'away',
        targetId: owner.id,
        presserIds: [awayPresser.id, awaySecondPresser.id],
        coverFromX: awaySecondPresser.x,
        coverFromY: awaySecondPresser.y,
        coverToX: owner.x,
        coverToY: owner.y,
        intensity: 0.85,
      };
    }
  }

  for (const p of players) {
    const isHome = p.team === 'home';
    const attackingDir = isHome ? match.homeAttackDir : -match.homeAttackDir;
    const shapeId = isHome ? match.homeShape : match.awayShape;
    const shape = TACTICAL_SHAPES[shapeId] ?? TACTICAL_SHAPES.balanced;

    if (p.role === 'GK') {
      stepGoalkeeperAI(p, ball, attackingDir, diff, dt, events);
      continue;
    }

    // Skip human-controlled player(s); their velocity is driven by input.js.
    if (p.id === homeControlId || p.id === awayControlId) {
      continue;
    }

    const teamHasBall = owner ? owner.team === p.team : ball.lastTouchTeam === p.team;
    const staminaFactor = getStaminaSpeedFactor(p);
    const paceScale = (0.86 + (p.pace / 100) * 0.24) * (isHome ? 1.0 : diff.aiSpeedScale);
    const baseMaxSpeed = PLAYER_TUNING.baseSpeed * paceScale * staminaFactor;

    // Case 1: AI player currently has possession of the ball!
    if (ball.ownerId === p.id) {
      const oppGoalX = attackingDir > 0 ? PITCH.right : PITCH.left;
      const oppGoalY = PITCH.cy;
      const distToGoal = Math.hypot(oppGoalX - p.x, oppGoalY - p.y);
      p.aiDecisionTimer -= dt;

      // Shoot if in clean striking range!
      if (distToGoal < 310 && p.aiDecisionTimer <= 0) {
        const cornerOffset = (Math.random() < 0.5 ? -1 : 1) * (PITCH.goalHalfWidth * 0.62);
        const aimX = oppGoalX - p.x;
        const aimY = (oppGoalY + cornerOffset) - p.y;
        const chainBonus = onPlayerReleaseAction(p, 'shot', tempo, players);
        const shotPower = 540 + diff.aiAccuracy * 140 + chainBonus * 26;
        const risingLoft = 170 + Math.random() * 85;
        const spin = (cornerOffset > 0 ? -1 : 1) * (85 + Math.random() * 55);
        kickBall(ball, p, aimX, aimY, shotPower, risingLoft, {
          shotType: risingLoft > 195 ? 'rising' : 'shot',
          spin,
          risingLift: risingLoft > 195 ? 110 : 40,
        });
        events.push({ type: 'shot', team: p.team, player: p, x: p.x, y: p.y, rising: risingLoft > 195 });
        p.aiDecisionTimer = 0.65;
        continue;
      }

      // Check pressure from nearest opponent — pass cleanly to shape a move instead of running into tackles!
      let nearestOppDist = Infinity;
      for (const opp of players) {
        if (opp.team === p.team) continue;
        const d = Math.hypot(opp.x - p.x, opp.y - p.y);
        if (d < nearestOppDist) nearestOppDist = d;
      }

      if ((nearestOppDist < 85 || p.firstTouchWindow > 0.1 || p.aiDecisionTimer <= 0) && p.aiDecisionTimer <= 0.12) {
        const passCandidate = findBestPassTarget(p, attackingDir, (PITCH.cy - p.y) * 0.002, players);
        if (passCandidate && passCandidate.quality > 0.35 && (nearestOppDist < 105 || Math.random() < 0.45)) {
          const leadX = passCandidate.mate.x + passCandidate.mate.vx * 0.24 + attackingDir * 24;
          const leadY = passCandidate.mate.y + passCandidate.mate.vy * 0.24;
          const chain = onPlayerReleaseAction(p, 'pass', tempo, players);
          const speed = BALL_PHYSICS.passBaseSpeed + chain * BALL_PHYSICS.passTempoBonus;
          kickBall(ball, p, leadX - p.x, leadY - p.y, speed, 18, {
            shotType: 'pass',
            targetId: passCandidate.mate.id,
          });
          events.push({ type: 'pass', team: p.team, player: p, x: p.x, y: p.y, tempoChain: chain });
          p.aiDecisionTimer = 0.42 + (1 - diff.aiReaction) * 0.35;
          continue;
        }
      }

      // Otherwise dribble dynamically into open space toward goal.
      const dribbleTargetX = oppGoalX - attackingDir * 90;
      const dribbleTargetY = PITCH.cy + Math.sin(match.elapsedReal * 1.3 + p.slotIndex) * 110;
      const sprint = nearestOppDist > 95 && p.stamina > 35;
      steerPlayerToward(
        p,
        dribbleTargetX,
        dribbleTargetY,
        baseMaxSpeed * PLAYER_TUNING.dribbleSpeedFactor * (sprint ? 1.18 : 1.0),
        dt
      );
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      updatePlayerStamina(p, sprint, false, shapeId, dt);
      continue;
    }

    // Case 2: Ball is loose — nearest outfielder sprints to win it.
    if (ball.ownerId === null) {
      const nearestMate = pickNearestOutfield(players, p.team, ball.x, ball.y);
      if (nearestMate && nearestMate.id === p.id && !ball.inGoalSide) {
        const interceptX = ball.x + ball.vx * 0.16;
        const interceptY = ball.y + ball.vy * 0.16;
        const sprint = p.stamina > 20;
        steerPlayerToward(p, interceptX, interceptY, baseMaxSpeed * (sprint ? PLAYER_TUNING.sprintMultiplier : 1), dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        updatePlayerStamina(p, sprint, false, shapeId, dt);
        continue;
      }
    }

    // Case 3: Active pressing duty (coordinated press trap!).
    const isPrimaryPresser =
      (isHome && homeSecondPresser && homeSecondPresser.id === p.id) ||
      (!isHome && awayPresser && awayPresser.id === p.id);
    const isCoverPresser = !isHome && awaySecondPresser && awaySecondPresser.id === p.id;

    if (owner && (isPrimaryPresser || isCoverPresser)) {
      const distToOwner = Math.hypot(owner.x - p.x, owner.y - p.y);
      const shouldPress = isPrimaryPresser || distToOwner < shape.pressRadius;
      if (shouldPress) {
        // Primary presser closes down ball carrier; cover presser cuts the forward passing lane!
        const targetX = isPrimaryPresser ? owner.x - attackingDir * 8 : owner.x - attackingDir * 58;
        const targetY = isPrimaryPresser ? owner.y : (owner.y + PITCH.cy) * 0.5;
        const pressSpeed = baseMaxSpeed * (p.stamina > 24 ? 1.24 : 0.96);
        steerPlayerToward(p, targetX, targetY, pressSpeed, dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.isPressing = true;
        updatePlayerStamina(p, false, true, shapeId, dt);
        continue;
      }
    }

    // Case 4: Dynamic tactical anchor + intelligent passing triangle spacing.
    p.isPressing = false;
    const anchor = computeDynamicAnchor(p, ball, shapeId, attackingDir, teamHasBall, match.teamSize);

    // Subtle separation from nearby teammates so passing triangles stay wide and readable.
    let sepX = 0;
    let sepY = 0;
    for (const mate of players) {
      if (mate.team !== p.team || mate.id === p.id || mate.role === 'GK') continue;
      const dx = p.x - mate.x;
      const dy = p.y - mate.y;
      const d = Math.hypot(dx, dy);
      if (d > 1 && d < 74) {
        sepX += (dx / d) * (74 - d) * 0.6;
        sepY += (dy / d) * (74 - d) * 0.6;
      }
    }

    steerPlayerToward(p, anchor.x + sepX, anchor.y + sepY, baseMaxSpeed * 0.96, dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    updatePlayerStamina(p, false, false, shapeId, dt);
  }
}
