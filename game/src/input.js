// Unified keyboard + mouse controller: movement, mouse-aimed pass/rising shot, pressing trap, and 2P versus.
import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config.js';

export function createInputController(canvas, callbacks) {
  const keys = new Set();
  const state = {
    mouseX: CANVAS_WIDTH * 0.65,
    mouseY: CANVAS_HEIGHT * 0.5,
    mouseActive: false,
    leftDown: false,
    leftHoldSec: 0,
    rightDown: false,
    shotKeyDown: false,
    shotKeyHoldSec: 0,
    passQueued: false,
    throughQueued: false,
    tackleQueued: false,
    switchQueued: false,
    shotReleasePower: null, // 0..1 when released
    // Optional Player 2 controls in local 2P versus mode (Arrows + Enter/Numpad)
    p2PassQueued: false,
    p2ShotQueued: false,
  };

  function updateMouseCoords(evt) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    state.mouseX = ((evt.clientX - rect.left) / rect.width) * CANVAS_WIDTH;
    state.mouseY = ((evt.clientY - rect.top) / rect.height) * CANVAS_HEIGHT;
    state.mouseActive = true;
  }

  window.addEventListener('keydown', (evt) => {
    const code = evt.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      evt.preventDefault();
    }
    if (!keys.has(code)) {
      if (code === 'KeyQ' || code === 'Tab') {
        evt.preventDefault();
        state.switchQueued = true;
      }
      if (code === 'KeyJ' || code === 'KeyZ') state.passQueued = true;
      if (code === 'KeyE') state.throughQueued = true;
      if (code === 'KeyK' || code === 'KeyX' || code === 'Space') {
        state.shotKeyDown = true;
        state.shotKeyHoldSec = 0;
        state.tackleQueued = true;
      }
      if (code === 'Digit1') callbacks.onShapeChange?.('high_press');
      if (code === 'Digit2') callbacks.onShapeChange?.('balanced');
      if (code === 'Digit3') callbacks.onShapeChange?.('low_block');
      if (code === 'KeyP' || code === 'Escape') callbacks.onTogglePause?.();
      if (code === 'KeyR') callbacks.onReplay?.();
      if (code === 'KeyM') callbacks.onToggleMute?.();
      if (code === 'Enter') state.p2PassQueued = true;
      if (code === 'ShiftRight' || code === 'Slash') state.p2ShotQueued = true;
    }
    keys.add(code);
  });

  window.addEventListener('keyup', (evt) => {
    const code = evt.code;
    keys.delete(code);
    if (code === 'KeyK' || code === 'KeyX' || code === 'Space') {
      if (state.shotKeyDown) {
        const power = Math.min(1, state.shotKeyHoldSec / 0.72);
        if (state.shotKeyHoldSec < 0.14) {
          state.passQueued = true;
        } else {
          state.shotReleasePower = Math.max(0.22, power);
        }
      }
      state.shotKeyDown = false;
      state.shotKeyHoldSec = 0;
    }
  });

  canvas.addEventListener('mousemove', updateMouseCoords);
  canvas.addEventListener('contextmenu', (evt) => evt.preventDefault());

  canvas.addEventListener('mousedown', (evt) => {
    updateMouseCoords(evt);
    if (evt.button === 0) {
      state.leftDown = true;
      state.leftHoldSec = 0;
      state.tackleQueued = true;
    } else if (evt.button === 2) {
      state.rightDown = true;
      state.throughQueued = true;
    }
  });

  window.addEventListener('mouseup', (evt) => {
    if (evt.button === 0 && state.leftDown) {
      if (state.leftHoldSec < 0.16) {
        state.passQueued = true;
      } else {
        state.shotReleasePower = Math.min(1, Math.max(0.24, state.leftHoldSec / 0.72));
      }
      state.leftDown = false;
      state.leftHoldSec = 0;
    } else if (evt.button === 2) {
      state.rightDown = false;
    }
  });

  return {
    state,
    step(dt) {
      if (state.leftDown) state.leftHoldSec = Math.min(0.9, state.leftHoldSec + dt);
      if (state.shotKeyDown) state.shotKeyHoldSec = Math.min(0.9, state.shotKeyHoldSec + dt);
    },
    getMoveVector(versusMode) {
      let mx = 0;
      let my = 0;
      if (keys.has('KeyA') || (!versusMode && keys.has('ArrowLeft'))) mx -= 1;
      if (keys.has('KeyD') || (!versusMode && keys.has('ArrowRight'))) mx += 1;
      if (keys.has('KeyW') || (!versusMode && keys.has('ArrowUp'))) my -= 1;
      if (keys.has('KeyS') || (!versusMode && keys.has('ArrowDown'))) my += 1;
      const len = Math.hypot(mx, my);
      if (len > 0) {
        mx /= len;
        my /= len;
      }
      return {
        x: mx,
        y: my,
        sprint: keys.has('ShiftLeft') || (!versusMode && keys.has('ShiftRight')),
        press: state.rightDown || keys.has('KeyF') || keys.has('Space'),
      };
    },
    getP2MoveVector() {
      let mx = 0;
      let my = 0;
      if (keys.has('ArrowLeft')) mx -= 1;
      if (keys.has('ArrowRight')) mx += 1;
      if (keys.has('ArrowUp')) my -= 1;
      if (keys.has('ArrowDown')) my += 1;
      const len = Math.hypot(mx, my);
      if (len > 0) {
        mx /= len;
        my /= len;
      }
      return { x: mx, y: my, sprint: keys.has('ControlRight') };
    },
    getChargeFraction() {
      const hold = Math.max(state.leftDown ? state.leftHoldSec : 0, state.shotKeyDown ? state.shotKeyHoldSec : 0);
      if (hold < 0.12) return 0;
      return Math.min(1, hold / 0.72);
    },
    consumeQueuedActions() {
      const actions = {
        pass: state.passQueued,
        through: state.throughQueued,
        tackle: state.tackleQueued,
        switchPlayer: state.switchQueued,
        shotPower: state.shotReleasePower,
        p2Pass: state.p2PassQueued,
        p2Shot: state.p2ShotQueued,
      };
      state.passQueued = false;
      state.throughQueued = false;
      state.tackleQueued = false;
      state.switchQueued = false;
      state.shotReleasePower = null;
      state.p2PassQueued = false;
      state.p2ShotQueued = false;
      return actions;
    },
  };
}
