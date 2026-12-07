// Ring-buffer instant replay recorder and match highlight loader for slow-motion playback.
import { PITCH } from './config.js';
import { kickBall, stepBallPhysics } from './ballPhysics.js';
import { triggerCrowdGoalEruption, triggerNetImpact, stepStadiumAtmosphere, spawnTurfSpray } from './crowdAndNets.js';

const MAX_REPLAY_FRAMES = 180;

export function createReplayRecorder() {
  return {
    frames: [],
    playing: false,
    cursor: 0,
    playbackSpeed: 0.45,
  };
}

export function recordReplayFrame(recorder, ball, players) {
  if (recorder.playing) return;
  recorder.frames.push({
    ball: {
      x: ball.x,
      y: ball.y,
      z: ball.z,
      rollAngle: ball.rollAngle,
      shotType: ball.shotType,
      shotSpeedKmh: ball.shotSpeedKmh,
      trail: ball.trail.map((pt) => ({ ...pt })),
    },
    players: players.map((p) => ({
      id: p.id,
      x: p.x,
      y: p.y,
      facing: p.facing,
      stridePhase: p.stridePhase,
      stamina: p.stamina,
    })),
  });
  if (recorder.frames.length > MAX_REPLAY_FRAMES) {
    recorder.frames.shift();
  }
}

export function startReplayPlayback(recorder) {
  if (recorder.frames.length < 30) return false;
  recorder.playing = true;
  recorder.cursor = Math.max(0, recorder.frames.length - 125);
  return true;
}

export function stepReplayPlayback(recorder, ball, players) {
  if (!recorder.playing) return false;
  const idx = Math.floor(recorder.cursor);
  if (idx >= recorder.frames.length) {
    recorder.playing = false;
    return false;
  }
  const frame = recorder.frames[idx];
  ball.x = frame.ball.x;
  ball.y = frame.ball.y;
  ball.z = frame.ball.z;
  ball.rollAngle = frame.ball.rollAngle;
  ball.shotType = frame.ball.shotType;
  ball.shotSpeedKmh = frame.ball.shotSpeedKmh;
  ball.trail = frame.ball.trail;

  for (let i = 0; i < players.length && i < frame.players.length; i++) {
    const snap = frame.players[i];
    const p = players[i];
    p.x = snap.x;
    p.y = snap.y;
    p.facing = snap.facing;
    p.stridePhase = snap.stridePhase;
    p.stamina = snap.stamina;
  }

  recorder.cursor += recorder.playbackSpeed;
  return true;
}

export function loadMatchHighlight(clipName, { match, players, ball, tempo, atmo, setControlId }) {
  const home = players.filter((p) => p.team === 'home');
  const away = players.filter((p) => p.team === 'away');
  const place = (p, nx, ny, facing = 0, stamina = 82) => {
    if (!p) return;
    p.x = PITCH.left + nx * PITCH.width;
    p.y = PITCH.top + ny * PITCH.height;
    p.facing = facing;
    p.stamina = stamina;
    p.vx = Math.cos(facing) * 45;
    p.vy = Math.sin(facing) * 45;
    p.firstTouchWindow = 0;
    p.isPressing = false;
  };

  if (clipName === 'rising_shot') {
    match.phase = 'playing';
    match.half = 2;
    match.elapsedReal = match.realDuration * (78.2 / 90); // 78:12
    match.homeScore = 2;
    match.awayScore = 1;
    match.homeAttackDir = 1;
    match.homeShape = 'high_press';
    match.stats.homePossessionSec = 88;
    match.stats.awayPossessionSec = 64;
    match.commentary = 'M. Varga unleashes a 108 km/h rising strike off a 3x One-Touch chain!';
    tempo.homeChain = 3;
    tempo.homeChainTimer = 3.5;
    tempo.bestHomeChain = 3;
    tempo.lastBannerText = '3x ONE-TOUCH VOLLEY!';
    tempo.lastBannerTimer = 1.2;

    place(home[0], 0.045, 0.50, 0, 96);
    place(home[1], 0.34, 0.28, 0.1, 76);
    place(home[2], 0.36, 0.72, -0.1, 72);
    place(home[3], 0.57, 0.32, 0.2, 68);
    place(home[4], 0.63, 0.64, -0.25, 62);
    place(home[5], 0.75, 0.56, -0.24, 58);
    place(home[6], 0.84, 0.26, 0.3, 64);

    place(away[0], 0.968, 0.50, Math.PI, 90);
    away[0].diveTimer = 0.35;
    away[0].vy = -210;
    away[0].y = PITCH.cy - 22;
    place(away[1], 0.81, 0.60, Math.PI, 44);
    place(away[2], 0.80, 0.39, Math.PI, 56);
    place(away[3], 0.66, 0.45, Math.PI, 49);
    place(away[4], 0.60, 0.74, Math.PI, 63);
    place(away[5], 0.42, 0.41, Math.PI, 71);
    place(away[6], 0.45, 0.68, Math.PI, 69);

    setControlId(home[5].id);
    ball.x = home[5].x + 14;
    ball.y = home[5].y - 4;
    ball.z = 2;
    kickBall(ball, home[5], (PITCH.right - 4) - ball.x, (PITCH.cy - 44) - ball.y, 745, 265, {
      shotType: 'rising',
      spin: -115,
      risingLift: 145,
    });
    ball.shotSpeedKmh = 108;
    spawnTurfSpray(atmo, home[5].x + 8, home[5].y + 4, 1, -0.3, 14, '#7cd690');
    const ev = [];
    for (let i = 0; i < 14; i++) {
      stepBallPhysics(ball, 1 / 60, match.stadium, ev);
      stepStadiumAtmosphere(atmo, ball, 1 / 60, 12.4 + i / 60, match.stadium.weather);
    }
    atmo.excitement = 0.85;
    return;
  }

  if (clipName === 'pass_press') {
    match.phase = 'playing';
    match.half = 1;
    match.elapsedReal = match.realDuration * (36.45 / 90); // 36:27
    match.homeScore = 1;
    match.awayScore = 1;
    match.homeAttackDir = 1;
    match.homeShape = 'high_press';
    match.stats.homePossessionSec = 42;
    match.stats.awayPossessionSec = 31;
    match.commentary = 'T. Benali threads a crisp zip pass through the Nordfjord pressing trap!';
    tempo.homeChain = 2;
    tempo.homeChainTimer = 3.2;
    tempo.bestHomeChain = 2;

    place(home[0], 0.045, 0.50, 0, 98);
    place(home[1], 0.24, 0.30, 0.1, 84);
    place(home[2], 0.27, 0.72, -0.1, 80);
    place(home[3], 0.43, 0.62, -0.45, 68);
    place(home[4], 0.61, 0.34, 0.12, 74);
    place(home[5], 0.75, 0.24, 0.05, 65);
    place(home[6], 0.72, 0.68, -0.1, 71);

    place(away[0], 0.96, 0.50, Math.PI, 95);
    place(away[1], 0.78, 0.36, Math.PI, 73);
    place(away[2], 0.77, 0.65, Math.PI, 76);
    place(away[3], 0.50, 0.57, 2.7, 34);
    away[3].isPressing = true;
    place(away[4], 0.51, 0.43, 2.2, 39);
    away[4].isPressing = true;
    place(away[5], 0.36, 0.38, Math.PI, 68);
    place(away[6], 0.38, 0.67, Math.PI, 64);

    setControlId(home[4].id);
    home[4].firstTouchWindow = 0.48;
    tempo.activePressTrap = {
      team: 'away',
      targetId: home[3].id,
      presserIds: [away[3].id, away[4].id],
      coverFromX: away[4].x,
      coverFromY: away[4].y,
      coverToX: home[3].x,
      coverToY: home[3].y,
      intensity: 0.9,
    };

    ball.x = home[3].x + 14;
    ball.y = home[3].y - 8;
    kickBall(ball, home[3], home[4].x - ball.x, home[4].y - ball.y, 510, 14, {
      shotType: 'pass',
      targetId: home[4].id,
    });
    spawnTurfSpray(atmo, home[3].x + 8, home[3].y - 4, 0.8, -0.5, 12, '#6ed488');
    const ev = [];
    for (let i = 0; i < 16; i++) {
      stepBallPhysics(ball, 1 / 60, match.stadium, ev);
      stepStadiumAtmosphere(atmo, ball, 1 / 60, 6.2 + i / 60, match.stadium.weather);
    }
    return;
  }

  if (clipName === 'goal_eruption') {
    // Synced directly 2 seconds after Shot 1's 78:12 rising strike -> 78:14 net rip & stadium eruption!
    match.phase = 'goal';
    match.half = 2;
    match.elapsedReal = match.realDuration * (78.24 / 90); // 78:14
    match.homeScore = 3;
    match.awayScore = 1;
    match.homeAttackDir = 1;
    match.homeShape = 'high_press';
    match.stats.homePossessionSec = 89;
    match.stats.awayPossessionSec = 64;
    match.commentary = 'GOAL! M. Varga rifles a 108 km/h rising volley into the roof of the net!';
    match.goalBanner = {
      club: match.homeClub,
      scorerName: 'M. Varga',
      assistName: 'S. Takahashi',
      minute: 79,
      speedKmh: 108,
      rising: true,
      tempoChain: 3,
    };
    tempo.homeChain = 3;
    tempo.homeChainTimer = 3.5;

    place(home[0], 0.08, 0.50, 0, 95);
    place(home[1], 0.42, 0.30, 0.1, 78);
    place(home[2], 0.44, 0.70, -0.1, 74);
    place(home[3], 0.65, 0.36, 0.15, 68);
    place(home[4], 0.70, 0.60, -0.1, 64);
    place(home[5], 0.82, 0.48, 0.1, 62);
    place(home[6], 0.87, 0.27, 0.4, 67);

    place(away[0], 0.965, 0.45, Math.PI, 86);
    away[0].diveTimer = 0.28;
    place(away[1], 0.83, 0.60, Math.PI, 48);
    place(away[2], 0.81, 0.39, Math.PI, 55);
    place(away[3], 0.69, 0.48, Math.PI, 52);
    place(away[4], 0.62, 0.72, Math.PI, 60);
    place(away[5], 0.48, 0.40, Math.PI, 69);
    place(away[6], 0.50, 0.65, Math.PI, 66);

    setControlId(home[5].id);
    ball.x = PITCH.right + 23;
    ball.y = PITCH.cy - 28;
    ball.z = 12;
    ball.inGoalSide = 'right';
    ball.shotType = 'rising';
    ball.trail = [
      { x: PITCH.right - 140, y: PITCH.cy + 14, z: 18, type: 'rising', speed: 700, age: 0.22 },
      { x: PITCH.right - 95, y: PITCH.cy + 2, z: 24, type: 'rising', speed: 690, age: 0.18 },
      { x: PITCH.right - 50, y: PITCH.cy - 10, z: 25, type: 'rising', speed: 680, age: 0.13 },
      { x: PITCH.right - 10, y: PITCH.cy - 21, z: 20, type: 'rising', speed: 650, age: 0.08 },
      { x: PITCH.right + 23, y: PITCH.cy - 28, z: 12, type: 'rising', speed: 300, age: 0.02 },
    ];

    triggerNetImpact(atmo, 'right', PITCH.cy - 28, 2.5);
    triggerCrowdGoalEruption(atmo, 'home', match.homeClub);
    for (let i = 0; i < 46; i++) {
      atmo.confetti.push({
        x: PITCH.right - 25 + (Math.random() - 0.3) * 145,
        y: PITCH.cy + (Math.random() - 0.5) * 320,
        vx: (Math.random() - 0.5) * 60,
        vy: (Math.random() - 0.5) * 60,
        rot: Math.random() * Math.PI * 2,
        vrot: 4,
        size: 5 + Math.random() * 4.5,
        color: i % 3 === 0 ? '#e8b949' : i % 3 === 1 ? match.homeClub.primary : '#ffffff',
        life: 2.2,
        maxLife: 2.5,
      });
    }
    for (let i = 0; i < 6; i++) {
      stepStadiumAtmosphere(atmo, ball, 1 / 60, 14.1 + i / 60, match.stadium.weather);
    }
    return;
  }

  if (clipName === 'fulltime') {
    match.phase = 'fulltime';
    match.half = 2;
    match.elapsedReal = match.realDuration;
    match.homeScore = 3;
    match.awayScore = 1;
    match.commentary = 'Full Time! Valenboro FC 3 - 1 Nordfjord Athletic — M. Varga Man of the Match.';
    match.stats.homePossessionSec = 104;
    match.stats.awayPossessionSec = 76;
    match.stats.homeShots = 11;
    match.stats.awayShots = 6;
    match.stats.homeOnTarget = 7;
    match.stats.awayOnTarget = 3;
    match.stats.homeXg = 2.64;
    match.stats.awayXg = 1.08;
    match.stats.homePassesAttempted = 48;
    match.stats.homePassesCompleted = 42;
    match.stats.awayPassesAttempted = 39;
    match.stats.awayPassesCompleted = 31;
    match.stats.homePressTurnovers = 7;
    match.stats.awayPressTurnovers = 3;
    tempo.bestHomeChain = 4;
    tempo.bestAwayChain = 2;
    match.goalLog = [
      { team: 'home', minute: 23, scorerName: 'M. Varga', speedKmh: 96 },
      { team: 'away', minute: 51, scorerName: 'E. Falk', speedKmh: 91 },
      { team: 'home', minute: 79, scorerName: 'M. Varga', speedKmh: 108 },
      { team: 'home', minute: 88, scorerName: 'C. Delgado', speedKmh: 102 },
    ];
    home[5].goals = 2;
    home[4].assists = 2;
    home[6].goals = 1;
    away[5].goals = 1;
    triggerCrowdGoalEruption(atmo, 'home', match.homeClub);
    for (let i = 0; i < 12; i++) {
      stepStadiumAtmosphere(atmo, ball, 1 / 60, 18.0 + i / 60, match.stadium.weather);
    }
  }
}

