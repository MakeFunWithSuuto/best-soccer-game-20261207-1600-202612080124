// Core pitch geometry, 3D ball physics constants, stamina economy, and match presets.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// Full pitch inside the 1280x720 broadcast stadium frame so both goals are always in view.
export const PITCH = {
  left: 112,
  right: 1168,
  top: 94,
  bottom: 614,
  get width() {
    return this.right - this.left; // 1056 px (105.6 m scale -> 10 px/m)
  },
  get height() {
    return this.bottom - this.top; // 520 px
  },
  get cx() {
    return (this.left + this.right) * 0.5;
  },
  get cy() {
    return (this.top + this.bottom) * 0.5;
  },
  goalHalfWidth: 68, // 136 px tall goal opening
  goalDepth: 36,
  crossbarHeight: 38,
  penaltyWidth: 158,
  penaltyHalfHeight: 150,
  sixYardWidth: 56,
  sixYardHalfHeight: 88,
  penaltySpotOffset: 108,
  centerCircleRadius: 72,
  cornerArcRadius: 16,
  pxPerMeter: 10,
};

export const BALL_PHYSICS = {
  radius: 8.5,
  gravity: 560, // px/s^2 downward acceleration in Z
  grassFriction: 0.984, // per 60Hz frame rolling drag
  airDrag: 0.994,
  bounceRestitution: 0.62,
  bounceHorizontalDamp: 0.88,
  magnusFactor: 0.42, // lateral curve acceleration from spin
  maxSpeed: 840,
  passBaseSpeed: 420,
  passTempoBonus: 42,
  throughPassSpeed: 470,
  throughPassLoft: 195,
  shotMinSpeed: 440,
  shotMaxSpeed: 760,
  shotMinLoft: 90,
  shotMaxLoft: 295,
  shotRisingLift: 135, // extra upward Magnus lift on charged rising strikes
  netDamping: 0.24,
};

export const PLAYER_TUNING = {
  radius: 13.5,
  baseSpeed: 176,
  sprintMultiplier: 1.38,
  dribbleSpeedFactor: 0.89,
  exhaustedSpeedFactor: 0.72,
  acceleration: 12.5,
  staminaMax: 100,
  sprintDrainPerSec: 25,
  pressDrainPerSec: 16,
  jogRecoverPerSec: 11,
  idleRecoverPerSec: 22,
  tempoChainRecoverBurst: 11,
  firstTouchWindowSec: 0.58,
  maxTempoChain: 5,
  tackleRange: 27,
  tackleCooldownSec: 0.72,
  gkDiveSpeed: 315,
  gkReach: 28,
  gkCatchSpeedLimit: 510,
};

export const MATCH_RULES = {
  defaultRealSeconds: 180, // 3-minute real match mapped to 90:00 football clock
  lengthOptions: [
    { id: 'short', label: '2 min', seconds: 120 },
    { id: 'standard', label: '3 min', seconds: 180 },
    { id: 'full', label: '5 min', seconds: 300 },
  ],
  difficulties: {
    club: { id: 'club', label: 'Club', aiReaction: 0.48, aiAccuracy: 0.72, aiPressAggression: 0.45, aiSpeedScale: 0.90 },
    pro: { id: 'pro', label: 'Pro', aiReaction: 0.74, aiAccuracy: 0.86, aiPressAggression: 0.70, aiSpeedScale: 0.98 },
    legend: { id: 'legend', label: 'Legend', aiReaction: 0.94, aiAccuracy: 0.94, aiPressAggression: 0.90, aiSpeedScale: 1.04 },
  },
  goalCelebrationSec: 2.6,
  halftimePauseSec: 2.0,
  hitStopGoalSec: 0.085,
  hitStopPostSec: 0.065,
  hitStopShotSec: 0.032,
};

export const TEAM_SIZES = [
  { id: 7, label: '7v7 Stadium' },
  { id: 11, label: '11v11 Full' },
];
