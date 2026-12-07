// Tactical shapes, phase-shifting anchor points, and off-ball channel run lanes.
import { PITCH } from './config.js';

export const TACTICAL_SHAPES = {
  high_press: {
    id: 'high_press',
    key: '1',
    name: 'High Press',
    code7: '2-2-2 Press',
    code11: '4-3-3 Press',
    linePush: 0.11,
    pressRadius: 215,
    staminaCostScale: 1.15,
    attackSpread: 1.08,
  },
  balanced: {
    id: 'balanced',
    key: '2',
    name: 'Balanced',
    code7: '2-2-2 Tempo',
    code11: '4-4-2 Tempo',
    linePush: 0.02,
    pressRadius: 165,
    staminaCostScale: 1.0,
    attackSpread: 1.0,
  },
  low_block: {
    id: 'low_block',
    key: '3',
    name: 'Low Block',
    code7: '3-2-1 Counter',
    code11: '5-3-2 Counter',
    linePush: -0.10,
    pressRadius: 120,
    staminaCostScale: 0.84,
    attackSpread: 0.92,
  },
};

export const SHAPE_LIST = [
  TACTICAL_SHAPES.high_press,
  TACTICAL_SHAPES.balanced,
  TACTICAL_SHAPES.low_block,
];

// Normalized pitch coordinates (nx in [0..1] attacking left-to-right, ny in [0..1] top-to-bottom).
const BASE_SLOTS_7 = {
  high_press: [
    { nx: 0.045, ny: 0.50 }, // GK
    { nx: 0.25, ny: 0.30 },  // LCB
    { nx: 0.25, ny: 0.70 },  // RCB
    { nx: 0.48, ny: 0.28 },  // LCM
    { nx: 0.48, ny: 0.72 },  // RCM
    { nx: 0.73, ny: 0.34 },  // LF
    { nx: 0.73, ny: 0.66 },  // RF
  ],
  balanced: [
    { nx: 0.045, ny: 0.50 },
    { nx: 0.21, ny: 0.31 },
    { nx: 0.21, ny: 0.69 },
    { nx: 0.43, ny: 0.27 },
    { nx: 0.43, ny: 0.73 },
    { nx: 0.66, ny: 0.36 },
    { nx: 0.66, ny: 0.64 },
  ],
  low_block: [
    { nx: 0.042, ny: 0.50 },
    { nx: 0.17, ny: 0.26 },
    { nx: 0.17, ny: 0.74 },
    { nx: 0.32, ny: 0.50 },
    { nx: 0.45, ny: 0.28 },
    { nx: 0.45, ny: 0.72 },
    { nx: 0.65, ny: 0.50 },
  ],
};

const BASE_SLOTS_11 = {
  high_press: [
    { nx: 0.042, ny: 0.50 },
    { nx: 0.24, ny: 0.36 },
    { nx: 0.24, ny: 0.64 },
    { nx: 0.46, ny: 0.33 },
    { nx: 0.46, ny: 0.67 },
    { nx: 0.74, ny: 0.50 },
    { nx: 0.70, ny: 0.18 },
    { nx: 0.29, ny: 0.14 },
    { nx: 0.29, ny: 0.86 },
    { nx: 0.39, ny: 0.50 },
    { nx: 0.70, ny: 0.82 },
  ],
  balanced: [
    { nx: 0.042, ny: 0.50 },
    { nx: 0.20, ny: 0.37 },
    { nx: 0.20, ny: 0.63 },
    { nx: 0.42, ny: 0.35 },
    { nx: 0.42, ny: 0.65 },
    { nx: 0.67, ny: 0.38 },
    { nx: 0.67, ny: 0.62 },
    { nx: 0.23, ny: 0.15 },
    { nx: 0.23, ny: 0.85 },
    { nx: 0.45, ny: 0.16 },
    { nx: 0.45, ny: 0.84 },
  ],
  low_block: [
    { nx: 0.040, ny: 0.50 },
    { nx: 0.16, ny: 0.35 },
    { nx: 0.16, ny: 0.65 },
    { nx: 0.34, ny: 0.34 },
    { nx: 0.34, ny: 0.66 },
    { nx: 0.60, ny: 0.40 },
    { nx: 0.60, ny: 0.60 },
    { nx: 0.18, ny: 0.14 },
    { nx: 0.18, ny: 0.86 },
    { nx: 0.29, ny: 0.50 },
    { nx: 0.47, ny: 0.50 },
  ],
};

export function getFormationSlots(teamSize, shapeId) {
  const table = teamSize === 11 ? BASE_SLOTS_11 : BASE_SLOTS_7;
  return table[shapeId] ?? table.balanced;
}

export function computeDynamicAnchor(player, ball, shapeId, attackingDir, hasPossession, teamSize) {
  const slots = getFormationSlots(teamSize, shapeId);
  const slot = slots[player.slotIndex] ?? { nx: 0.5, ny: 0.5 };
  const shape = TACTICAL_SHAPES[shapeId] ?? TACTICAL_SHAPES.balanced;

  const ballNx = (ball.x - PITCH.left) / PITCH.width;
  const ballNy = (ball.y - PITCH.top) / PITCH.height;

  // Flip normalized X if team attacks right-to-left.
  let nx = attackingDir > 0 ? slot.nx : 1 - slot.nx;
  let ny = slot.ny;

  if (player.role === 'GK') {
    const goalX = attackingDir > 0 ? PITCH.left + 26 : PITCH.right - 26;
    const desiredY = PITCH.cy + (ball.y - PITCH.cy) * 0.28;
    return {
      x: goalX,
      y: Math.max(PITCH.cy - PITCH.goalHalfWidth + 14, Math.min(PITCH.cy + PITCH.goalHalfWidth - 14, desiredY)),
    };
  }

  // Shift team block dynamically with the ball and possession phase.
  const ballShiftX = (ballNx - 0.5) * (hasPossession ? 0.42 : 0.36);
  const possessionPush = (hasPossession ? 0.08 : -0.05) * attackingDir;
  const tacticalPush = shape.linePush * attackingDir;

  nx = nx + ballShiftX + possessionPush + tacticalPush;
  ny = 0.5 + (ny - 0.5) * (hasPossession ? shape.attackSpread : 0.86) + (ballNy - 0.5) * 0.24;

  // Forward channel run when team holds possession in midfield or final third.
  if (hasPossession && player.role === 'FWD') {
    const ballProgress = attackingDir > 0 ? ballNx : 1 - ballNx;
    if (ballProgress > 0.38) {
      nx += 0.09 * attackingDir;
    }
  }

  nx = Math.max(0.08, Math.min(0.92, nx));
  ny = Math.max(0.09, Math.min(0.91, ny));

  return {
    x: PITCH.left + nx * PITCH.width,
    y: PITCH.top + ny * PITCH.height,
  };
}
