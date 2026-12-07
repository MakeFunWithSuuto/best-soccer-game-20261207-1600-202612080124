// Match rules, football clock with stoppage time, set-piece restarts, cup bracket, and match statistics.
import { MATCH_RULES, PITCH, PLAYER_TUNING } from './config.js';
import { getClubById, getStadiumById, CLUBS } from './clubs.js';
import { getFormationSlots } from './formations.js';
import { resetBallToSpot } from './ballPhysics.js';

export function createMatchState(options = {}) {
  const homeClub = getClubById(options.homeClubId ?? 'valenboro');
  const awayClub = getClubById(options.awayClubId ?? 'nordfjord');
  const stadium = getStadiumById(options.stadiumId ?? 'floodlight');
  const teamSize = options.teamSize ?? 7;

  return {
    mode: options.mode ?? 'quick', // 'quick' | 'cup' | 'drill' | 'versus'
    phase: 'title',                // 'title' | 'kickoff' | 'playing' | 'goal' | 'halftime' | 'fulltime' | 'replay'
    homeClub,
    awayClub,
    stadium,
    teamSize,
    difficulty: options.difficulty ?? 'pro',
    realDuration: options.realDuration ?? MATCH_RULES.defaultRealSeconds,
    elapsedReal: 0,
    half: 1,
    stoppageMinutes: 2,
    homeScore: 0,
    awayScore: 0,
    homeAttackDir: 1, // +1 attacks right goal in 1st half, -1 in 2nd half
    homeShape: homeClub.style ?? 'high_press',
    awayShape: awayClub.style ?? 'balanced',
    phaseTimer: 0,
    hitStopTimer: 0,
    shakeTimer: 0,
    shakeIntensity: 0,
    flashTimer: 0,
    goalBanner: null,
    commentary: 'Floodlights on. Shape your passes, trigger the press, and strike rising volleys.',
    commentaryTimer: 0,
    goalLog: [],
    stats: createEmptyStats(),
    cup: options.cup ?? null,
    drillIndex: options.drillIndex ?? 0,
    drillState: null,
  };
}

export function createEmptyStats() {
  return {
    homePossessionSec: 0,
    awayPossessionSec: 0,
    homeShots: 0,
    awayShots: 0,
    homeOnTarget: 0,
    awayOnTarget: 0,
    homeXg: 0,
    awayXg: 0,
    homePassesAttempted: 0,
    homePassesCompleted: 0,
    awayPassesAttempted: 0,
    awayPassesCompleted: 0,
    homeTackles: 0,
    awayTackles: 0,
    homePressTurnovers: 0,
    awayPressTurnovers: 0,
    homeSaves: 0,
    awaySaves: 0,
  };
}

export function createPlayersForMatch(match) {
  const players = [];
  const teams = [
    { key: 'home', club: match.homeClub, dir: match.homeAttackDir, shape: match.homeShape },
    { key: 'away', club: match.awayClub, dir: -match.homeAttackDir, shape: match.awayShape },
  ];

  let nextId = 1;
  for (const t of teams) {
    const slots = getFormationSlots(match.teamSize, t.shape);
    for (let i = 0; i < match.teamSize; i++) {
      const bio = t.club.roster[i % t.club.roster.length];
      const slot = slots[i];
      // Compress slightly onto own half for kickoff readiness.
      const nx = t.dir > 0 ? Math.min(0.46, slot.nx * 0.78) : Math.max(0.54, 1 - slot.nx * 0.78);
      players.push({
        id: nextId++,
        team: t.key,
        slotIndex: i,
        num: bio.num,
        name: bio.name,
        role: bio.role,
        pace: bio.pace,
        pass: bio.pass,
        shot: bio.shot,
        press: bio.press,
        x: PITCH.left + nx * PITCH.width,
        y: PITCH.top + slot.ny * PITCH.height,
        vx: 0,
        vy: 0,
        facing: t.dir > 0 ? 0 : Math.PI,
        stamina: PLAYER_TUNING.staminaMax,
        fatigueTimer: 0,
        firstTouchWindow: 0,
        tackleCooldown: 0,
        diveTimer: 0,
        isPressing: false,
        stridePhase: Math.random() * Math.PI * 2,
        aiDecisionTimer: 0.4 + Math.random() * 0.3,
        goals: 0,
        assists: 0,
      });
    }
  }
  return players;
}

export function arrangeKickoffPositions(players, ball, match, kickoffTeam) {
  resetBallToSpot(ball, PITCH.cx, PITCH.cy);
  for (const p of players) {
    const dir = p.team === 'home' ? match.homeAttackDir : -match.homeAttackDir;
    const shape = p.team === 'home' ? match.homeShape : match.awayShape;
    const slots = getFormationSlots(match.teamSize, shape);
    const slot = slots[p.slotIndex];
    const compressedNx = p.role === 'GK' ? slot.nx : Math.min(0.46, slot.nx * 0.74);
    const nx = dir > 0 ? compressedNx : 1 - compressedNx;

    p.x = PITCH.left + nx * PITCH.width;
    p.y = PITCH.top + slot.ny * PITCH.height;
    p.vx = 0;
    p.vy = 0;
    p.facing = dir > 0 ? 0 : Math.PI;
    p.firstTouchWindow = 0;
    p.isPressing = false;
  }

  // Place striker of kickoff team beside the center spot.
  const taker = players.find((p) => p.team === kickoffTeam && p.role === 'FWD');
  if (taker) {
    const dir = kickoffTeam === 'home' ? match.homeAttackDir : -match.homeAttackDir;
    taker.x = PITCH.cx - dir * 18;
    taker.y = PITCH.cy;
    ball.ownerId = taker.id;
    ball.lastTouchTeam = kickoffTeam;
    ball.lastTouchPlayerId = taker.id;
  }
}

export function getMatchClockDisplay(match) {
  const progress = Math.min(1, match.elapsedReal / Math.max(1, match.realDuration));
  const footballSeconds = Math.floor(progress * 90 * 60);
  const mins = Math.floor(footballSeconds / 60);
  const secs = footballSeconds % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');

  let halfLabel = match.half === 1 ? '1ST' : '2ND';
  let stoppage = '';
  if (match.phase === 'halftime') halfLabel = 'HT';
  if (match.phase === 'fulltime') {
    halfLabel = 'FT';
    return { clock: '90:00', stoppage: `+${match.stoppageMinutes}'`, halfLabel, minute: 90 };
  }
  if (mins >= 44 && match.half === 1) stoppage = `+1'`;
  if (mins >= 88 && match.half === 2) stoppage = `+${match.stoppageMinutes}'`;
  return { clock: `${mm}:${ss}`, stoppage, halfLabel, minute: Math.max(1, mins) };
}

export function estimateShotXg(x, y, attackingDir, rising) {
  const goalX = attackingDir > 0 ? PITCH.right : PITCH.left;
  const dist = Math.hypot(goalX - x, PITCH.cy - y);
  const anglePenalty = Math.abs(y - PITCH.cy) / (PITCH.height * 0.5);
  const raw = Math.max(0.03, Math.min(0.68, (1 - dist / 460) * 0.56 * (1 - anglePenalty * 0.45) + (rising ? 0.08 : 0)));
  return Number(raw.toFixed(2));
}

export function stepMatchClock(match, players, ball, dt, events) {
  if (match.phase !== 'playing') return;
  match.elapsedReal += dt;

  // Track live possession time.
  const owner = players.find((p) => p.id === ball.ownerId);
  const possTeam = owner ? owner.team : ball.lastTouchTeam;
  if (possTeam === 'home') match.stats.homePossessionSec += dt;
  else if (possTeam === 'away') match.stats.awayPossessionSec += dt;

  // Halftime check at 50% duration.
  if (match.half === 1 && match.elapsedReal >= match.realDuration * 0.5) {
    match.half = 2;
    match.phase = 'halftime';
    match.phaseTimer = MATCH_RULES.halftimePauseSec;
    match.homeAttackDir = -match.homeAttackDir;
    // Recover stamina at halftime!
    for (const p of players) {
      p.stamina = Math.min(PLAYER_TUNING.staminaMax, p.stamina + 42);
    }
    match.commentary = `Halftime whistle! Sides swap ends — ${match.homeClub.code} ${match.homeScore}-${match.awayScore} ${match.awayClub.code}.`;
    events.push({ type: 'whistle_half' });
    return;
  }

  // Full-time whistle!
  if (match.elapsedReal >= match.realDuration) {
    match.elapsedReal = match.realDuration;
    match.phase = 'fulltime';
    match.commentary = `Full time! ${match.homeClub.name} ${match.homeScore} - ${match.awayScore} ${match.awayClub.name}.`;
    events.push({ type: 'whistle_full' });
  }
}

export function handleOutOfBoundsRestart(event, players, ball, match) {
  const restartTeam = ball.lastTouchTeam === 'home' ? 'away' : 'home';
  let spotX = event.x;
  let spotY = event.y;
  let label = 'Throw-in';

  if (event.type === 'out_endline') {
    const defendingTeam = (event.side === 'left' && match.homeAttackDir > 0) || (event.side === 'right' && match.homeAttackDir < 0)
      ? 'home'
      : 'away';
    if (ball.lastTouchTeam === defendingTeam) {
      // Corner kick!
      label = 'Corner kick';
      spotX = event.side === 'left' ? PITCH.left + 12 : PITCH.right - 12;
      spotY = event.y < PITCH.cy ? PITCH.top + 12 : PITCH.bottom - 12;
    } else {
      // Goal kick!
      label = 'Goal kick';
      spotX = event.side === 'left' ? PITCH.left + 44 : PITCH.right - 44;
      spotY = PITCH.cy;
    }
  }

  resetBallToSpot(ball, spotX, spotY);
  const taker =
    label === 'Goal kick'
      ? players.find((p) => p.team === restartTeam && p.role === 'GK')
      : players
          .filter((p) => p.team === restartTeam && p.role !== 'GK')
          .sort((a, b) => Math.hypot(a.x - spotX, a.y - spotY) - Math.hypot(b.x - spotX, b.y - spotY))[0];

  if (taker) {
    taker.x = Math.max(PITCH.left + 14, Math.min(PITCH.right - 14, spotX));
    taker.y = Math.max(PITCH.top + 14, Math.min(PITCH.bottom - 14, spotY));
    taker.vx = 0;
    taker.vy = 0;
    ball.ownerId = taker.id;
    ball.lastTouchTeam = restartTeam;
    ball.lastTouchPlayerId = taker.id;
    taker.aiDecisionTimer = 0.45;
  }

  const club = restartTeam === 'home' ? match.homeClub : match.awayClub;
  match.commentary = `${label} to ${club.name}.`;
}

export function createCupBracket(homeClubId) {
  const opponents = CLUBS.filter((c) => c.id !== homeClubId).slice(0, 3);
  return {
    roundIndex: 0,
    rounds: [
      { stage: 'Quarterfinal', opponentId: opponents[0].id, stadiumId: 'sunlit', result: null },
      { stage: 'Semifinal', opponentId: opponents[1].id, stadiumId: 'dusk', result: null },
      { stage: 'Floodlight Final', opponentId: opponents[2].id, stadiumId: 'floodlight', result: null },
    ],
    champion: false,
  };
}

export function getManOfTheMatch(players, match) {
  const sorted = [...players].sort((a, b) => {
    const scoreA = a.goals * 4 + a.assists * 2.2 + (a.team === 'home' && match.homeScore >= match.awayScore ? 1 : 0);
    const scoreB = b.goals * 4 + b.assists * 2.2 + (b.team === 'home' && match.homeScore >= match.awayScore ? 1 : 0);
    return scoreB - scoreA;
  });
  return sorted[0];
}

export const TACTICAL_DRILLS = [
  {
    id: 'one_touch_triangle',
    title: 'Drill 1: One-Touch Triangle',
    instruction: 'Chain a 3x One-Touch Tempo combo inside the golden First-Touch ring.',
    goalType: 'tempo_chain',
    targetValue: 3,
    setup(players, ball) {
      resetBallToSpot(ball, PITCH.cx - 110, PITCH.cy + 40);
      const home = players.filter((p) => p.team === 'home');
      const away = players.filter((p) => p.team === 'away');
      if (home[3]) { home[3].x = PITCH.cx - 110; home[3].y = PITCH.cy + 40; ball.ownerId = home[3].id; }
      if (home[4]) { home[4].x = PITCH.cx + 15; home[4].y = PITCH.cy - 95; }
      if (home[5]) { home[5].x = PITCH.cx + 160; home[5].y = PITCH.cy + 20; }
      if (away[3]) { away[3].x = PITCH.cx + 30; away[3].y = PITCH.cy + 65; }
      return home[3]?.id ?? null;
    },
  },
  {
    id: 'rising_volley',
    title: 'Drill 2: Rising Top-Corner Strike',
    instruction: 'Hold Left-Click (or Space/K) to charge a rising shot over 80 km/h and score.',
    goalType: 'rising_goal',
    targetValue: 1,
    setup(players, ball) {
      resetBallToSpot(ball, PITCH.right - 235, PITCH.cy - 24);
      const home = players.filter((p) => p.team === 'home');
      if (home[5]) { home[5].x = PITCH.right - 235; home[5].y = PITCH.cy - 24; ball.ownerId = home[5].id; }
      if (home[6]) { home[6].x = PITCH.right - 165; home[6].y = PITCH.cy + 115; }
      return home[5]?.id ?? null;
    },
  },
  {
    id: 'press_trap',
    title: 'Drill 3: High Press Trap',
    instruction: 'Hold Right-Click (or F) to trigger a teammate press and win 2 turnovers.',
    goalType: 'press_turnover',
    targetValue: 2,
    setup(players, ball) {
      resetBallToSpot(ball, PITCH.right - 240, PITCH.cy + 60);
      const home = players.filter((p) => p.team === 'home');
      const away = players.filter((p) => p.team === 'away');
      if (away[1]) { away[1].x = PITCH.right - 240; away[1].y = PITCH.cy + 60; ball.ownerId = away[1].id; }
      if (home[5]) { home[5].x = PITCH.right - 335; home[5].y = PITCH.cy + 20; }
      if (home[6]) { home[6].x = PITCH.right - 305; home[6].y = PITCH.cy + 125; }
      return home[5]?.id ?? null;
    },
  },
  {
    id: 'whipped_cross',
    title: 'Drill 4: Lofted Cross & Finish',
    instruction: 'Use Right-Click (or E) from the flank to loft a cross into the box and score.',
    goalType: 'goal',
    targetValue: 1,
    setup(players, ball) {
      resetBallToSpot(ball, PITCH.right - 150, PITCH.bottom - 52);
      const home = players.filter((p) => p.team === 'home');
      if (home[6]) { home[6].x = PITCH.right - 150; home[6].y = PITCH.bottom - 52; ball.ownerId = home[6].id; }
      if (home[5]) { home[5].x = PITCH.right - 175; home[5].y = PITCH.cy - 26; }
      return home[6]?.id ?? null;
    },
  },
  {
    id: 'free_kick_curl',
    title: 'Drill 5: Edge-of-Box Free Kick',
    instruction: 'Bend a charged rising strike around the wall into the top corner.',
    goalType: 'goal',
    targetValue: 1,
    setup(players, ball) {
      resetBallToSpot(ball, PITCH.right - 210, PITCH.cy + 78);
      const home = players.filter((p) => p.team === 'home');
      const away = players.filter((p) => p.team === 'away');
      if (home[4]) { home[4].x = PITCH.right - 210; home[4].y = PITCH.cy + 78; ball.ownerId = home[4].id; }
      if (away[1]) { away[1].x = PITCH.right - 138; away[1].y = PITCH.cy + 42; }
      if (away[2]) { away[2].x = PITCH.right - 138; away[2].y = PITCH.cy + 68; }
      return home[4]?.id ?? null;
    },
  },
  {
    id: 'penalty_duel',
    title: 'Drill 6: Floodlight Penalty Spot',
    instruction: 'Aim with mouse toward either corner and hold Left-Click to bury the penalty.',
    goalType: 'goal',
    targetValue: 1,
    setup(players, ball) {
      resetBallToSpot(ball, PITCH.right - PITCH.penaltySpotOffset, PITCH.cy);
      const home = players.filter((p) => p.team === 'home');
      if (home[5]) { home[5].x = PITCH.right - PITCH.penaltySpotOffset - 16; home[5].y = PITCH.cy; ball.ownerId = home[5].id; }
      return home[5]?.id ?? null;
    },
  },
];

export function initDrillState(drillIndex, players, ball) {
  const drill = TACTICAL_DRILLS[drillIndex % TACTICAL_DRILLS.length];
  const controlId = drill.setup(players, ball);
  return {
    drill,
    controlId,
    title: drill.title,
    instruction: drill.instruction,
    progress: 0,
    completed: false,
    get progressText() {
      return this.completed
        ? 'COMPLETE! Press Next Drill or Kickoff'
        : `${this.progress}/${drill.targetValue} — ${drill.instruction.slice(0, 46)}`;
    },
  };
}
