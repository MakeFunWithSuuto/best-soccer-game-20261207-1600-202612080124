// Stamina economy, First-Touch Tempo Chain, and Coordinated Pressing Trap telemetry.
import { PLAYER_TUNING } from './config.js';
import { TACTICAL_SHAPES } from './formations.js';

export function createTempoState() {
  return {
    homeChain: 0,
    awayChain: 0,
    bestHomeChain: 0,
    bestAwayChain: 0,
    homeChainTimer: 0,
    awayChainTimer: 0,
    lastBannerText: '',
    lastBannerTimer: 0,
    activePassLane: null,  // { fromX, fromY, toX, toY, receiverId, quality }
    activePressTrap: null, // { targetId, presserIds: [], coverFromX, coverFromY, coverToX, coverToY, intensity }
  };
}

export function updatePlayerStamina(player, isSprinting, isPressing, shapeId, dt) {
  const shape = TACTICAL_SHAPES[shapeId] ?? TACTICAL_SHAPES.balanced;
  const speed = Math.hypot(player.vx, player.vy);

  if (isSprinting && speed > 40) {
    player.stamina = Math.max(0, player.stamina - PLAYER_TUNING.sprintDrainPerSec * shape.staminaCostScale * dt);
    player.fatigueTimer = 0.6;
  } else if (isPressing && speed > 30) {
    player.stamina = Math.max(0, player.stamina - PLAYER_TUNING.pressDrainPerSec * shape.staminaCostScale * dt);
    player.fatigueTimer = 0.4;
  } else {
    const rate = speed < 28 ? PLAYER_TUNING.idleRecoverPerSec : PLAYER_TUNING.jogRecoverPerSec;
    const recoveryPenalty = player.fatigueTimer > 0 ? 0.45 : 1.0;
    player.stamina = Math.min(PLAYER_TUNING.staminaMax, player.stamina + rate * recoveryPenalty * dt);
  }

  if (player.fatigueTimer > 0) player.fatigueTimer = Math.max(0, player.fatigueTimer - dt);
  if (player.firstTouchWindow > 0) player.firstTouchWindow = Math.max(0, player.firstTouchWindow - dt);
  if (player.tackleCooldown > 0) player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
}

export function getStaminaSpeedFactor(player) {
  if (player.stamina <= 14) return PLAYER_TUNING.exhaustedSpeedFactor;
  if (player.stamina <= 34) {
    const t = (player.stamina - 14) / 20;
    return PLAYER_TUNING.exhaustedSpeedFactor + t * (1 - PLAYER_TUNING.exhaustedSpeedFactor);
  }
  return 1.0;
}

export function onPlayerReceiveBall(player, ball, tempo, teamPlayers) {
  const cameFromTeammate =
    ball.lastTouchTeam === player.team &&
    ball.lastTouchPlayerId !== null &&
    ball.lastTouchPlayerId !== player.id;

  if (cameFromTeammate) {
    // Open the First-Touch window so an immediate pass or rising strike extends the Tempo Chain!
    player.firstTouchWindow = PLAYER_TUNING.firstTouchWindowSec;
  } else {
    // Turnover resets opponent chain.
    if (player.team === 'home') {
      tempo.awayChain = 0;
      tempo.awayChainTimer = 0;
    } else {
      tempo.homeChain = 0;
      tempo.homeChainTimer = 0;
    }
    player.firstTouchWindow = 0;
  }

  // Reward clean ball reception when fresh; tired legs take a heavier first touch.
  if (player.stamina < 18 && Math.hypot(ball.vx, ball.vy) > 340) {
    return 'heavy_touch';
  }

  // Slight stamina boost to teammates moving into shape on clean retention.
  if (cameFromTeammate && teamPlayers) {
    for (const mate of teamPlayers) {
      if (mate.team === player.team && mate.id !== player.id) {
        mate.stamina = Math.min(PLAYER_TUNING.staminaMax, mate.stamina + 2.5);
      }
    }
  }
  return 'clean_touch';
}

export function onPlayerReleaseAction(player, actionType, tempo, teamPlayers) {
  const isOneTouch = player.firstTouchWindow > 0;
  const key = player.team === 'home' ? 'homeChain' : 'awayChain';
  const bestKey = player.team === 'home' ? 'bestHomeChain' : 'bestAwayChain';
  const timerKey = player.team === 'home' ? 'homeChainTimer' : 'awayChainTimer';

  if (isOneTouch) {
    tempo[key] = Math.min(PLAYER_TUNING.maxTempoChain, tempo[key] + 1);
    tempo[timerKey] = 4.2;
    if (tempo[key] > tempo[bestKey]) tempo[bestKey] = tempo[key];

    // Shaping a one-touch move restores team stamina!
    for (const mate of teamPlayers) {
      if (mate.team === player.team) {
        mate.stamina = Math.min(PLAYER_TUNING.staminaMax, mate.stamina + PLAYER_TUNING.tempoChainRecoverBurst);
      }
    }

    if (player.team === 'home') {
      tempo.lastBannerText = actionType === 'shot'
        ? `${tempo[key]}x ONE-TOUCH VOLLEY!`
        : `${tempo[key]}x TEMPO CHAIN  +STAMINA`;
      tempo.lastBannerTimer = 1.6;
    }
    player.firstTouchWindow = 0;
    return tempo[key];
  }

  if (actionType === 'pass' || actionType === 'through') {
    // Deliberate buildup keeps chain at 1 if fresh, ready for the next one-touch.
    tempo[key] = Math.max(1, tempo[key]);
    tempo[timerKey] = 3.2;
  } else if (actionType === 'shot') {
    const chainBonus = tempo[key];
    return chainBonus;
  }
  return 0;
}

export function stepTempoTimers(tempo, dt) {
  if (tempo.homeChainTimer > 0) {
    tempo.homeChainTimer -= dt;
    if (tempo.homeChainTimer <= 0) tempo.homeChain = 0;
  }
  if (tempo.awayChainTimer > 0) {
    tempo.awayChainTimer -= dt;
    if (tempo.awayChainTimer <= 0) tempo.awayChain = 0;
  }
  if (tempo.lastBannerTimer > 0) {
    tempo.lastBannerTimer = Math.max(0, tempo.lastBannerTimer - dt);
  }
}

export function findBestPassTarget(passer, aimDirX, aimDirY, players) {
  const len = Math.hypot(aimDirX, aimDirY) || 1;
  const ax = aimDirX / len;
  const ay = aimDirY / len;

  let best = null;
  let bestScore = -Infinity;

  for (const mate of players) {
    if (mate.team !== passer.team || mate.id === passer.id) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 38 || dist > 560) continue;

    const align = (dx / dist) * ax + (dy / dist) * ay;
    if (align < 0.35) continue;

    // Penalize passing lanes crowded by an opposing interceptor.
    let laneOpenness = 1.0;
    for (const opp of players) {
      if (opp.team === passer.team) continue;
      const t = Math.max(0.08, Math.min(0.92, ((opp.x - passer.x) * dx + (opp.y - passer.y) * dy) / (dist * dist)));
      const px = passer.x + dx * t;
      const py = passer.y + dy * t;
      const clearance = Math.hypot(opp.x - px, opp.y - py);
      if (clearance < 34) laneOpenness -= (34 - clearance) / 34;
    }

    const score = align * 2.1 + laneOpenness * 0.9 - dist / 900;
    if (score > bestScore) {
      bestScore = score;
      best = {
        mate,
        dist,
        quality: Math.max(0, Math.min(1, laneOpenness)),
      };
    }
  }
  return best;
}
