// Main game loop, match controller, human player physics, collision/tackle resolution, and state wiring.
import { BALL_PHYSICS, CANVAS_HEIGHT, CANVAS_WIDTH, MATCH_RULES, PITCH, PLAYER_TUNING } from './config.js';
import { createBall, kickBall, stepBallPhysics } from './ballPhysics.js';
import {
  createTempoState,
  findBestPassTarget,
  getStaminaSpeedFactor,
  onPlayerReceiveBall,
  onPlayerReleaseAction,
  stepTempoTimers,
  updatePlayerStamina,
} from './staminaAndTempo.js';
import { pickNearestOutfield, stepTeamAI } from './teamAI.js';
import {
  arrangeKickoffPositions,
  createCupBracket,
  createMatchState,
  createPlayersForMatch,
  estimateShotXg,
  getMatchClockDisplay,
  handleOutOfBoundsRestart,
  initDrillState,
  stepMatchClock,
} from './matchRules.js';
import {
  createStadiumAtmosphere,
  drawCrowdParticlesAndConfetti,
  drawGoalNetAndFrame,
  drawStadiumCrowd,
  spawnTurfSpray,
  stepStadiumAtmosphere,
  triggerCrowdGoalEruption,
  triggerNetImpact,
} from './crowdAndNets.js';
import { drawPitchAndStadium } from './pitchRenderer.js';
import { drawMatchBall, drawPlayers, drawTacticalOverlays } from './entityRenderer.js';
import { drawBroadcastHud } from './hudRenderer.js';
import { createSoundEngine } from './soundEngine.js';
import { createInputController } from './input.js';
import {
  createReplayRecorder,
  loadMatchHighlight,
  recordReplayFrame,
  startReplayPlayback,
  stepReplayPlayback,
} from './replayRecorder.js';
import { hideOverlay, renderFullTimeOverlay, renderPauseOverlay, renderTitleOverlay } from './menuOverlay.js';

const canvas = document.getElementById('pitch-canvas');
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('ui-overlay');

const sound = createSoundEngine();
const setupConfig = {
  homeClubId: 'valenboro',
  awayClubId: 'nordfjord',
  stadiumId: 'floodlight',
  teamSize: 7,
  realDuration: MATCH_RULES.defaultRealSeconds,
  difficulty: 'pro',
};

let match = createMatchState(setupConfig);
let players = createPlayersForMatch(match);
let ball = createBall();
let tempo = createTempoState();
let atmo = createStadiumAtmosphere(match.homeClub, match.awayClub);
let replay = createReplayRecorder();

let homeControlId = players.find((p) => p.team === 'home' && p.role === 'FWD')?.id ?? players[1].id;
let awayControlId = null;
let paused = false;
let timeSec = 0;

function resetSession(mode, extra = {}) {
  let cup = extra.cup ?? null;
  let awayClubId = setupConfig.awayClubId;
  let stadiumId = setupConfig.stadiumId;

  if (mode === 'cup') {
    cup = cup ?? createCupBracket(setupConfig.homeClubId);
    const round = cup.rounds[cup.roundIndex];
    awayClubId = round.opponentId;
    stadiumId = round.stadiumId;
  }

  match = createMatchState({
    ...setupConfig,
    mode,
    awayClubId,
    stadiumId,
    cup,
    drillIndex: extra.drillIndex ?? 0,
  });
  players = createPlayersForMatch(match);
  ball = createBall();
  tempo = createTempoState();
  atmo = createStadiumAtmosphere(match.homeClub, match.awayClub, mode === 'cup' ? 99 : 42);
  replay = createReplayRecorder();
  paused = false;

  if (mode === 'drill') {
    arrangeKickoffPositions(players, ball, match, 'home');
    match.drillState = initDrillState(match.drillIndex, players, ball);
    homeControlId = match.drillState.controlId ?? players[1].id;
    match.commentary = match.drillState.instruction;
  } else {
    arrangeKickoffPositions(players, ball, match, 'home');
    homeControlId = ball.ownerId ?? players[1].id;
    match.commentary = `Kickoff at ${match.stadium.name}! ${match.homeClub.name} vs ${match.awayClub.name}.`;
  }

  awayControlId = mode === 'versus'
    ? players.find((p) => p.team === 'away' && p.role === 'FWD')?.id ?? null
    : null;

  match.phase = 'playing';
  hideOverlay(overlay);
  sound.playWhistle('short');
}

const uiHandlers = {
  onStart(mode) {
    resetSession(mode);
  },
  onRematch() {
    resetSession(match.mode, { cup: match.cup, drillIndex: match.drillIndex });
  },
  onNextCupRound() {
    if (match.cup && match.cup.roundIndex < match.cup.rounds.length - 1) {
      match.cup.roundIndex += 1;
      resetSession('cup', { cup: match.cup });
    }
  },
  onBackToTitle() {
    paused = false;
    match.phase = 'title';
    renderTitleOverlay(overlay, setupConfig, uiHandlers);
  },
  onResume() {
    paused = false;
    hideOverlay(overlay);
  },
};

const input = createInputController(canvas, {
  onShapeChange(shapeId) {
    if (match.phase !== 'playing') return;
    match.homeShape = shapeId;
    const label = shapeId === 'high_press' ? 'High Press' : shapeId === 'low_block' ? 'Low Block' : 'Balanced Tempo';
    match.commentary = `${match.homeClub.code} switch tactical shape to ${label}.`;
  },
  onTogglePause() {
    if (match.phase !== 'playing' && match.phase !== 'goal') return;
    paused = !paused;
    if (paused) renderPauseOverlay(overlay, match, uiHandlers);
    else hideOverlay(overlay);
  },
  onReplay() {
    if (match.phase === 'playing' || match.phase === 'goal') {
      startReplayPlayback(replay);
    }
  },
  onToggleMute() {
    sound.toggleMute();
  },
});

function resolveHumanControl(player, move, actions, isHome, dt, events) {
  const shapeId = isHome ? match.homeShape : match.awayShape;
  const attackingDir = isHome ? match.homeAttackDir : -match.homeAttackDir;
  const hasBall = ball.ownerId === player.id;

  const staminaFactor = getStaminaSpeedFactor(player);
  const paceScale = 0.88 + (player.pace / 100) * 0.24;
  const sprinting = move.sprint && player.stamina > 6 && (move.x !== 0 || move.y !== 0);
  const maxSpeed =
    PLAYER_TUNING.baseSpeed *
    paceScale *
    staminaFactor *
    (hasBall ? PLAYER_TUNING.dribbleSpeedFactor : 1.0) *
    (sprinting ? PLAYER_TUNING.sprintMultiplier : 1.0);

  const desiredVx = move.x * maxSpeed;
  const desiredVy = move.y * maxSpeed;
  const blend = Math.min(1, PLAYER_TUNING.acceleration * dt);
  player.vx += (desiredVx - player.vx) * blend;
  player.vy += (desiredVy - player.vy) * blend;
  player.x += player.vx * dt;
  player.y += player.vy * dt;

  if (Math.hypot(move.x, move.y) > 0.1) {
    player.facing = Math.atan2(move.y, move.x);
  } else if (isHome && input.state.mouseActive && hasBall) {
    player.facing = Math.atan2(input.state.mouseY - player.y, input.state.mouseX - player.x);
  }

  player.isPressing = !hasBall && move.press;
  updatePlayerStamina(player, sprinting, player.isPressing, shapeId, dt);

  // Aim direction (mouse pointer for P1 when mouse active, else facing/movement vector)
  const aimX = isHome && input.state.mouseActive ? input.state.mouseX - player.x : Math.cos(player.facing);
  const aimY = isHome && input.state.mouseActive ? input.state.mouseY - player.y : Math.sin(player.facing);

  // Compute live passing-lane preview for P1 while holding the ball.
  if (isHome) {
    if (hasBall) {
      const candidate = findBestPassTarget(player, aimX, aimY, players);
      tempo.activePassLane = candidate
        ? { fromX: player.x, fromY: player.y, toX: candidate.mate.x, toY: candidate.mate.y, receiverId: candidate.mate.id, quality: candidate.quality }
        : null;
    } else {
      tempo.activePassLane = null;
    }
  }

  // Offensive actions when carrying the ball!
  if (hasBall) {
    // 1. Charged Rising Shot
    if (actions.shotPower !== null) {
      const pwr = actions.shotPower;
      const chain = onPlayerReleaseAction(player, 'shot', tempo, players);
      const speed =
        BALL_PHYSICS.shotMinSpeed +
        pwr * (BALL_PHYSICS.shotMaxSpeed - BALL_PHYSICS.shotMinSpeed) +
        chain * 22;
      const loft = BALL_PHYSICS.shotMinLoft + pwr * (BALL_PHYSICS.shotMaxLoft - BALL_PHYSICS.shotMinLoft);
      const isRising = pwr > 0.45 || chain >= 2;

      // Subtle curve bending toward the far post based on aim angle
      const spinDir = aimY < 0 ? 1 : -1;
      const spin = spinDir * (65 + pwr * 80);

      kickBall(ball, player, aimX, aimY, speed, loft, {
        shotType: isRising ? 'rising' : 'shot',
        spin,
        risingLift: isRising ? BALL_PHYSICS.shotRisingLift : 35,
      });

      const xg = estimateShotXg(player.x, player.y, attackingDir, isRising);
      if (isHome) {
        match.stats.homeShots += 1;
        match.stats.homeXg += xg;
      } else {
        match.stats.awayShots += 1;
        match.stats.awayXg += xg;
      }
      spawnTurfSpray(atmo, player.x, player.y + 6, -aimX, -aimY, isRising ? 14 : 8, '#7ad68e');
      sound.playKick(0.55 + pwr * 0.45, isRising);
      if (isRising) match.hitStopTimer = MATCH_RULES.hitStopShotSec;
      match.commentary = `${player.name} strikes a ${ball.shotSpeedKmh} km/h ${isRising ? 'rising shot' : 'drive'}!`;
      events.push({ type: 'shot', team: player.team, player, rising: isRising });
      return;
    }

    // 2. Crisp Ground Pass (rewards One-Touch Tempo Chain!)
    if (actions.pass) {
      const candidate = findBestPassTarget(player, aimX, aimY, players);
      const chain = onPlayerReleaseAction(player, 'pass', tempo, players);
      let dirX = aimX;
      let dirY = aimY;
      let targetId = null;
      if (candidate) {
        // Lead pass into the teammate's stride
        dirX = candidate.mate.x + candidate.mate.vx * 0.22 - player.x;
        dirY = candidate.mate.y + candidate.mate.vy * 0.22 - player.y;
        targetId = candidate.mate.id;
      }
      const speed = BALL_PHYSICS.passBaseSpeed + chain * BALL_PHYSICS.passTempoBonus;
      kickBall(ball, player, dirX, dirY, speed, 16, { shotType: 'pass', targetId });
      if (isHome) match.stats.homePassesAttempted += 1;
      else match.stats.awayPassesAttempted += 1;
      spawnTurfSpray(atmo, player.x, player.y + 6, -dirX, -dirY, 7, '#67c87e');
      sound.playKick(0.42, false);
      if (chain >= 2) sound.playTempoChime(chain);

      if (isHome && targetId) {
        homeControlId = targetId;
      }
      if (match.mode === 'drill' && match.drillState?.drill.goalType === 'tempo_chain') {
        match.drillState.progress = Math.max(match.drillState.progress, tempo.homeChain);
        if (match.drillState.progress >= match.drillState.drill.targetValue) {
          match.drillState.completed = true;
          sound.playWhistle('short');
        }
      }
      return;
    }

    // 3. Lofted Through-Ball / Whipped Cross
    if (actions.through) {
      const candidate = findBestPassTarget(player, aimX, aimY, players);
      const chain = onPlayerReleaseAction(player, 'through', tempo, players);
      let dirX = aimX;
      let dirY = aimY;
      let targetId = null;
      if (candidate) {
        dirX = candidate.mate.x + attackingDir * 64 + candidate.mate.vx * 0.25 - player.x;
        dirY = candidate.mate.y + candidate.mate.vy * 0.25 - player.y;
        targetId = candidate.mate.id;
      }
      kickBall(ball, player, dirX, dirY, BALL_PHYSICS.throughPassSpeed + chain * 24, BALL_PHYSICS.throughPassLoft, {
        shotType: 'through',
        targetId,
        spin: (dirY < 0 ? 1 : -1) * 55,
      });
      if (isHome) match.stats.homePassesAttempted += 1;
      else match.stats.awayPassesAttempted += 1;
      sound.playKick(0.58, false);
      if (isHome && targetId) homeControlId = targetId;
      return;
    }
  } else if (actions.tackle && player.tackleCooldown <= 0) {
    // Defensive standing lunge / interception burst!
    const lungeDirX = Math.cos(player.facing);
    const lungeDirY = Math.sin(player.facing);
    player.vx += lungeDirX * 150;
    player.vy += lungeDirY * 150;
    player.tackleCooldown = PLAYER_TUNING.tackleCooldownSec;
    player.stamina = Math.max(0, player.stamina - 8);
    spawnTurfSpray(atmo, player.x, player.y + 8, -lungeDirX, -lungeDirY, 6, '#50a666');
  }
}

function resolveBallPossessionAndTackles(events) {
  if (ball.inGoalSide) return;

  // Keep ball smoothly at owner's boots while dribbling.
  if (ball.ownerId !== null) {
    const owner = players.find((p) => p.id === ball.ownerId);
    if (owner) {
      const lead = PLAYER_TUNING.radius + 6.5;
      ball.x = owner.x + Math.cos(owner.facing) * lead;
      ball.y = owner.y + Math.sin(owner.facing) * lead;
      ball.vx = owner.vx;
      ball.vy = owner.vy;

      // Check tackles by nearby opposing players!
      for (const opp of players) {
        if (opp.team === owner.team || opp.role === 'GK' || opp.tackleCooldown > 0) continue;
        const d = Math.hypot(opp.x - ball.x, opp.y - ball.y);
        if (d < PLAYER_TUNING.tackleRange - 4) {
          const oppPressPower = opp.press + (opp.isPressing ? 12 : 0) + (opp.stamina > 30 ? 8 : -10);
          const ownerHoldPower = owner.pace * 0.5 + owner.pass * 0.5 + (owner.stamina > 25 ? 8 : -14);
          if (oppPressPower + Math.random() * 24 > ownerHoldPower + 12) {
            const wasPressTrap = tempo.activePressTrap && tempo.activePressTrap.targetId === owner.id;
            ball.ownerId = opp.id;
            opp.tackleCooldown = PLAYER_TUNING.tackleCooldownSec;
            owner.tackleCooldown = PLAYER_TUNING.tackleCooldownSec * 1.1;
            onPlayerReceiveBall(opp, ball, tempo, players);
            ball.lastTouchTeam = opp.team;
            ball.lastTouchPlayerId = opp.id;

            if (opp.team === 'home') {
              match.stats.homeTackles += 1;
              if (wasPressTrap) match.stats.homePressTurnovers += 1;
              homeControlId = opp.id;
            } else {
              match.stats.awayTackles += 1;
              if (wasPressTrap) match.stats.awayPressTurnovers += 1;
            }
            sound.playKick(0.35, false);
            spawnTurfSpray(atmo, ball.x, ball.y, opp.vx, opp.vy, 9, '#62c47b');
            match.commentary = wasPressTrap
              ? `Pressing trap springs! ${opp.name} wins possession high up the pitch!`
              : `Clean challenge by ${opp.name}!`;

            if (
              opp.team === 'home' &&
              match.mode === 'drill' &&
              match.drillState?.drill.goalType === 'press_turnover'
            ) {
              match.drillState.progress += 1;
              if (match.drillState.progress >= match.drillState.drill.targetValue) {
                match.drillState.completed = true;
                sound.playWhistle('short');
              }
            }
            events.push({ type: 'tackle', team: opp.team, player: opp });
            break;
          }
        }
      }
    }
    return;
  }

  // Loose ball pickup check (only when ball is below chest/head control height `z < 24`).
  if (ball.z > 24) return;
  for (const p of players) {
    if (p.role === 'GK') continue;
    // Prevent kicker from immediately re-grabbing their own kick on frame 1.
    if (ball.lastTouchPlayerId === p.id && ball.kickOrigin) {
      if (Math.hypot(ball.x - ball.kickOrigin.x, ball.y - ball.kickOrigin.y) < 34) continue;
    }
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < PLAYER_TUNING.radius + BALL_PHYSICS.radius + 3.5) {
      const prevTeam = ball.lastTouchTeam;
      const touchQuality = onPlayerReceiveBall(p, ball, tempo, players);
      if (prevTeam === p.team && ball.lastTouchPlayerId !== p.id) {
        if (p.team === 'home') match.stats.homePassesCompleted += 1;
        else match.stats.awayPassesCompleted += 1;
      }

      if (touchQuality === 'heavy_touch') {
        ball.vx *= 0.45;
        ball.vy *= 0.45;
        match.commentary = `Heavy first touch from tired ${p.name} — watch stamina!`;
      } else {
        ball.ownerId = p.id;
        ball.lastTouchTeam = p.team;
        ball.lastTouchPlayerId = p.id;
        ball.lastPassTargetId = null;
        ball.shotType = 'none';
        if (p.team === 'home') homeControlId = p.id;
        if (p.team === 'away' && match.mode === 'versus') awayControlId = p.id;
      }
      break;
    }
  }
}

function clampPlayersToPitch() {
  for (const p of players) {
    p.x = Math.max(PITCH.left + 10, Math.min(PITCH.right - 10, p.x));
    p.y = Math.max(PITCH.top + 10, Math.min(PITCH.bottom - 10, p.y));
    const spd = Math.hypot(p.vx, p.vy);
    if (spd > 15) {
      p.stridePhase += (spd * 0.095) * (1 / 60);
    }
  }
}

function processMatchEvents(events) {
  for (const ev of events) {
    if (ev.type === 'shot') {
      if (ev.team === 'away') {
        match.stats.awayShots += 1;
        match.stats.awayXg += estimateShotXg(ev.x, ev.y, -match.homeAttackDir, ev.rising);
        sound.playKick(0.72, ev.rising);
      }
    } else if (ev.type === 'pass') {
      if (ev.team === 'away') match.stats.awayPassesAttempted += 1;
      sound.playKick(0.38, false);
    } else if (ev.type === 'save') {
      if (ball.lastTouchTeam === 'home') match.stats.homeOnTarget += 1;
      else match.stats.awayOnTarget += 1;
      sound.playKick(0.55, false);
      match.commentary = ev.caught
        ? `Strong hands from ${ev.keeper} to claim the strike!`
        : `Fingertip diving save by ${ev.keeper}!`;
    } else if (ev.type === 'post_hit') {
      match.hitStopTimer = MATCH_RULES.hitStopPostSec;
      match.shakeTimer = 0.24;
      match.shakeIntensity = 6;
      sound.playPostClang();
      match.commentary = 'CLANG! Rattles off the woodwork!';
    } else if (ev.type === 'net_impact') {
      triggerNetImpact(atmo, ev.side, ev.y, 1.35);
      sound.playNetSwish();
    } else if (ev.type === 'goal') {
      // Determine actual scoring team based on conceding side & current half direction!
      const homeDefendsLeft = match.homeAttackDir > 0;
      const scoringTeam =
        (ev.concedingSide === 'right' && homeDefendsLeft) ||
        (ev.concedingSide === 'left' && !homeDefendsLeft)
          ? 'home'
          : 'away';
      const scoringClub = scoringTeam === 'home' ? match.homeClub : match.awayClub;

      if (scoringTeam === 'home') {
        match.homeScore += 1;
        match.stats.homeOnTarget += 1;
      } else {
        match.awayScore += 1;
        match.stats.awayOnTarget += 1;
      }

      const scorer = players.find((p) => p.id === ball.lastTouchPlayerId) ?? players.find((p) => p.team === scoringTeam && p.role === 'FWD');
      const assister = players.find((p) => p.id === ball.assistPlayerId && p.team === scoringTeam && p.id !== scorer?.id);
      if (scorer) scorer.goals += 1;
      if (assister) assister.assists += 1;

      const clockInfo = getMatchClockDisplay(match);
      const chainVal = scoringTeam === 'home' ? tempo.homeChain : tempo.awayChain;
      const isRising = ev.shotType === 'rising' || ball.peakZ > 15;

      match.goalLog.push({
        team: scoringTeam,
        minute: clockInfo.minute,
        scorerName: scorer?.name ?? scoringClub.code,
        assistName: assister?.name ?? null,
        speedKmh: ev.speedKmh,
      });

      match.goalBanner = {
        club: scoringClub,
        scorerName: scorer?.name ?? scoringClub.name,
        assistName: assister?.name ?? null,
        minute: clockInfo.minute,
        speedKmh: ev.speedKmh,
        rising: isRising,
        tempoChain: chainVal,
      };
      match.phase = 'goal';
      match.phaseTimer = MATCH_RULES.goalCelebrationSec;
      match.hitStopTimer = MATCH_RULES.hitStopGoalSec;
      match.shakeTimer = 0.42;
      match.shakeIntensity = 9;
      match.flashTimer = 0.20;
      match.commentary = `GOAL! ${scorer?.name ?? scoringClub.code} finds the net (${ev.speedKmh || 94} km/h)!`;

      triggerCrowdGoalEruption(atmo, scoringTeam, scoringClub);
      sound.playNetSwish();
      sound.playCrowdRoar(2.2);

      // Drill completion check
      if (match.mode === 'drill' && match.drillState && scoringTeam === 'home') {
        const gt = match.drillState.drill.goalType;
        if (gt === 'goal' || (gt === 'rising_goal' && (isRising || ev.speedKmh >= 75))) {
          match.drillState.progress = match.drillState.drill.targetValue;
          match.drillState.completed = true;
        }
      }
    } else if (ev.type === 'out_touchline' || ev.type === 'out_endline') {
      if (match.phase === 'playing') {
        handleOutOfBoundsRestart(ev, players, ball, match);
        sound.playWhistle('short');
      }
    } else if (ev.type === 'whistle_half') {
      sound.playWhistle('half');
    } else if (ev.type === 'whistle_full') {
      sound.playWhistle('full');
      sound.playCrowdRoar(2.0);
      renderFullTimeOverlay(overlay, match, tempo, players, uiHandlers);
    }
  }
}

function stepGame(dt) {
  timeSec += dt;

  // Background ambient crowd animation even on title/fulltime
  if (match.phase === 'title' || match.phase === 'fulltime' || paused) {
    stepStadiumAtmosphere(atmo, ball, dt, timeSec, match.stadium.weather);
    return;
  }

  // Slow-motion instant replay mode
  if (replay.playing) {
    stepReplayPlayback(replay, ball, players);
    stepStadiumAtmosphere(atmo, ball, dt * 0.5, timeSec, match.stadium.weather);
    return;
  }

  // Sakurai Hit-Stop freeze frame on thunderous goals & post hits!
  if (match.hitStopTimer > 0) {
    match.hitStopTimer = Math.max(0, match.hitStopTimer - dt);
    return;
  }

  if (match.shakeTimer > 0) match.shakeTimer = Math.max(0, match.shakeTimer - dt);
  if (match.flashTimer > 0) match.flashTimer = Math.max(0, match.flashTimer - dt);

  input.step(dt);
  const actions = input.consumeQueuedActions();
  const events = [];

  // Handle goal celebration & halftime transition countdowns.
  if (match.phase === 'goal') {
    match.phaseTimer -= dt;
    stepBallPhysics(ball, dt, match.stadium, events);
    stepStadiumAtmosphere(atmo, ball, dt, timeSec, match.stadium.weather);
    if (match.phaseTimer <= 0) {
      if (match.mode === 'drill') {
        if (match.drillState?.completed) {
          match.drillIndex = (match.drillIndex + 1) % 6;
        }
        arrangeKickoffPositions(players, ball, match, 'home');
        match.drillState = initDrillState(match.drillIndex, players, ball);
        homeControlId = match.drillState.controlId ?? players[1].id;
        match.commentary = match.drillState.instruction;
      } else {
        const conceding = match.goalBanner?.club.id === match.homeClub.id ? 'away' : 'home';
        arrangeKickoffPositions(players, ball, match, conceding);
        homeControlId = players.find((p) => p.team === 'home' && p.role === 'FWD')?.id ?? players[1].id;
        match.commentary = `Play resumes! ${conceding === 'home' ? match.homeClub.code : match.awayClub.code} kick off.`;
      }
      match.goalBanner = null;
      match.phase = 'playing';
      sound.playWhistle('short');
    }
    return;
  }

  if (match.phase === 'halftime') {
    match.phaseTimer -= dt;
    stepStadiumAtmosphere(atmo, ball, dt, timeSec, match.stadium.weather);
    if (match.phaseTimer <= 0) {
      arrangeKickoffPositions(players, ball, match, 'away');
      homeControlId = players.find((p) => p.team === 'home' && p.role === 'FWD')?.id ?? players[1].id;
      match.phase = 'playing';
      match.commentary = `Second half underway! ${match.homeClub.code} now attack the ${match.homeAttackDir > 0 ? 'right' : 'left'} goal.`;
      sound.playWhistle('short');
    }
    return;
  }

  // Auto-switch or manual Q-switch for Player 1 when not holding the ball.
  const owner = players.find((p) => p.id === ball.ownerId);
  if (actions.switchPlayer && (!owner || owner.team !== 'home')) {
    const next = pickNearestOutfield(players, 'home', ball.x, ball.y, homeControlId);
    if (next) homeControlId = next.id;
  } else if (!owner && ball.lastPassTargetId === null) {
    const nearest = pickNearestOutfield(players, 'home', ball.x, ball.y);
    const curr = players.find((p) => p.id === homeControlId);
    if (nearest && curr && Math.hypot(nearest.x - ball.x, nearest.y - ball.y) + 45 < Math.hypot(curr.x - ball.x, curr.y - ball.y)) {
      homeControlId = nearest.id;
    }
  }

  // Step human-controlled P1 (and optional P2 in local versus)
  const p1 = players.find((p) => p.id === homeControlId);
  const p1Move = input.getMoveVector(match.mode === 'versus');
  if (p1) {
    resolveHumanControl(p1, p1Move, actions, true, dt, events);
  }

  if (match.mode === 'versus' && awayControlId) {
    const p2 = players.find((p) => p.id === awayControlId);
    if (p2) {
      const p2Move = input.getP2MoveVector();
      const p2Actions = {
        pass: actions.p2Pass,
        through: false,
        tackle: actions.p2Shot,
        switchPlayer: false,
        shotPower: actions.p2Shot ? 0.72 : null,
      };
      resolveHumanControl(p2, p2Move, p2Actions, false, dt, events);
    }
  }

  // Step Team AI (off-ball triangles, pressing traps, cover shadows, goalkeepers)
  stepTeamAI({
    players,
    ball,
    tempo,
    match,
    homeControlId,
    awayControlId,
    homePressTrigger: p1Move.press,
    awayPressTrigger: false,
    dt,
    events,
  });

  clampPlayersToPitch();
  stepBallPhysics(ball, dt, match.stadium, events);
  resolveBallPossessionAndTackles(events);
  stepTempoTimers(tempo, dt);
  if (match.mode !== 'drill') {
    stepMatchClock(match, players, ball, dt, events);
  }
  stepStadiumAtmosphere(atmo, ball, dt, timeSec, match.stadium.weather);
  processMatchEvents(events);
  recordReplayFrame(replay, ball, players);
}

function renderFrame() {
  ctx.save();

  // Micro screen-shake on thunderous goals & post hits
  if (match.shakeTimer > 0) {
    const mag = match.shakeIntensity * (match.shakeTimer / 0.42);
    ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
  }

  // 1. Stadium bowl, mowed turf stripes, chalk lines, ad boards, corner flags
  drawPitchAndStadium(ctx, match.stadium, timeSec);

  // 2. Reactive stadium crowd across all 4 tiered stands
  drawStadiumCrowd(ctx, atmo, timeSec);

  // 3. Back layer of both goal nets (deforms smoothly via spring mesh)
  drawGoalNetAndFrame(ctx, 'left', atmo, 'back');
  drawGoalNetAndFrame(ctx, 'right', atmo, 'back');

  // 4. Tactical overlays (Pressing Trap cover shadow, First-Touch lane, aim vector)
  drawTacticalOverlays(
    ctx,
    players,
    ball,
    tempo,
    homeControlId,
    input.state.mouseActive ? { x: input.state.mouseX, y: input.state.mouseY } : null,
    timeSec
  );

  // 5. All players with high-contrast kits, squad numbers, boots, stamina & charge arcs
  const charge = input.getChargeFraction();
  drawPlayers(ctx, players, match, homeControlId, awayControlId, charge, timeSec);

  // 6. 3D match ball, ground shadow, rising-shot luminous arc, and live speed callout
  drawMatchBall(ctx, ball);

  // 7. Front layer of goal posts & crossbars over ball for crisp depth
  drawGoalNetAndFrame(ctx, 'left', atmo, 'front');
  drawGoalNetAndFrame(ctx, 'right', atmo, 'front');

  // 8. Turf spray particles, goal confetti ribbons, and rain streaks
  drawCrowdParticlesAndConfetti(ctx, atmo, match.stadium.weather);

  // Subtle goal flash accent
  if (match.flashTimer > 0) {
    ctx.fillStyle = `rgba(255, 250, 224, ${(match.flashTimer / 0.2) * 0.22})`;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }

  ctx.restore();

  // 9. Broadcast Scoreboard Bug, Tempo Chain Meter, Bottom Tactical Tray & GOAL! Banner
  drawBroadcastHud(ctx, match, tempo, players, homeControlId, charge, replay.playing);
}

// Check for ?shot=<scenario> query parameter for deterministic browser screenshot staging.
const urlParams = new URLSearchParams(window.location.search);
const shotParam = urlParams.get('shot');

if (shotParam) {
  arrangeKickoffPositions(players, ball, match, 'home');
  loadMatchHighlight(shotParam, {
    match,
    players,
    ball,
    tempo,
    atmo,
    setControlId: (id) => {
      homeControlId = id;
    },
  });
  if (shotParam === 'fulltime') {
    renderFullTimeOverlay(overlay, match, tempo, players, uiHandlers);
  } else {
    hideOverlay(overlay);
  }
  renderFrame();
} else {
  // Show polished live stadium behind the Club & Match setup title overlay!
  arrangeKickoffPositions(players, ball, match, 'home');
  renderTitleOverlay(overlay, setupConfig, uiHandlers);

  let lastTs = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    stepGame(dt);
    renderFrame();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
